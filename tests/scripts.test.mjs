// The paying scripts, exercised against a local mock of the saved 402 challenge. No network.
import assert from "node:assert/strict";
import { spawnSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { ROOT, savedChallenge, startMock } from "./helpers/mock.mjs";

const SCRIPTS = path.join(ROOT, "skills", "x402-pay-and-call", "scripts");
const NODE_SCRIPT = path.join(SCRIPTS, "x402_call.mjs");
const PY_SCRIPT = path.join(SCRIPTS, "x402_call.py");
// a dummy key built at run time: valid shape, never funded, never stored in the repository
const DUMMY_KEY = "0x" + "11".repeat(32);

const lib = await import(NODE_SCRIPT);

function run(cmd, args, env = {}) {
  // async spawn: the mock lives in this process and must keep answering while the child runs
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { env: { PATH: process.env.PATH, ...env }, cwd: SCRIPTS });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr += d));
    child.on("close", (status) => resolve({ status, stdout, stderr }));
  });
}

const python = spawnSync("python3", ["--version"]).status === 0 ? "python3" : null;
const runners = [{ name: "node", cmd: process.execPath, script: NODE_SCRIPT }];
if (python) runners.push({ name: "python", cmd: python, script: PY_SCRIPT });

test("saved challenge: price 2000 atomic units, USDC on Base, scheme exact", () => {
  const { parsed } = savedChallenge();
  const option = parsed.accepts[0];
  assert.equal(option.amount, "2000");
  assert.equal(option.network, lib.BASE_NETWORK);
  assert.equal(option.asset.toLowerCase(), lib.USDC_BASE.toLowerCase());
  assert.equal(option.scheme, "exact");
});

test("parseUsdc and formatUsdc use exact decimals", () => {
  assert.equal(lib.parseUsdc("0.002"), 2000n);
  assert.equal(lib.parseUsdc("1"), 1_000_000n);
  assert.equal(lib.parseUsdc("0.000001"), 1n);
  assert.equal(lib.formatUsdc(2000n), "0.002");
  assert.equal(lib.formatUsdc(10_000n), "0.01");
  assert.equal(lib.formatUsdc(1_000_000n), "1.0");
  for (const bad of ["abc", "-1", "0.0000001", "1e3", "", "0x10"]) {
    assert.throws(() => lib.parseUsdc(bad), /plain decimal/, `accepted ${bad}`);
  }
});

test("checkChallenge accepts the saved challenge at or above the price", () => {
  const { parsed } = savedChallenge();
  assert.equal(lib.checkChallenge(parsed, 2000n).price_usdc, "0.002");
  assert.equal(lib.checkChallenge(parsed, 10_000n).price_usdc, "0.002");
});

test("checkChallenge refuses a price above the cap", () => {
  const { parsed } = savedChallenge();
  assert.throws(() => lib.checkChallenge(parsed, 1999n), /above your maximum/);
});

test("checkChallenge refuses another network, another asset, another scheme", () => {
  const { parsed } = savedChallenge();
  for (const change of [{ network: "eip155:1" }, { asset: "0x0000000000000000000000000000000000000001" }, { scheme: "upto" }]) {
    const altered = structuredClone(parsed);
    Object.assign(altered.accepts[0], change);
    assert.throws(() => lib.checkChallenge(altered, 10_000_000n), /no payment option/, JSON.stringify(change));
  }
});

test("checkUrl pays only our host over https, or a loopback address", () => {
  assert.ok(lib.checkUrl("https://x402.tbs-digital.com/weather/current?city=Paris"));
  assert.ok(lib.checkUrl("http://127.0.0.1:9/x"));
  for (const bad of [
    "http://x402.tbs-digital.com/weather/current",
    "https://x402.tbs-digital.com.example.net/weather/current",
    "https://example.net/",
    "https://x402.tbs-digital.com@example.net/",
  ]) {
    assert.throws(() => lib.checkUrl(bad), /refused/, bad);
  }
});

