# AGENTS.md

This repository holds Agent Skills (`skills/<name>/SKILL.md`) for calling the pay-per-call x402 APIs served at `https://x402.tbs-digital.com`. Each call is paid in USDC on Base mainnet; there is no account and no API key.

## How to use these skills

1. Start with `skills/x402-pay-and-call/SKILL.md`. It explains the check-then-pay flow and ships a price-check and paying script (`scripts/x402_call.mjs`, `scripts/x402_call.py`).
2. Pick the skill for the job from the table in that file (weather, marine, company, sanctions, crypto, SEC, geocoding, YouTube, domain names, endpoint and payment checks).
3. Read the price first. It is free: a request without payment answers HTTP 402 with the exact price.
4. Pay only after the user agrees to the route and the price, always with a maximum amount per call, and within a total budget agreed with the user before the first payment (stop and ask when the next call would pass it). The scripts enforce the maximum per call and pay only with `--pay`; the yes and the total budget are yours to keep. The private key comes only from the environment variable `EVM_PRIVATE_KEY`.

## What is never billed

A malformed request (HTTP 400), an answer without data (HTTP 404) and a source failure (HTTP 503) are not billed. Three "no" answers are results and are billed: a sanctions screening that matches nobody, a domain name that is not registered, an e-mail domain that does not exist. The exact wording is in the `x402-pay-and-call` skill.

## Working on this repository

- Run the tests with `node --test` (no network, no dependency to install).
- Prices and routes come from `tests/fixtures/openapi.json`; see `MAINTAINING.md` before changing a skill.
- Contact: x402@tbs-digital.com
