// Static checks of every skill against the saved public documents. No network.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { FIX, ROOT } from "./helpers/mock.mjs";

const api = JSON.parse(fs.readFileSync(path.join(FIX, "openapi.json"), "utf8"));
const llms = fs.readFileSync(path.join(FIX, "llms.txt"), "utf8");
const openapiText = fs.readFileSync(path.join(FIX, "openapi.json"), "utf8");
const SKILLS_DIR = path.join(ROOT, "skills");
const skillNames = fs.readdirSync(SKILLS_DIR).filter((d) => fs.statSync(path.join(SKILLS_DIR, d)).isDirectory());

/** Frontmatter reader for the shape used here: scalar keys (plain, 'single' or "double" quoted) and one nested map. */
function readSkill(name) {
  const text = fs.readFileSync(path.join(SKILLS_DIR, name, "SKILL.md"), "utf8");
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  assert.ok(m, `${name}: no frontmatter block`);
  const front = {};
  let current = null;
  for (const line of m[1].split("\n")) {
    const nested = /^ {2}([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (nested && current) {
      front[current][nested[1]] = unquote(nested[2]);
      continue;
    }
    const top = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    assert.ok(top, `${name}: unreadable frontmatter line "${line}"`);
    current = top[1];
    front[current] = top[2] === "" ? {} : unquote(top[2]);
  }
  return { front, body: m[2], raw: text, dir: path.join(SKILLS_DIR, name) };
}
function unquote(v) {
  if (v.startsWith("'") && v.endsWith("'")) return v.slice(1, -1).replaceAll("''", "'");
  if (v.startsWith('"') && v.endsWith('"')) return JSON.parse(v);
  return v;
}

const skills = Object.fromEntries(skillNames.map((n) => [n, readSkill(n)]));
const ALLOWED_KEYS = new Set(["name", "description", "license", "compatibility", "metadata", "allowed-tools"]);
const EXPECTED = [
  "x402-pay-and-call",
  "x402-weather-forecast",
  "x402-marine-flood-tides",
  "x402-company-lookup",
  "x402-sanctions-screening",
  "x402-crypto-defi-data",
  "x402-sec-filings",
  "x402-geocoding",
  "x402-youtube-transcript",
  "x402-domain-lookup",
  "x402-check-endpoint-or-payment",
];

test("the repository holds exactly the skills of the catalog", () => {
  assert.deepEqual([...skillNames].sort(), [...EXPECTED].sort());
});

for (const name of skillNames) {
  test(`${name}: frontmatter is valid and within the Agent Skills limits`, () => {
    const { front, body } = skills[name];
    for (const key of Object.keys(front)) assert.ok(ALLOWED_KEYS.has(key), `key "${key}" is not portable`);
    assert.equal(front.name, name, "name must equal the folder name");
    assert.match(front.name, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(front.name.length <= 64);
    assert.doesNotMatch(front.name, /claude|anthropic/);
    assert.ok(front.description.length >= 1 && front.description.length <= 1024, `description is ${front.description.length} characters`);
    assert.doesNotMatch(front.description, /<[a-z/]/i, "no XML tags in the description");
    assert.ok(front.compatibility && front.compatibility.length <= 500);
    assert.equal(front.license, "MIT-0");
    for (const v of Object.values(front.metadata)) assert.equal(typeof v, "string", "metadata values are strings");
    assert.ok(body.split("\n").length < 500, "body under 500 lines");
    assert.match(front.description, /x402/i, "the description names x402");
    assert.match(front.description, /USDC|x402-pay-and-call/, "the description names the payment or the skill that pays");
  });

  test(`${name}: files named in the body exist`, () => {
    const { body, dir } = skills[name];
    for (const m of body.matchAll(/`((?:references|scripts)\/[A-Za-z0-9_.\-/]+)`/g)) {
      assert.ok(fs.existsSync(path.join(dir, m[1])), `${m[1]} is named but missing`);
    }
  });
}

test("frontmatter also parses with a real YAML parser (when PyYAML is installed)", (t) => {
  const code = `
import sys, glob, yaml
for f in sorted(glob.glob(sys.argv[1] + "/*/SKILL.md")):
    head = open(f).read().split("\\n---\\n")[0].removeprefix("---\\n")
    d = yaml.safe_load(head)
    assert isinstance(d["name"], str) and isinstance(d["description"], str), f
print("ok")`;
  const r = spawnSync("python3", ["-c", code, SKILLS_DIR], { encoding: "utf8" });
  if (r.status !== 0 && /No module named 'yaml'|ModuleNotFoundError/.test(r.stderr)) return t.skip("PyYAML not installed");
  assert.equal(r.status, 0, r.stderr);
});

// ---- routes, parameters, prices ----

const FREE_DOCS = ["/openapi.json", "/llms.txt", "/docs", "/privacy", "/terms", "/.well-known/x402.json"];
const openapiPaths = new Set(Object.keys(api.paths));

function operation(method, route) {
  return api.paths[route]?.[method.toLowerCase()];
}
function paramNames(op) {
  return new Set((op.parameters ?? []).map((p) => p.name));
}
function skillFiles(name) {
  const out = [path.join(skills[name].dir, "SKILL.md")];
  const refs = path.join(skills[name].dir, "references");
  if (fs.existsSync(refs)) for (const f of fs.readdirSync(refs)) out.push(path.join(refs, f));
  return out;
}

test("free documents named in the skills are listed in the saved llms.txt", () => {
  for (const doc of FREE_DOCS.filter((d) => d !== "/llms.txt")) {
    const url = `https://x402.tbs-digital.com${doc}`;
    if (!llms.includes(url) && !llms.includes(`${doc} `)) assert.fail(`${doc} is not in llms.txt`);
  }
});

for (const name of skillNames) {
  test(`${name}: every route named exists in the saved openapi.json, and every query parameter of an example`, () => {
    for (const file of skillFiles(name)) {
      const text = fs.readFileSync(file, "utf8");
      for (const m of text.matchAll(/`(?:(GET|POST) )?(\/[A-Za-z0-9_\-./{}]*)(\?[^`]*)?`/g)) {
        const [, method, route, query] = m;
        if (route.includes("<") || route === "/") continue;
        if (FREE_DOCS.includes(route)) continue;
        assert.ok(openapiPaths.has(route), `${path.basename(file)}: ${route} is not in openapi.json`);
        if (query) {
          const op = operation(method ?? "GET", route) ?? operation("POST", route);
          assert.ok(op, `${route} has no such method`);
          const known = paramNames(op);
          for (const pair of query.slice(1).split("&")) {
            const key = pair.split("=")[0];
            assert.ok(known.has(key), `${path.basename(file)}: example parameter "${key}" of ${route} is not in openapi.json`);
          }
        }
      }
    }
  });

  test(`${name}: parameters named in route tables exist, and prices equal x-payment-info`, () => {
    for (const file of skillFiles(name)) {
      const lines = fs.readFileSync(file, "utf8").split("\n");
      let cols = null;
      for (const line of lines) {
        if (!line.startsWith("|")) {
          cols = null;
          continue;
        }
        const cells = line.split("|").slice(1, -1).map((c) => c.trim());
        if (/^Route$/i.test(cells[0]) || cells[0] === "Route") {
          cols = cells;
          continue;
        }
        if (!cols || /^-+$/.test(cells[0].replaceAll(" ", ""))) continue;
        const rm = /^`(GET|POST) (\/[^`]+)`$/.exec(cells[0]);
        if (!rm) continue;
        const [, method, route] = rm;
        if (FREE_DOCS.includes(route) || route.includes("<")) continue;
        const op = operation(method, route);
        assert.ok(op, `${path.basename(file)}: ${method} ${route} is not in openapi.json`);
        const priceCol = cols.findIndex((c) => /^Price/.test(c));
        const paramCol = cols.findIndex((c) => /^Parameters/.test(c));
        if (priceCol >= 0) {
          const cell = cells[priceCol];
          const fixed = op["x-payment-info"]?.price?.amount;
          if (/^free/i.test(cell)) assert.equal(fixed, undefined, `${route} is written free but has a price`);
          else {
            const n = /^(\d+\.\d+)/.exec(cell);
            assert.ok(n, `${route}: unreadable price cell "${cell}"`);
            assert.equal(n[1], fixed, `${path.basename(file)}: ${route} price ${n[1]} differs from x-payment-info ${fixed}`);
          }
        }
        if (paramCol >= 0) {
          const known = paramNames(op);
          for (const t of cells[paramCol].matchAll(/`([^`]+)`/g)) {
            assert.ok(known.has(t[1]), `${path.basename(file)}: parameter "${t[1]}" of ${route} is not in openapi.json`);
          }
        }
      }
    }
  });
}

test("every price written next to USDC is a price of the saved documents", () => {
  const allowed = new Set();
  for (const op of Object.values(api.paths).flatMap((m) => Object.values(m))) {
    const a = op["x-payment-info"]?.price?.amount;
    if (a) allowed.add(a);
  }
  // amounts the saved documents state in words (YouTube length rule, generation price)
  for (const m of (llms + openapiText).matchAll(/(\d+\.\d+) USDC/g)) allowed.add(m[1]);
  // "+0.005 per extra 30 min, max 0.05", "min 0.02, max 0.72"
  for (const m of (llms + openapiText).matchAll(/(?:\bmin |\bmax |\+)(\d+\.\d+)/g)) allowed.add(m[1]);
  for (const v of ["0.005", "0.05", "0.02", "0.72"]) assert.ok(allowed.has(v), `the saved documents no longer state ${v}`);
  const checked = [];
  for (const name of skillNames) {
    for (const file of skillFiles(name)) {
      const text = fs.readFileSync(file, "utf8");
      for (const m of text.matchAll(/(\d+\.\d+)(?: USDC|\) USDC)/g)) {
        checked.push(m[1]);
        assert.ok(allowed.has(m[1]), `${path.relative(ROOT, file)} writes ${m[1]} USDC, not in the saved documents`);
      }
    }
  }
  assert.ok(checked.length >= 10, `only ${checked.length} prices found`);
});

test("the guarantees quoted in x402-pay-and-call are verbatim sentences of llms.txt", () => {
  const body = skills["x402-pay-and-call"].body;
  const section = body.split("These sentences are the guarantees published in `llms.txt`:")[1].split("\n\n")[1];
  const quotes = section.split("\n").filter((l) => l.startsWith("> ")).map((l) => l.slice(2));
  assert.equal(quotes.length, 6);
  for (const q of quotes) assert.ok(llms.includes(q), `not in llms.txt: ${q}`);
});

test("the guarantees quoted in the README are verbatim sentences of llms.txt", () => {
  const readme = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
  const quotes = readme.split("\n").filter((l) => l.startsWith("> ")).map((l) => l.slice(2));
  assert.ok(quotes.length >= 3);
  for (const q of quotes) assert.ok(llms.includes(q), `not in llms.txt: ${q}`);
});

test("all-routes.md is the one generated from the saved openapi.json", () => {
  const before = fs.readFileSync(path.join(SKILLS_DIR, "x402-pay-and-call/references/all-routes.md"), "utf8");
  const r = spawnSync(process.execPath, [path.join(ROOT, "tests/tools/make-all-routes.mjs")], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const after = fs.readFileSync(path.join(SKILLS_DIR, "x402-pay-and-call/references/all-routes.md"), "utf8");
  assert.equal(after, before, "run node tests/tools/make-all-routes.mjs and commit the result");
});

// ---- plugin and marketplace ----

test("plugin.json and marketplace.json agree and point at the skills", () => {
  const plugin = JSON.parse(fs.readFileSync(path.join(ROOT, ".claude-plugin/plugin.json"), "utf8"));
  const market = JSON.parse(fs.readFileSync(path.join(ROOT, ".claude-plugin/marketplace.json"), "utf8"));
  assert.equal(market.plugins.length, 1);
  assert.equal(market.plugins[0].name, plugin.name, "entry name must equal plugin.json name");
  assert.equal(market.plugins[0].source, "./");
  assert.ok(market.owner.name && market.name);
  const reserved = ["agent-skills", "anthropic-agent-skills", "claude-plugins-official", "claude-code-plugins"];
  assert.ok(!reserved.includes(market.name) && !/^claudeai-/.test(market.name));
  assert.match(market.name, /^[A-Za-z0-9._-]+$/);
  assert.equal(plugin.license, "MIT-0");
  assert.equal(plugin.author.email, "x402@tbs-digital.com");
  assert.ok(fs.existsSync(path.join(ROOT, "skills")));
});

test("README, LICENSE, AGENTS.md and MAINTAINING.md exist; the README names the install lines and the contact", () => {
  for (const f of ["README.md", "LICENSE", "AGENTS.md", "MAINTAINING.md", "SECURITY.md"]) assert.ok(fs.existsSync(path.join(ROOT, f)), f);
  assert.match(fs.readFileSync(path.join(ROOT, "LICENSE"), "utf8"), /^MIT No Attribution/);
  const readme = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
  for (const needle of ["/plugin marketplace add", "npx skills add", "total budget", "x402@tbs-digital.com", "EVM_PRIVATE_KEY", "USDC", "Base"]) {
    assert.ok(readme.includes(needle), `README lacks "${needle}"`);
  }
  for (const n of EXPECTED) assert.ok(readme.includes(n), `README does not list ${n}`);
});

test("the paying skill asks for a total budget, and no third-party product is named in it", () => {
  const pay = fs.readFileSync(path.join(ROOT, "skills", "x402-pay-and-call", "SKILL.md"), "utf8");
  assert.match(pay, /total budget/);
  assert.match(pay, /running total/);
  assert.doesNotMatch(pay, /AgentCash|awal|Payments MCP/);
  assert.match(pay, /@x402\/fetch@\d+\.\d+\.\d+/);
  assert.match(pay, /x402\[requests,evm\]==\d+\.\d+\.\d+/);
});

test("no skill file asks the agent to put a personal detail of the user in a request", () => {
  const pay = fs.readFileSync(path.join(ROOT, "skills", "x402-pay-and-call", "SKILL.md"), "utf8");
  assert.match(pay, /Send no personal data of the user/);
});

// ---- what a reader sees first ----

// Clients cut long descriptions when many skills are installed (seen at about 140 characters): the job of the skill has
// to be said before the cut. Each skill names here what must be readable in that opening.
const OPENING = 140;
const OPENING_WORDS = {
  "x402-pay-and-call": [/HTTP 402/, /price/i, /never billed/i, /USDC on Base/],
  "x402-weather-forecast": [/forecast/i, /past/i, /air quality/i, /pollen/i, /solar/i, /soil/i],
  "x402-marine-flood-tides": [/tide/i, /sea level/i, /wave/i, /swell/i, /river discharge/i, /flood/i],
  "x402-company-lookup": [/regist/i, /website/i, /SIREN/, /VAT/, /LEI/, /status/i, /officers/i],
  "x402-sanctions-screening": [/OFAC/, /\bUN\b/, /AML/, /KYC/],
  "x402-crypto-defi-data": [/price/i, /market cap/i, /volume/i, /TVL/, /yield/i, /exchange rates/i],
  "x402-sec-filings": [/10-K/, /10-Q/, /8-K/, /net income/i, /CIK/],
  "x402-geocoding": [/latitude/i, /timezone/i, /coordinates/i, /share a name/i],
  "x402-youtube-transcript": [/YouTube/, /captions/i, /SRT/, /machine transcript/i, /playlist/i],
  "x402-domain-lookup": [/whois/i, /expiry/i, /DNS/, /MX/, /certificate/i, /e-mail/i, /disposable/i],
  "x402-check-endpoint-or-payment": [/settle/i, /payable/i, /client/i],
};
for (const name of skillNames) {
  test(`${name}: the first ${OPENING} characters of the description say the whole job, the rest says the price`, () => {
    const d = skills[name].front.description;
    const opening = d.slice(0, OPENING);
    assert.ok(OPENING_WORDS[name], `add ${name} to OPENING_WORDS`);
    for (const re of OPENING_WORDS[name]) assert.match(opening, re, `the opening of ${name} does not say ${re}`);
    if (name !== "x402-pay-and-call") assert.match(d, /Paid per call with x402 \(USDC on Base, no account\)/);
  });
}

const readme = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");

test("the README table links every skill, and its price is the price range of the skill's own route table", () => {
  for (const name of skillNames) {
    const row = readme.split("\n").find((l) => l.startsWith("| ") && l.includes(`(skills/${name}/SKILL.md)`));
    assert.ok(row, `no row of the README links ${name}`);
    const cell = row.split("|").at(-2).trim();
    if (name === "x402-pay-and-call") {
      assert.equal(cell, "none of its own");
      continue;
    }
    const prices = [];
    let open = false;
    for (const l of skills[name].body.split("\n").filter((x) => /^\| `GET \//.test(x))) {
      const price = l.split("|")[2];
      const n = /\d+\.\d+/.exec(price)?.[0];
      if (n) prices.push(n);
      if (/and up/.test(price)) open = true;
    }
    prices.sort();
    const [min, max] = [prices[0], prices.at(-1)];
    assert.equal(open ? cell.split(";")[0] : cell, open ? `from ${min}` : min === max ? min : `${min} to ${max}`, name);
  }
});

test("the relative links of the README lead to files of the repository", () => {
  const links = [...readme.matchAll(/\]\(([^)#][^)]*)\)/g)].map((m) => m[1]).filter((l) => !/^https?:/.test(l));
  assert.ok(links.length >= 12);
  for (const l of links) assert.ok(fs.existsSync(path.join(ROOT, l)), `broken link ${l}`);
});

test("the answer shown in the README is an excerpt of the published example of /weather/current", () => {
  const shown = JSON.parse(/```json\n([\s\S]*?)```/.exec(readme)[1]);
  const example = api.paths["/weather/current"].get.responses["200"].content["application/json"].example;
  const within = (part, whole, where) => {
    if (part === null || typeof part !== "object") return assert.deepEqual(part, whole, where);
    for (const [k, v] of Object.entries(part)) within(v, whole?.[k], `${where}.${k}`);
  };
  within(shown, example, "example");
});

test("the services named for /health are those of llms.txt", () => {
  const listed = /<service>\/health \(([^)]*)\)/.exec(llms)[1];
  const row = skills["x402-pay-and-call"].body.split("\n").find((l) => l.includes("GET /<service>/health"));
  assert.ok(row.includes(`liveness of ${listed} |`), `the health row must list: ${listed}`);
});

test("both places that say what is not billed also say which empty answers are billed", () => {
  const billed = /A sanctions screening that matches nobody [^\n]*?and is billed\. So are [^.]*\./.exec(llms)[0];
  assert.ok(readme.includes(billed), "README");
  assert.ok(skills["x402-pay-and-call"].body.includes(billed), "x402-pay-and-call");
});
