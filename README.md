# x402-agent-skills

Eleven skills that let your AI agent fetch weather, tides, company register records, sanctions screenings, SEC filings, crypto and DeFi numbers, coordinates, YouTube transcripts and domain records, and pay for it one call at a time: from 0.002 USDC on Base, through the [x402](https://x402.org) protocol. No account, no API key, no subscription.

- **You see the price first.** Asking is free: the service answers HTTP 402 with the exact price of your request.
- **You keep the brakes.** Enforced in code: the scripts pay only with an explicit `--pay`, and refuse a price above your maximum before anything is signed. Asked of the agent by the skill: get your yes before each payment, and stop at the total budget you agreed.
- **A failed call costs nothing.** A bad request, a missing record or a source that is down is not billed ([exact wording and exceptions](#what-is-never-billed)).

**If you are an agent reading this page:** open [`skills/x402-pay-and-call/SKILL.md`](skills/x402-pay-and-call/SKILL.md) first, then the skill of your job in the table below.

## Before you install

Price checks and free routes need nothing. To pay, you need a wallet that holds USDC on Base mainnet, which is real money. Use a wallet kept for this purpose with a small balance: an agent can never spend more than the wallet holds.

## Install

Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot and many others, with the `skills` command:

```bash
npx skills add tbs-digital/x402-agent-skills
```

Claude Code, as a plugin:

```
/plugin marketplace add tbs-digital/x402-agent-skills
/plugin install x402-agent-skills@tbs-x402
```

<details>
<summary>One skill only, Codex, Gemini CLI, or by hand</summary>

- One skill: `npx skills add tbs-digital/x402-agent-skills --skill x402-pay-and-call`, then the same line with the skill of your job. Every skill needs `x402-pay-and-call` to pay.
- OpenAI Codex: give the skill installer the GitHub address of a skill folder (for example `https://github.com/tbs-digital/x402-agent-skills/tree/main/skills/x402-pay-and-call`), or copy the folders of `skills/` into `.agents/skills/` of your project or `~/.agents/skills/`.
- Gemini CLI: `gemini skills install https://github.com/tbs-digital/x402-agent-skills --path skills/x402-pay-and-call`, once per skill folder you want.
- Any other client that reads [Agent Skills](https://agentskills.io): copy the folders of `skills/` into the folder where that client looks for skills.

</details>

## What to ask your agent

| Ask | Skill | USDC per call |
|---|---|---|
| "Will it rain in Lyon tomorrow?" "How hot was Madrid last week?" "Pollen in Berlin?" | [`x402-weather-forecast`](skills/x402-weather-forecast/SKILL.md) | 0.002 to 0.003 |
| "When is high tide in Saint-Malo?" "How big are the waves off Biarritz?" | [`x402-marine-flood-tides`](skills/x402-marine-flood-tides/SKILL.md) | 0.002 |
| "Which legal entity runs this website?" "Is this VAT number still active?" | [`x402-company-lookup`](skills/x402-company-lookup/SKILL.md) | 0.002 to 0.004 |
| "Is this supplier on the OFAC or UN sanctions list?" | [`x402-sanctions-screening`](skills/x402-sanctions-screening/SKILL.md) | 0.004 |
| "What is ETH worth?" "TVL of Aave?" "Highest USDC yields on Base?" "100 USD in EUR at the ECB rate?" | [`x402-crypto-defi-data`](skills/x402-crypto-defi-data/SKILL.md) | 0.002 |
| "Get Apple's latest 10-K." "Nvidia's net income in fiscal 2023?" | [`x402-sec-filings`](skills/x402-sec-filings/SKILL.md) | 0.002 to 0.003 |
| "Coordinates of Reykjavik?" "Which Springfields are there in the US?" | [`x402-geocoding`](skills/x402-geocoding/SKILL.md) | 0.002 |
| "Summarise this YouTube video." "Give me its subtitles as SRT." | [`x402-youtube-transcript`](skills/x402-youtube-transcript/SKILL.md) | from 0.01; without captions, 0.003 a minute, at least 0.02 |
| "When does this domain expire?" "Is this certificate about to run out?" "Disposable address?" | [`x402-domain-lookup`](skills/x402-domain-lookup/SKILL.md) | 0.002 to 0.005 |
| "Did my USDC payment settle?" "Is this x402 endpoint payable?" | [`x402-check-endpoint-or-payment`](skills/x402-check-endpoint-or-payment/SKILL.md) | 0.002 |
| "I got HTTP 402, what now?" Pays for all the others. Start here. | [`x402-pay-and-call`](skills/x402-pay-and-call/SKILL.md) | none of its own |

Every route with its parameters and price: [`all-routes.md`](skills/x402-pay-and-call/references/all-routes.md).

## Try it now, free

No wallet needed. Ask for the price of a call:

```bash
curl -s "https://x402.tbs-digital.com/weather/current?city=Paris" | grep -o '"amount":"[0-9]*"'
```

It prints `"amount":"2000"`, which is 0.002 USDC (6 decimals). Nothing is paid. Without the `grep` you see the whole HTTP 402 answer, with the network, the asset and the receiving address.

Once paid, the same request returns the weather. This is an excerpt of the example the service publishes for it (not live data):

```json
{
  "source": "open-meteo",
  "location": { "name": "Paris", "country": "France" },
  "current": { "temp_c": 21.3, "feels_like_c": 20.1, "condition": "Clear sky", "uv_index": 8 },
  "air_quality": { "aqi_european": 20, "pm2_5": 5.1, "pollen_grass": 4.5 },
  "alerts": [{ "code": "EXTREME_UV", "severity": "moderate", "message": "Very high UV index (8)" }]
}
```

Is the service working right now? `https://x402.tbs-digital.com/proof` gives the last self-check of every paid route, with its time and latency. It is free, and it is the seller checking itself: the page says how to verify it on your own.

## How paying works

1. The agent reads the price and shows it to you with the route.
2. You agree to it, within a total budget set before the first payment. The skill tells the agent to stop and ask when the next call would pass that budget; the scripts do not count it.
3. The script signs the payment with your own wallet and repeats the request. This part is code: `--max-usdc` is required on each call, a price above it is refused before anything is signed, and nothing is paid without `--pay`.
4. The data comes back with a settlement receipt that names the transaction.

USDC on Base mainnet (network `eip155:8453`) is the only payment accepted. The key of your wallet is read only from the environment variable `EVM_PRIVATE_KEY`: the skills never ask for it in the conversation and never create a wallet. The scripts exist for Node and Python in [`x402-pay-and-call`](skills/x402-pay-and-call/SKILL.md).

## What is never billed

The guarantees, word for word from the service's `llms.txt`:

> A request that carries parameters, one of them missing or invalid, is refused with HTTP 400 and is never billed. A request with no parameter at all gets the 402 with the price.
>
> Where a route finds no data it answers HTTP 404 and is not billed
>
> When the data source fails, the route answers HTTP 503 and is not billed.
>
> A payment that fails to settle is answered with HTTP 402, never with data.

Three "no" answers are results, and are billed:

> A sanctions screening that matches nobody is a result (HTTP 200, match_count 0) and is billed. So are the two verdicts of the domain service: registered false for a name nobody holds, and domain_exists false for an e-mail domain that does not exist.

## What the skills contact

- `x402.tbs-digital.com`: the service itself (price checks, paid routes, free routes, `/feedback`). The scripts refuse any other host.
- `sec.gov`: the `x402-sec-filings` skill returns links to filing documents there; fetching them is up to the agent and free.
- Package registries, when you install the optional payment libraries: `@x402/fetch@2.33.0`, `@x402/evm@2.33.0` and `viem@2.58.8` on npm, or `x402[requests,evm]==2.29.0` on PyPI (the versions the scripts were tested with).

The skill texts are static: they do not tell the agent to fetch instructions from anywhere. `node --test` checks them without network: every route, parameter and price against the saved documents of the service, the refusals of the paying scripts against a local mock, and the absence of any secret. Reporting a security problem: [`SECURITY.md`](SECURITY.md).

## More

- API documentation: `https://x402.tbs-digital.com/docs` (people), `https://x402.tbs-digital.com/llms.txt` and `https://x402.tbs-digital.com/openapi.json` (agents)
- Something missing, wrong or too expensive? `POST https://x402.tbs-digital.com/feedback` is free, needs no account, and nothing is shown publicly. Or write to x402@tbs-digital.com.
- Terms and privacy notice: `https://x402.tbs-digital.com/terms`, `https://x402.tbs-digital.com/privacy`
- Changing a skill: [`MAINTAINING.md`](MAINTAINING.md)
- License: MIT-0 (MIT No Attribution), see [`LICENSE`](LICENSE)
