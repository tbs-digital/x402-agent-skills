// Local mock of an x402 seller. It replays the saved real 402 challenge of /weather/current
// (tests/fixtures) on 127.0.0.1 and records what the client sent. No network leaves the machine.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const FIX = path.join(ROOT, "tests", "fixtures");

export function fixture(name) {
  return fs.readFileSync(path.join(FIX, name), "utf8");
}

export function savedChallenge() {
  const headers = fixture("challenge-weather-current.headers.txt");
  const header = /^payment-required:\s*(\S+)/im.exec(headers)[1];
  const body = fixture("challenge-weather-current.body.json");
  return { header, body, parsed: JSON.parse(Buffer.from(header, "base64").toString("utf8")) };
}

/** Start the mock. Returns { url, requests, close }. `requests` lists every request seen. */
export async function startMock() {
  const { header, body } = savedChallenge();
  const requests = [];
  const server = http.createServer((req, res) => {
    const signature = req.headers["payment-signature"] ?? req.headers["x-payment"];
    requests.push({ url: req.url, paid: Boolean(signature), userAgent: req.headers["user-agent"] });
    if (!signature) {
      res.writeHead(402, { "content-type": "application/json", "payment-required": header });
      res.end(body);
      return;
    }
    const decoded = JSON.parse(Buffer.from(signature, "base64").toString("utf8"));
    requests.at(-1).payload = decoded;
    const receipt = { success: true, transaction: "0xMOCK", network: "eip155:8453", payer: decoded.payload?.authorization?.from };
    res.writeHead(200, {
      "content-type": "application/json",
      "payment-response": Buffer.from(JSON.stringify(receipt)).toString("base64"),
    });
    res.end(JSON.stringify({ mock: true }));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${server.address().port}/weather/current?city=Paris`;
  return { url, requests, close: () => new Promise((resolve) => server.close(resolve)) };
}
