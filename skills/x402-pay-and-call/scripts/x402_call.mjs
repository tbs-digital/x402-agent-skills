#!/usr/bin/env node
// x402_call.mjs - call one x402 route: read the price first (free), pay only with --pay.
//
// Usage:
//   node x402_call.mjs <url> --max-usdc <amount>           price check only, nothing is paid
//   EVM_PRIVATE_KEY=0x... node x402_call.mjs <url> --max-usdc <amount> --pay
//
// Order of work (the order is the safety):
//   1. validate the URL host (x402.tbs-digital.com, or a loopback address for local tests)
//   2. send ONE unpaid GET and read the 402 challenge (free)
//   3. refuse unless: scheme exact, network eip155:8453, asset USDC on Base, price <= --max-usdc
//   4. only with --pay: load the signer from EVM_PRIVATE_KEY and the x402 client libraries,
//      which enforce the same maximum a second time before signing
// Exit codes: 0 ok, 1 http error, 2 usage, 3 refused (price, network, asset or host),
//             4 payment libraries missing, 5 key missing or malformed.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

export const BASE_NETWORK = "eip155:8453";
export const USDC_BASE = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
export const ALLOWED_HOSTS = ["x402.tbs-digital.com"];
export const LOOPBACK_HOSTS = ["127.0.0.1", "localhost", "[::1]"];
const USER_AGENT = "x402-agent-skills/0.1 (x402@tbs-digital.com)";

export class Refusal extends Error {
  constructor(message, code = 3) {
    super(message);
    this.code = code;
  }
}

/** "0.01" -> 10000n (USDC has 6 decimals). Plain decimals only. */
export function parseUsdc(text) {
  const m = /^(\d+)(?:\.(\d{1,6}))?$/.exec(String(text).trim());
  if (!m) throw new Refusal(`--max-usdc must be a plain decimal with at most 6 decimals, got "${text}"`, 2);
  return BigInt(m[1]) * 1_000_000n + BigInt((m[2] ?? "").padEnd(6, "0"));
}

export function formatUsdc(atomic) {
  const s = BigInt(atomic).toString().padStart(7, "0");
  return `${s.slice(0, -6)}.${s.slice(-6)}`.replace(/0+$/, "").replace(/\.$/, ".0");
}

export function checkUrl(raw) {
  let u;
  try {
    u = new URL(raw);
  } catch {
    throw new Refusal(`not a URL: ${raw}`, 2);
  }
  const loopback = LOOPBACK_HOSTS.includes(u.hostname) && u.protocol === "http:";
  const ours = ALLOWED_HOSTS.includes(u.hostname) && u.protocol === "https:";
  if (!loopback && !ours) {
    throw new Refusal(
      `host ${u.protocol}//${u.hostname} refused: this script pays only ${ALLOWED_HOSTS.join(", ")} over https ` +
        "(or a loopback address for local tests).",
    );
  }
  return u;
}

export function decodeChallenge(headerValue, bodyText) {
  if (headerValue) {
    try {
      return JSON.parse(Buffer.from(headerValue, "base64").toString("utf8"));
    } catch {
      /* fall through to the body */
    }
  }
  try {
    const body = JSON.parse(bodyText);
    if (body && Array.isArray(body.accepts)) return body;
  } catch {
    /* handled below */
  }
  throw new Refusal("the 402 answer carries no readable x402 challenge", 3);
}

/** Pick the one option this script is willing to pay; throw Refusal otherwise. */
export function checkChallenge(challenge, maxAtomic) {
  const accepts = Array.isArray(challenge?.accepts) ? challenge.accepts : [];
  const option = accepts.find(
    (a) =>
      a.scheme === "exact" &&
      a.network === BASE_NETWORK &&
      String(a.asset).toLowerCase() === USDC_BASE.toLowerCase(),
  );
  if (!option) {
    throw new Refusal(
      "no payment option on USDC / Base mainnet (eip155:8453, scheme exact) in the challenge; nothing was paid.",
    );
  }
  if (!/^\d+$/.test(String(option.amount))) throw new Refusal(`unreadable amount "${option.amount}"`);
  const price = BigInt(option.amount);
  const summary = {
    version: challenge.x402Version,
    price_usdc: formatUsdc(price),
    max_usdc: formatUsdc(maxAtomic),
    pay_to: option.payTo,
    network: option.network,
    asset: option.asset,
    resource: challenge.resource?.url ?? null,
  };
  if (price > maxAtomic) {
    throw Object.assign(
      new Refusal(`price ${summary.price_usdc} USDC is above your maximum ${summary.max_usdc} USDC; nothing was paid.`),
      { summary },
    );
  }
  return summary;
}