for (const r of runners) {
  test(`${r.name}: price check reads the saved challenge through the mock and pays nothing`, async () => {
    const mock = await startMock();
    try {
      const out = await run(r.cmd, [r.script, mock.url, "--max-usdc", "0.01"]);
      assert.equal(out.status, 0, out.stderr);
      const json = JSON.parse(out.stdout);
      assert.equal(json.status, 402);
      assert.equal(json.paid, false);
      assert.equal(json.price_usdc, "0.002");
      assert.equal(json.network, "eip155:8453");
      assert.equal(mock.requests.length, 1);
      assert.equal(mock.requests[0].paid, false);
      assert.match(mock.requests[0].userAgent, /^x402-agent-skills\//);
    } finally {
      await mock.close();
    }
  });

  test(`${r.name}: refuses when the price exceeds the cap, with and without --pay, before any signature`, async () => {
    for (const extra of [[], ["--pay"]]) {
      const mock = await startMock();
      try {
        const out = await run(r.cmd, [r.script, mock.url, "--max-usdc", "0.001", ...extra], { EVM_PRIVATE_KEY: DUMMY_KEY });
        assert.equal(out.status, 3, `${extra} -> ${out.stdout}${out.stderr}`);
        assert.match(out.stderr, /above your maximum/);
        assert.equal(mock.requests.filter((q) => q.paid).length, 0, "a payment header was sent");
      } finally {
        await mock.close();
      }
    }
  });

  test(`${r.name}: --pay without a key stops before any request (exit 5)`, async () => {
    const mock = await startMock();
    try {
      for (const env of [{}, { EVM_PRIVATE_KEY: "not-a-key" }]) {
        const out = await run(r.cmd, [r.script, mock.url, "--max-usdc", "0.01", "--pay"], env);
        assert.equal(out.status, 5, out.stderr);
      }
      assert.equal(mock.requests.length, 0);
    } finally {
      await mock.close();
    }
  });

  test(`${r.name}: --pay within the cap either pays 2000 atomic units or says the libraries are missing`, async () => {
    const mock = await startMock();
    try {
      const out = await run(r.cmd, [r.script, mock.url, "--max-usdc", "0.01", "--pay"], { EVM_PRIVATE_KEY: DUMMY_KEY });
      const paid = mock.requests.filter((q) => q.paid);
      if (out.status === 4) {
        assert.match(out.stderr, /payment libraries missing/);
        assert.equal(paid.length, 0);
      } else {
        assert.equal(out.status, 0, out.stderr);
        assert.equal(paid.length, 1);
        assert.equal(paid[0].payload.accepted.amount, "2000");
        assert.equal(JSON.parse(out.stdout).paid, true);
      }
    } finally {
      await mock.close();
    }
  });

  test(`${r.name}: refuses another host and bad arguments without any request`, async () => {
    const mock = await startMock();
    try {
      let out = await run(r.cmd, [r.script, "https://example.net/weather/current", "--max-usdc", "0.01"]);
      assert.equal(out.status, 3);
      out = await run(r.cmd, [r.script, mock.url]);
      assert.equal(out.status, 2, "--max-usdc is required");
      out = await run(r.cmd, [r.script, mock.url, "--max-usdc", "ten"]);
      assert.equal(out.status, 2);
      assert.equal(mock.requests.length, 0);
    } finally {
      await mock.close();
    }
  });
}

test("the cap check comes before the payment libraries in both sources", () => {
  const js = fs.readFileSync(NODE_SCRIPT, "utf8");
  assert.ok(js.indexOf("checkChallenge(decodeChallenge") < js.indexOf('importLibrary("@x402/fetch")'));
  assert.ok(js.indexOf("--pay needs EVM_PRIVATE_KEY") < js.indexOf("await plainFetch(url)"));
  const py = fs.readFileSync(PY_SCRIPT, "utf8");
  assert.ok(py.indexOf("check_challenge(decode_challenge") < py.indexOf("from x402 import"));
});

test("the key is read from the environment variable only", () => {
  for (const file of [NODE_SCRIPT, PY_SCRIPT]) {
    const src = fs.readFileSync(file, "utf8");
    assert.match(src, /EVM_PRIVATE_KEY/);
    assert.doesNotMatch(src, /--(private-)?key\b/, `${file} takes a key on the command line`);
    assert.doesNotMatch(src, /0x[0-9a-fA-F]{64}/, `${file} embeds a key-shaped constant`);
  }
});

// Regression: ESM resolves bare names from the script's folder. An agent installs the libraries
// in ITS project and runs the script from the skill folder: the script must find them from the
// working directory. The stand-in packages below are written to a throwaway folder.
test("node --pay finds payment libraries installed in the working directory, not next to the script", async () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "x402skills-libs-"));
  const pkg = (name, main, source) => {
    const dir = path.join(work, "node_modules", ...name.split("/"));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name, version: "0.0.0", main }));
    fs.writeFileSync(path.join(dir, main), source);
  };
  pkg("@x402/fetch", "index.js", `
    exports.wrapFetchWithPaymentFromConfig = (f, cfg) => async (url) => {
      if (!cfg.spendControls.maxAmountPerPayment) throw new Error("no cap");
      const accepted = { amount: "2000" };
      const sig = Buffer.from(JSON.stringify({ accepted, payload: { authorization: { from: "0xSTUB" } } })).toString("base64");
      return f(url, { headers: { "payment-signature": sig } });
    };
    exports.decodePaymentResponseHeader = (h) => JSON.parse(Buffer.from(h, "base64").toString("utf8"));`);
  pkg("@x402/evm", "index.js", "exports.ExactEvmScheme = class { constructor(a) { this.a = a; } };");
  pkg("viem", "index.js", "");
  fs.mkdirSync(path.join(work, "node_modules", "viem", "accounts"), { recursive: true });
  fs.writeFileSync(path.join(work, "node_modules", "viem", "accounts", "index.js"), "exports.privateKeyToAccount = (k) => ({ k });");
  fs.writeFileSync(path.join(work, "node_modules", "viem", "package.json"), JSON.stringify({ name: "viem", version: "0.0.0", exports: { "./accounts": "./accounts/index.js" } }));
  const mock = await startMock();
  try {
    const out = await new Promise((resolve) => {
      const child = spawn(process.execPath, [NODE_SCRIPT, mock.url, "--max-usdc=0.01", "--pay"], {
        env: { PATH: process.env.PATH, EVM_PRIVATE_KEY: DUMMY_KEY },
        cwd: work,
      });
      let stdout = "";
      let stderr = "";
      child.stdout.on("data", (d) => (stdout += d));
      child.stderr.on("data", (d) => (stderr += d));
      child.on("close", (status) => resolve({ status, stdout, stderr }));
    });
    assert.equal(out.status, 0, `libraries installed in the working directory were not found: ${out.stderr}`);
    assert.equal(JSON.parse(out.stdout).paid, true);
    assert.equal(mock.requests.filter((q) => q.paid).length, 1);
  } finally {
    await mock.close();
    fs.rmSync(work, { recursive: true, force: true });
  }
});

for (const r of runners) {
  test(`${r.name}: --max-usdc=<value> is accepted like --max-usdc <value>`, async () => {
    const mock = await startMock();
    try {
      const out = await run(r.cmd, [r.script, mock.url, "--max-usdc=0.01"]);
      assert.equal(out.status, 0, out.stderr);
      assert.equal(JSON.parse(out.stdout).max_usdc, "0.01");
      const refused = await run(r.cmd, [r.script, mock.url, "--max-usdc=0.001"]);
      assert.equal(refused.status, 3);
    } finally {
      await mock.close();
    }
  });
}
