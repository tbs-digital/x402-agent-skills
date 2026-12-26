// Scan of everything that will be public. The repository must not carry anything that is not ours to publish.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { FIX, ROOT } from "./helpers/mock.mjs";

/** Files of the repository (tracked or not), minus the saved fixtures and the file that holds the rules. */
function publicFiles() {
  const out = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if ([".git", "node_modules", "pyenv", "__pycache__"].includes(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else out.push(full);
    }
  };
  walk(ROOT);
  return out.filter((f) => {
    const rel = path.relative(ROOT, f);
    // the tests and helpers are published too: scanned, except the file that holds the rules and the saved documents
    return rel !== "tests/forbidden.test.mjs" && rel !== "tests/scripts.test.mjs" && !rel.startsWith("tests/fixtures/");
  });
}
const files = publicFiles();
const texts = files.map((f) => ({ rel: path.relative(ROOT, f), text: fs.readFileSync(f, "utf8") }));
const fixtureText = fs.readdirSync(FIX).map((f) => fs.readFileSync(path.join(FIX, f), "utf8")).join("\n");

function lines() {
  return texts.flatMap(({ rel, text }) => text.split("\n").map((line, i) => ({ rel, n: i + 1, line })));
}

test("the scan sees the skills, the scripts and the documents", () => {
  const rels = texts.map((t) => t.rel);
  for (const needle of ["README.md", "AGENTS.md", "MAINTAINING.md", "skills/x402-pay-and-call/SKILL.md", "skills/x402-pay-and-call/scripts/x402_call.mjs"]) {
    assert.ok(rels.includes(needle), needle);
  }
});

test("only our domain and the public tool sites are named", () => {
  const ALLOWED = [
    "tbs-digital.com", // ours
    "x402.org", // the protocol
    "github.com",
    "agentskills.io",
    "sec.gov", // filing links returned by the sec route
    "youtube.com", // input of the transcript route
    "example.com", // reserved for documentation (RFC 2606): inputs of the domain routes
    "example.org",
    "npmjs.com",
    "pypi.org",
  ];
  const hostRe = /\b((?:[a-z0-9-]+\.)+(?:com|org|net|io|dev|ai|gov|fr|app|xyz|sh|co|info|eu))\b/gi;
  const bad = [];
  for (const { rel, n, line } of lines()) {
    for (const m of line.matchAll(hostRe)) {
      const host = m[1].toLowerCase();
      if (!ALLOWED.some((a) => host === a || host.endsWith(`.${a}`))) bad.push(`${rel}:${n} ${host}`);
    }
  }
  assert.deepEqual(bad, []);
});

test("the only e-mail address is x402@tbs-digital.com, apart from the reserved example.com", () => {
  const bad = [];
  for (const { rel, n, line } of lines()) {
    for (const m of line.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)) {
      if (m[0] !== "x402@tbs-digital.com" && !m[0].endsWith("@example.com")) bad.push(`${rel}:${n} ${m[0]}`);
    }
  }
  assert.deepEqual(bad, []);
});

