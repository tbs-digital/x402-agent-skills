# x402-agent-skills

Agent Skills that let an AI agent call the pay-per-call APIs served at `https://x402.tbs-digital.com`, paying each call in USDC on Base through the [x402](https://x402.org) protocol. No account and no API key.

The folders in `skills/` follow the open Agent Skills format (`<name>/SKILL.md`, optional `scripts/` and `references/`), read by Claude Code, OpenAI Codex, Gemini CLI, Cursor, GitHub Copilot and the other clients listed on [agentskills.io](https://agentskills.io).

## Skills

| Skill | Job |
|---|---|
| `x402-pay-and-call` | Read a price, pay an x402 route within a maximum you set, read the receipt. Start here. |
| `x402-weather-forecast` | Current weather, 24-hour and 7-day forecast, air quality, solar, soil, past daily weather |
| `x402-marine-flood-tides` | Sea state, hourly sea level and tide times, river discharge |
| `x402-company-lookup` | Company name or identifier to an official register record (France, EU VAT, LEI, Norway, Finland, Ireland, Czechia) |
| `x402-sanctions-screening` | Name screening against the OFAC SDN and UN consolidated lists |
| `x402-crypto-defi-data` | Token prices, market data, DeFi TVL and yields |
| `x402-sec-filings` | US public company: ticker to CIK, filings list, XBRL financial facts |
| `x402-geocoding` | Place name to coordinates, coordinates to place, candidate places for a name |
| `x402-youtube-transcript` | Transcript of a YouTube video, or a machine transcript when there are no captions |
| `x402-domain-lookup` | Domain registration (whois over RDAP), DNS records, TLS certificate of a host, e-mail address check |
| `x402-check-endpoint-or-payment` | Is an x402 endpoint payable now; did a USDC payment settle; test your own x402 client |

Every skill except the first one names its routes, parameters, prices and traps, and points to `x402-pay-and-call` for the payment.

## Install

Many agents at once (Claude Code, Codex, Cursor, Gemini CLI and others) with the `skills` CLI:

```
npx skills add tbs-digital/x402-agent-skills
```

Claude Code (plugin marketplace):

```
/plugin marketplace add tbs-digital/x402-agent-skills
/plugin install x402-agent-skills@tbs-x402
```

OpenAI Codex: use the skill installer with the GitHub folder URL of a skill (for example `https://github.com/tbs-digital/x402-agent-skills/tree/main/skills/x402-pay-and-call`), or copy the folders of `skills/` into `.agents/skills/` of your project or `~/.agents/skills/`.

Gemini CLI: `gemini skills install https://github.com/tbs-digital/x402-agent-skills --path skills/x402-pay-and-call` (repeat with each skill folder you want).

Any other client that reads Agent Skills: copy the folders of `skills/` into the folder where that client looks for skills. `AGENTS.md` at the root gives the short version for agents that read it.

## How paying works

- Payment is in USDC on Base mainnet (network `eip155:8453`). It is the only network and asset accepted.
- A request without payment answers HTTP 402 with the exact price in the `payment-required` header, before you pay anything. The price check is free.
- You sign the payment with your own wallet. The key is read only from the environment variable `EVM_PRIVATE_KEY`; the skills never ask for it in the conversation and never create a wallet.
- Paying needs your approval and a cap. The skill tells the agent to agree a total budget with you first, to ask before every payment, and to stop when the next call would pass the budget; each script call also carries a maximum per call.
- The scripts of `x402-pay-and-call` (`scripts/x402_call.mjs` for Node, `scripts/x402_call.py` for Python) require `--max-usdc`, refuse any price above it before anything is signed, and pay only when `--pay` is given. The skill tells the agent to run `--pay` only after the user has agreed to that route and that price.
- Guarantees, as published in the service's `llms.txt`:

> A request that carries parameters, one of them missing or invalid, is refused with HTTP 400 and is never billed. A request with no parameter at all gets the 402 with the price.
> Where a route finds no data it answers HTTP 404 and is not billed
> When the data source fails, the route answers HTTP 503 and is not billed.
> A payment that fails to settle is answered with HTTP 402, never with data.

A sanctions screening that matches nobody is a result (HTTP 200, `match_count` 0) and is billed.

Prices are listed per route in `skills/x402-pay-and-call/references/all-routes.md` and come from the `x-payment-info` of `https://x402.tbs-digital.com/openapi.json`.

## Hosts the skills call

- `x402.tbs-digital.com`: the service itself (price checks, paid routes, free routes, `/feedback`). The scripts refuse any other host.
- `sec.gov`: the `x402-sec-filings` skill returns links to filing documents there; fetching them is up to the agent and free.
- Package registries when you install the optional payment libraries: `@x402/fetch@2.33.0`, `@x402/evm@2.33.0` and `viem@2.58.8` on npm, or `x402[requests,evm]==2.29.0` on PyPI (the versions the scripts were tested with).

The skill texts are static: they do not tell the agent to fetch instructions from anywhere.

## Tests

```
node --test
```

No network and nothing to install. The tests check that every `SKILL.md` has valid frontmatter, that every route and parameter a skill names exists in the saved `tests/fixtures/openapi.json`, that every written price equals the saved `x-payment-info`, that the scripts accept the saved 402 challenge through a local mock and refuse when the price exceeds the maximum, and that no file contains a secret, a personal detail or an address other than the one listed.

## Contact

x402@tbs-digital.com. Terms and privacy notice of the service: `https://x402.tbs-digital.com/terms` and `https://x402.tbs-digital.com/privacy`.

## License

MIT-0 (MIT No Attribution), see `LICENSE`.
