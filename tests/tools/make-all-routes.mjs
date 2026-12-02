// Regenerates skills/x402-pay-and-call/references/all-routes.md from tests/fixtures/openapi.json.
// Run: node tests/tools/make-all-routes.mjs        (no network)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const api = JSON.parse(fs.readFileSync(path.join(root, "tests/fixtures/openapi.json"), "utf8"));

const rows = [];
for (const [route, methods] of Object.entries(api.paths)) {
  for (const [method, op] of Object.entries(methods)) {
    const price = op["x-payment-info"]?.price?.amount;
    if (price === undefined || /\/health$/.test(route)) continue;
    const params = (op.parameters ?? []).map((p) => `\`${p.name}\``).join(", ");
    rows.push(`| \`${method.toUpperCase()} ${route}\` | ${price} | ${params} |`);
  }
}
const text = `# All paid routes

Generated from \`tests/fixtures/openapi.json\` by \`tests/tools/make-all-routes.mjs\`. Prices are the fixed prices of \`x-payment-info\` (USDC per call). The youtube transcript price follows the length of the video: the 402 states it.

| Route | Price (USDC) | Parameters (see the route's skill for which are required) |
|---|---|---|
${rows.join("\n")}
`;
const out = path.join(root, "skills/x402-pay-and-call/references/all-routes.md");
fs.writeFileSync(out, text);
console.log(`wrote ${out} (${rows.length} paid routes)`);