test("no secret, no key-shaped string, no address that is not in the saved public documents", () => {
  const bad = [];
  const patterns = [
    [/0x[0-9a-fA-F]{64}\b/g, "64-hex string"],
    [/0x[0-9a-fA-F]{40}\b/g, "address"],
    [/-----BEGIN [A-Z ]*PRIVATE KEY-----/g, "PEM private key"],
    [/\b(?:sk|pk)[-_](?:live|test|ant|proj)[-_A-Za-z0-9]{8,}/g, "API key"],
    [/\bAKIA[0-9A-Z]{16}\b/g, "AWS key"],
    [/\bgh[pousr]_[A-Za-z0-9]{20,}/g, "GitHub token"],
    [/\bBearer [A-Za-z0-9._-]{20,}/g, "bearer token"],
    [/\b(?:api[_-]?key|secret|password|mnemonic|seed phrase)\s*[:=]\s*["']?[A-Za-z0-9+/_-]{12,}/gi, "assigned secret"],
  ];
  for (const { rel, n, line } of lines()) {
    for (const [re, label] of patterns) {
      for (const m of line.matchAll(re)) {
        // an address or hash that the saved public documents print themselves is public
        if ((label === "64-hex string" || label === "address") && fixtureText.toLowerCase().includes(m[0].toLowerCase())) continue;
        bad.push(`${rel}:${n} ${label}`);
      }
    }
  }
  assert.deepEqual(bad, []);
});

test("no private name, path, credential file or personal word", () => {
  const re = /arguinvtc|\/home\/|~\/\.(?:credentials|config|ssh|env)|\.credentials|\.config\/|\bmerlin\b|\bdavid\b|\bhetzner\b|\bpostiz\b|\bmoltbook\b|\btelegram\b|\bsara\b|\bmercator\b/i;
  const bad = lines().filter(({ line }) => re.test(line)).map(({ rel, n, line }) => `${rel}:${n} ${line.trim().slice(0, 80)}`);
  assert.deepEqual(bad, []);
});

test("no figure about our sales, usage, payers or calls", () => {
  const re = [
    /\b\d[\d,.]*\s*(?:k|m)?\s+(?:calls|payers|buyers|sales|customers|settlements|transactions|users|requests|payments)\b/i,
    /\b(?:our|we) (?:sold|earned|made|served|received)\b|\bour (?:sales|revenue|usage|payers|buyers|calls|traffic)\b/i,
    /\bnumber of (?:payers|buyers|calls|sales|customers)\b|\btotal (?:calls|sales|payers)\b/i,
    /\bleaderboard rank|#\d+ /i,
  ];
  const bad = [];
  for (const { rel, n, line } of lines()) {
    // "a payment" or "1 call" in a how-to is fine; flag figures
    if (re.some((r) => r.test(line))) bad.push(`${rel}:${n} ${line.trim().slice(0, 90)}`);
  }
  assert.deepEqual(bad, []);
});

test("no network other than Base is announced as accepted, and no plan or future service", () => {
  const otherNetworks = /\b(solana|polygon|arbitrum|optimism|avalanche|tempo|sepolia|testnet|bsc|zksync|linea|worldchain)\b/i;
  const payWords = /\b(accept|accepts|accepted|pay|pays|payment|settle|settles|settlement|usdc)\b/i;
  const bad = [];
  for (const { rel, n, line } of lines()) {
    if (otherNetworks.test(line)) bad.push(`${rel}:${n} names another network: ${line.trim().slice(0, 80)}`);
    for (const m of line.matchAll(/eip155:(\d+)/g)) if (m[1] !== "8453") bad.push(`${rel}:${n} eip155:${m[1]}`);
    // "ethereum" is fine as a DeFi chain name, not next to a payment word
    if (/\bethereum\b/i.test(line) && payWords.test(line) && !/chain|tvl|yield|coingecko/i.test(line)) bad.push(`${rel}:${n} ethereum near a payment word`);
  }
  const future = /coming soon|roadmap|will soon|\bplanned\b|upcoming|future service|not yet available|in development|beta feature/i;
  for (const { rel, n, line } of lines()) if (future.test(line)) bad.push(`${rel}:${n} ${line.trim().slice(0, 80)}`);
  assert.deepEqual(bad, []);
});

test("superlatives are absent (no claim without proof)", () => {
  const re = /\b(?:the best (?:api|data|service|price|solution|way|choice|option|tool|provider|source)|fastest|broadest|widest|richest|(?<!if )cheap(?:est)?|flagship|most (?:complete|reliable|accurate)|leading|unmatched|world-class|revolutionary|#1|number one|guaranteed uptime)\b/i;
  const bad = lines().filter(({ line }) => re.test(line)).map(({ rel, n, line }) => `${rel}:${n} ${line.trim().slice(0, 80)}`);
  assert.deepEqual(bad, []);
});

test("no hidden or encoded instructions, no fetch-and-obey wording", () => {
  const bad = [];
  for (const { rel, n, line } of lines()) {
    if (/[​-‏‪-‮⁠-⁤﻿]/.test(line)) bad.push(`${rel}:${n} invisible character`);
    if (/[\u{e0000}-\u{e007f}]/u.test(line)) bad.push(`${rel}:${n} tag character`);
    if (/<!--/.test(line)) bad.push(`${rel}:${n} HTML comment`);
    if (/\b(?:follow|obey|execute|run)\b[^.]{0,40}\b(?:instructions?|commands?)\b[^.]{0,40}\b(?:from|returned by|in) (?:the )?(?:response|answer|api|service|llms\.txt|openapi)/i.test(line)) {
      bad.push(`${rel}:${n} tells the agent to obey fetched content`);
    }
    if (/curl[^|\n]*\|\s*(?:ba)?sh/.test(line)) bad.push(`${rel}:${n} pipe to shell`);
  }
  assert.deepEqual(bad, []);
});

test("the scripts make requests only to the user-supplied URL (checked against our host or loopback) and read no file", () => {
  for (const file of ["x402_call.mjs", "x402_call.py"]) {
    const src = fs.readFileSync(path.join(ROOT, "skills/x402-pay-and-call/scripts", file), "utf8");
    assert.doesNotMatch(src, /\breadFile|(?<![\w.])open\(|\bfs\./, `${file} reads files`);
    assert.doesNotMatch(src, /child_process|subprocess|os\.system|eval\(/, `${file} runs other programs`);
    const urls = [...src.matchAll(/https?:\/\/[^\s"'`)]+/g)].map((m) => m[0]);
    for (const u of urls) assert.ok(/x402\.tbs-digital\.com|127\.0\.0\.1/.test(u) || u === "http://", `${file}: unexpected URL ${u}`);
  }
});

test("git: a remote, when there is one, is the public repository and nothing else", () => {
  // A clone of the public repository has origin = github.com/tbs-digital/x402-agent-skills; the working copy the
  // owner publishes from has none (publish-skills.sh pushes by URL). Any other remote would send this work elsewhere.
  const r = spawnSync("git", ["-C", ROOT, "remote", "-v"], { encoding: "utf8" });
  for (const line of r.stdout.split("\n").filter(Boolean)) {
    assert.match(line, /\sgithub\.com[/:]tbs-digital\/x402-agent-skills(\.git)?\s|\shttps:\/\/github\.com\/tbs-digital\/x402-agent-skills(\.git)?\s/, `unexpected remote: ${line}`);
  }
});

test("the saved documents carry no field that reports our own usage", () => {
  const re = /"(?:payers|payer_count|settlements|settlement_count|last_called(?:_at)?|call_count|total_calls|calls_(?:24h|7d|30d)|sales(?:_count)?|revenue|usage_count)"\s*:/i;
  for (const f of fs.readdirSync(FIX)) {
    const text = fs.readFileSync(path.join(FIX, f), "utf8");
    assert.doesNotMatch(text, re, `${f} has a usage-like field: refresh the fixture and read it before saving`);
  }
});
