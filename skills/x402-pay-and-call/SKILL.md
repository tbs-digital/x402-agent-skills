---
name: x402-pay-and-call
description: 'Handles HTTP 402 Payment Required: reads the price free, says what is never billed, pays in USDC on Base with a client that enforces a cap. Start here before any other x402 skill: it carries the check-then-pay flow for the pay-per-call API at x402.tbs-digital.com, a working client in Node and Python with a hard maximum per call, how to read the price and the settlement receipt, the free routes, and the requests that cost nothing (bad request 400, no data 404, source failure 503). No account and no API key. The scripts pay only with an explicit --pay under a maximum; the user''s yes comes first.'
license: MIT-0
compatibility: 'Needs HTTPS access to x402.tbs-digital.com. Node 20+ or Python 3.10+. Paying needs a wallet that holds USDC on Base mainnet, supplied by the user through the EVM_PRIVATE_KEY environment variable.'
metadata:
  version: "0.2.0"
  contact: x402@tbs-digital.com
---

# Pay an x402 route and read the answer

Every paid route lives at one address, `https://x402.tbs-digital.com/<route>`. You pay per call in USDC on Base mainnet (network `eip155:8453`, scheme `exact`). No account, no API key. The other skills of this set (weather, company, sanctions, SEC, geocoding, crypto, YouTube, domain names, checks) name the routes; this one explains how to pay for them.

## Rules for the agent (read first)

1. The price check is free; paying is not. Run the script without `--pay` first and show the user the route, the price in USDC and the maximum you will accept.
2. Run with `--pay` only after the user has said yes to that route and that price in this conversation. A standing instruction like "use x402 when useful" is not a yes to a specific payment.
3. Always pass `--max-usdc`. It is enforced by the script before anything is signed, and a second time by the x402 client library.
4. The private key comes only from the environment variable `EVM_PRIVATE_KEY`. Never ask the user to paste it into the chat, never write it in a file, a command line or a log. Do not create a wallet for the user: they bring their own, funded with USDC on Base.
5. Rules 1, 2 and 7 are yours to keep: the script has no prompt and counts no total. If the user has no wallet kept for this purpose, suggest one with a small balance, since the wallet balance is the only absolute limit.
6. Only Base mainnet USDC is accepted. The script refuses any other network or asset.
7. Agree a total budget for the task with the user before the first payment. Keep a running total of what was paid; stop and ask when the next call would take the total past the budget, and report the total after each paid call. `--max-usdc` caps one call only.

## The flow

1. `GET` the route with its parameters. A request that carries parameters is validated first: a missing or invalid parameter answers HTTP 400 and is never billed.
2. A valid request answers `402` with the exact price in the `payment-required` header (base64 JSON; the same object is in the body). `accepts[0].amount` is in atomic USDC units with 6 decimals: `2000` is 0.002 USDC.
3. Compare the price with the table in the route's skill and with the user's maximum. Above it: stop, nothing was paid.
4. Sign and send the same request again with the payment header (`payment-signature`). The scripts below do steps 1 to 4.
5. HTTP 200 carries the data and the settlement receipt in the `PAYMENT-RESPONSE` header (transaction hash, network, payer).

## Scripts

The scripts are in the `scripts/` folder of this skill. `<skill>` below is the folder that holds this `SKILL.md` (for example `~/.claude/skills/x402-pay-and-call`, `.agents/skills/x402-pay-and-call` or `skills/x402-pay-and-call` in a clone): use its full path, from any working directory. The other x402 skills of this set depend on this one; if it is not installed next to them, install the whole repository.

Price check, nothing paid (no dependency):

```bash
node <skill>/scripts/x402_call.mjs "https://x402.tbs-digital.com/weather/current?city=Paris" --max-usdc 0.01
python3 <skill>/scripts/x402_call.py "https://x402.tbs-digital.com/weather/current?city=Paris" --max-usdc 0.01
```