// ESM resolves a bare name from the folder of THIS script, not from the folder the agent installed
// the libraries in. Look in the working directory first (where `npm i` was run), then next to the script.
async function importLibrary(name) {
  try {
    const fromCwd = createRequire(pathToFileURL(`${process.cwd()}/`));
    const mod = await import(pathToFileURL(fromCwd.resolve(name)).href);
    return typeof mod.default === "object" && mod.default !== null ? { ...mod.default, ...mod } : mod;
  } catch {
    return import(name);
  }
}

function parseArgs(argv) {
  const args = { pay: false, url: null, maxUsdc: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--pay") args.pay = true;
    else if (a === "--max-usdc") args.maxUsdc = argv[++i];
    else if (a.startsWith("--max-usdc=")) args.maxUsdc = a.slice("--max-usdc=".length);
    else if (a.startsWith("--")) throw new Refusal(`unknown option ${a}`, 2);
    else if (!args.url) args.url = a;
    else throw new Refusal("one URL only", 2);
  }
  if (!args.url || args.maxUsdc === null) {
    throw new Refusal("usage: x402_call.mjs <url> --max-usdc <amount> [--pay]", 2);
  }
  return args;
}

// The x402 client passes a Request that already carries the payment header: add our own
// headers only where they are missing, never replace the ones it set.
function plainFetch(input, init = {}) {
  const request = new Request(input, init);
  if (!request.headers.has("user-agent")) request.headers.set("user-agent", USER_AGENT);
  if (!request.headers.has("accept")) request.headers.set("accept", "application/json");
  return fetch(request, { redirect: "error", signal: AbortSignal.timeout(60_000) });
}

export async function main(argv, env = process.env, out = console) {
  const args = parseArgs(argv);
  const maxAtomic = parseUsdc(args.maxUsdc);
  const url = checkUrl(args.url);
  const key = env.EVM_PRIVATE_KEY;
  if (args.pay && !/^0x[0-9a-fA-F]{64}$/.test(key ?? "")) {
    throw new Refusal("--pay needs EVM_PRIVATE_KEY in the environment (0x + 64 hex characters).", 5);
  }

  const res = await plainFetch(url);
  const bodyText = await res.text();
  if (res.status !== 402) {
    out.log(JSON.stringify({ status: res.status, billed: false, body: tryJson(bodyText) }, null, 2));
    return res.ok ? 0 : 1;
  }
  const summary = checkChallenge(decodeChallenge(res.headers.get("payment-required"), bodyText), maxAtomic);
  if (!args.pay) {
    out.log(JSON.stringify({ status: 402, paid: false, ...summary, note: "price check only, nothing was paid" }, null, 2));
    return 0;
  }

  let libs;
  try {
    const [fetchLib, evmLib, viem] = await Promise.all([
      importLibrary("@x402/fetch"),
      importLibrary("@x402/evm"),
      importLibrary("viem/accounts"),
    ]);
    libs = { ...fetchLib, ...evmLib, ...viem };
  } catch {
    throw new Refusal("payment libraries missing. Run: npm i @x402/fetch@2.33.0 @x402/evm@2.33.0 viem@2.58.8 (in the folder you run this from)", 4);
  }
  const account = libs.privateKeyToAccount(key);
  const payingFetch = libs.wrapFetchWithPaymentFromConfig(plainFetch, {
    schemes: [{ network: BASE_NETWORK, client: new libs.ExactEvmScheme(account) }],
    spendControls: { maxAmountPerPayment: `$${formatUsdc(maxAtomic)}` },
  });
  const paid = await payingFetch(url.toString());
  const receiptHeader = paid.headers.get("payment-response");
  const result = {
    status: paid.status,
    paid: paid.ok,
    price_usdc: summary.price_usdc,
    receipt: receiptHeader ? libs.decodePaymentResponseHeader(receiptHeader) : null,
    body: tryJson(await paid.text()),
  };
  out.log(JSON.stringify(result, null, 2));
  return paid.ok ? 0 : 1;
}

function tryJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (err) => {
      console.error(err instanceof Refusal ? err.message : `error: ${err?.message ?? err}`);
      process.exit(err instanceof Refusal ? err.code : 1);
    },
  );
}
