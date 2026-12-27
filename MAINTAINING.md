# Maintaining

The skills are checked against saved copies of the service's public documents in `tests/fixtures/`:

| File | Source (GET, free) |
|---|---|
| `openapi.json` | `https://x402.tbs-digital.com/openapi.json` |
| `llms.txt` | `https://x402.tbs-digital.com/llms.txt` |
| `x402.json` | `https://x402.tbs-digital.com/.well-known/x402.json` |
| `challenge-weather-current.headers.txt`, `.body.json` | an unpaid `GET https://x402.tbs-digital.com/weather/current` (HTTP 402 headers and body) |
| `FETCHED_AT` | time of the refresh, UTC |

## Refresh the fixtures

```bash
cd tests/fixtures
UA="x402-agent-skills-maintainer (x402@tbs-digital.com)"
curl -fsS -A "$UA" https://x402.tbs-digital.com/openapi.json -o openapi.json
curl -fsS -A "$UA" https://x402.tbs-digital.com/llms.txt -o llms.txt
curl -fsS -A "$UA" https://x402.tbs-digital.com/.well-known/x402.json -o x402.json
curl -sS -A "$UA" -D challenge-weather-current.headers.txt -o challenge-weather-current.body.json https://x402.tbs-digital.com/weather/current
date -u +%Y-%m-%dT%H:%M:%SZ > FETCHED_AT
cd ../..
node tests/tools/make-all-routes.mjs      # regenerates references/all-routes.md
node --test
```

The challenge request is unpaid and free. Nothing in the tests calls the service.

## What fails when the service changes

| Change in the service | Failing test message | What to do |
|---|---|---|
| A price changes | `<route> price X differs from x-payment-info Y` or `writes X USDC, not in the saved documents` | edit the price in the skill table and in any sentence that writes it, then rerun |
| A route is removed or renamed | `<route> is not in openapi.json` | edit or remove the route in the skill |
| A parameter is removed or renamed | `parameter "p" of <route> is not in openapi.json` | edit the table and the examples of the skill |
| A route or a parameter is added | `all-routes.md ... run node tests/tools/make-all-routes.mjs` | regenerate it, then add the route to the skill that fits (nothing forces the skill text, so read the diff of `openapi.json`) |
| A guarantee sentence in `llms.txt` is reworded | `not in llms.txt: <sentence>` (skill and README quote them) | copy the new wording; if a guarantee is dropped, remove the sentence everywhere |
| The YouTube length or generation prices change | `the saved documents no longer state 0.05` (and similar) | update the YouTube skill and the numbers expected in the test |
| The challenge changes network, asset or scheme | the `checkChallenge` and mock tests fail | read the new challenge first; the scripts accept only USDC on Base (`eip155:8453`, scheme `exact`) and must stay that way unless the service announces more |
| A free document disappears from `llms.txt` | `free documents named in the skills are listed` | remove it from the skills |

## How a description and the landing page are written

- Clients cut a long description when many skills are installed (seen at about 140 characters). The first 140 characters say the whole job, in the words a user would use; the details, the price and the payment protocol come after. `tests/skills.test.mjs` lists, per skill, what that opening has to say.
- `README.md` is the page every link leads to. Its table prices, its example answer, its links and its guarantees are checked against the saved documents and the skills. What the scripts enforce (maximum per call, `--pay`) is said apart from what the skill only asks of the agent (the user's yes, the total budget).

## Rules for what goes into the repository

The repository is public. The scan in `tests/forbidden.test.mjs` enforces them: only the hosts it lists, only `x402@tbs-digital.com` as contact, no key-shaped string, no figures about usage or sales, no network other than Base announced as accepted, no unreleased feature. Prices come only from `x-payment-info`; guarantees are copied from `llms.txt`.

## Release

Bump `version` in `.claude-plugin/plugin.json` and in the `metadata.version` of the skills that changed, run `node --test`, commit, tag.

If you change the paying scripts, run them once against the local mock with the real payment libraries installed in a scratch folder, and run them from another folder than the one holding the libraries (the tests cover the refusals, the price check and the library lookup with stand-in packages). Last run: 2026-12-02, `@x402/fetch@2.33.0`, `@x402/evm@2.33.0`, `viem@2.58.8`, `x402==2.29.0`, against the local mock: Node and Python both paid once, receipt read. The versions written in `x402-pay-and-call/SKILL.md` and the README are the tested ones; change them together with this line after a new run.

## Publish checklist

1. The repository gets its public address: replace every `OWNER` in one pass, add `repository` to `.claude-plugin/plugin.json`, then `node tests/tools/prepublish.mjs` must print `prepublish: ok` (it fails until then, on purpose).
2. Licence: MIT-0 (decided 2026-12-02: ClawHub republishes every skill under MIT-0, so one licence serves every directory). A change of licence touches `LICENSE`, the `license:` line of each `SKILL.md`, `plugin.json`, `package.json`, the README and the licence assertions of `tests/skills.test.mjs` in one commit.
3. Repository About line: Skills that let AI agents fetch weather, company registers, sanctions screening, SEC filings, crypto and DeFi data, geocoding, YouTube transcripts and domain whois, DNS and TLS, paid per call in USDC on Base through x402. No account, no API key. Topics: `agent-skills`, `claude-skills`, `claude-code-plugin`, `claude-code-marketplace`, `codex-skills`, `openclaw-skills`, `skill-md`, `agentskills`, `x402`, `http-402`, `ai-payments`, `agentic-payments`, `usdc`, `base`, `micropayments`, `pay-per-call`.
4. The skill folder names of this repository (`x402-pay-and-call`, `x402-weather-forecast`, `x402-crypto-defi-data`, `x402-sanctions-screening`...) are the names to submit to every directory; the plugin name is permanent once published.
5. A paying skill submitted to a directory is a separate decision of the owner: the total-budget rule and the per-call cap are in `x402-pay-and-call`.