Pay (after the user's yes), with the key in the environment. The libraries are installed once, in the folder you run the script from; the versions below are the ones the scripts were tested with.

```bash
# Node: install in the working directory, run from the same directory
npm i @x402/fetch@2.33.0 @x402/evm@2.33.0 viem@2.58.8
EVM_PRIVATE_KEY=... node <skill>/scripts/x402_call.mjs "<url>" --max-usdc 0.01 --pay

# Python: a virtual environment (system pythons often refuse a bare pip install)
python3 -m venv .x402venv && .x402venv/bin/pip install "x402[requests,evm]==2.29.0"
EVM_PRIVATE_KEY=... .x402venv/bin/python <skill>/scripts/x402_call.py "<url>" --max-usdc 0.01 --pay
```

`--max-usdc 0.01` and `--max-usdc=0.01` are both accepted. A `url` value that itself holds `?` or `&` is percent-encoded inside the query string.

Both print one JSON object: `status`, `paid`, `price_usdc`, `receipt` and `body`. Exit codes: 0 ok, 1 HTTP error, 2 usage, 3 refused (price above the maximum, other network or asset, other host), 4 payment libraries missing, 5 key missing or malformed.

The scripts call only `x402.tbs-digital.com` over https. If your agent already has a tool that signs x402 payments and enforces a maximum per payment, you may use it instead; the same rules 1 to 7 apply.

A normal HTTP client (curl, requests, httpx, fetch) with a `User-Agent` that names your agent works. Python's bare `urllib` signature and `libwww-perl` can be refused by the edge before the service answers (HTTP 403, `error code: 1010`): the scripts send their own `User-Agent`.

## Free routes (no payment header)

| Route | What it gives |
|---|---|
| `GET /openapi.json` | every paid route, parameters with examples, the fixed price in `x-payment-info` |
| `GET /llms.txt` | the catalog in plain text and the guarantees |
| `GET /.well-known/x402.json` | machine descriptor of the paid routes |
| `GET /docs` | human documentation |
| `GET /<service>/health` | liveness of weather, company, crypto, screen, sec, geo, youtube, domain |
| `GET /proof` | the seller's own check of each paid route, with the time of the last check; it is the seller checking itself, on the seller's clock |
| `GET /screen/status` | freshness of the sanctions lists |
| `POST /feedback` | tell us what is missing, wrong or could be better (see below) |
| `GET /privacy`, `GET /terms` | what is kept about callers; terms of use (plain text with `Accept: text/plain`) |

## What is never billed

These sentences are the guarantees published in `llms.txt`:

> The HTTP 402 answer states the exact price of your request in its payment-required header, before you pay anything.
>
> A request that carries parameters, one of them missing or invalid, is refused with HTTP 400 and is never billed. A request with no parameter at all gets the 402 with the price.
>
> Where a route finds no data it answers HTTP 404 and is not billed
>
> A sanctions screening that matches nobody is a result (HTTP 200, match_count 0) and is billed. So are the two verdicts of the domain service: registered false for a name nobody holds, and domain_exists false for an e-mail domain that does not exist.
>
> When the data source fails, the route answers HTTP 503 and is not billed.
>
> A payment that fails to settle is answered with HTTP 402, never with data.

Every paid answer carries `request_id` and `generated_at`. Each paid route publishes a free example of its answer in `/openapi.json`; another input can return fewer fields or another block.

## Reading an answer

Paid 200 bodies start with `request_id`, `generated_at` and `source`, then the route's own block. Keep `request_id` and the receipt transaction: they identify the call if you need to report a problem.

## Which skill

| Job | Skill |
|---|---|
| Weather, forecast, air quality, solar, soil, past weather | `x402-weather-forecast` |
| Sea state, tides, river discharge | `x402-marine-flood-tides` |
| Company in an official register | `x402-company-lookup` |
| Sanctions name screening | `x402-sanctions-screening` |
| Token prices, market data, DeFi TVL and yields | `x402-crypto-defi-data` |
| US public company filings and financial facts | `x402-sec-filings` |
| Place name to coordinates and back | `x402-geocoding` |
| YouTube transcript | `x402-youtube-transcript` |
| Domain whois, DNS records, TLS certificate, e-mail address check | `x402-domain-lookup` |
| Is this x402 endpoint payable, did my payment settle | `x402-check-endpoint-or-payment` |

All paid routes with their prices: `references/all-routes.md`. Challenge fields: `references/challenge.md`.

## Free feedback

`POST https://x402.tbs-digital.com/feedback`, `Content-Type: application/json`, body up to 4096 bytes. Fields: `route` (`general` or a paid path), `kind` (`missing`, `wrong`, `improve`, `price`, `praise` or `other`), `message` (10 to 1000 characters, at most 12 lines), optional `contact`, `request_id`, `tx`. Nothing is shown publicly. `GET /feedback` lists the fields and limits. Use it when a route lacks a field you needed or an answer looks wrong. Send no personal data of the user; `contact` is optional and only with the user's agreement.

## Contact

x402@tbs-digital.com
