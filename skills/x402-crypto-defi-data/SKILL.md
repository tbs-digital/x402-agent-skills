---
name: x402-crypto-defi-data
description: 'Crypto token price, market cap, 24h volume, DeFi TVL, best-APY yield pools, and daily ECB currency exchange rates and conversion. Prices in USD carry their observation time (btc, eth, sol, usdc, usdt, bnb, xrp, ada, doge, pol, or any DefiLlama coin key); pools filter by chain, project, token, stablecoin and minimum TVL; a bundle returns price, market, top chains and top yields at once; FX covers about 30 currencies over the past 90 days. Use for portfolio, trading, treasury, invoicing and yield agents. Not real-time ticks. Paid per call with x402 (USDC on Base, no account): 0.002 USDC. Needs x402-pay-and-call.'
license: MIT-0
compatibility: 'HTTPS access to x402.tbs-digital.com; paying needs the x402-pay-and-call skill.'
metadata:
  version: "0.3.0"
  contact: x402@tbs-digital.com
---

# Crypto prices, market data, DeFi and exchange rates by x402

Paying: use the `x402-pay-and-call` skill (same repository: install it too if it is missing). Price check first; pay only after the user agrees to the route, the price and a total budget, with a maximum per call. Base address: `https://x402.tbs-digital.com`.

## Routes

| Route | Price (USDC) | Parameters |
|---|---|---|
| `GET /crypto/price` | 0.002 | `symbols` (required); optional `coins` |
| `GET /crypto/market` | 0.002 | `symbol` (required); optional `id` |
| `GET /defi/tvl` | 0.002 | optional `protocol`, `chain` |
| `GET /defi/yields` | 0.002 | optional `chain`, `project`, `symbol`, `min_tvl`, `include_outliers`, `stablecoin`, `limit` |
| `GET /crypto/bundle` | 0.002 | optional `symbols`, `chain` |
| `GET /crypto/fx` | 0.002 | optional `base` (or `from`), `symbols` (or `to`), `amount`, `date` |

Examples: `/crypto/price?symbols=btc,eth`, `/crypto/market?symbol=btc`, `/defi/tvl?protocol=aave`, `/defi/tvl?chain=Ethereum`, `/defi/yields?chain=Ethereum&project=aave-v3&symbol=USDC&stablecoin=true&limit=20`, `/crypto/bundle?symbols=btc,eth&chain=Ethereum`, `/crypto/fx?base=USD&symbols=EUR,GBP&amount=100`.

Values:
- `symbols`: comma-separated tickers (btc, eth, sol, usdc, usdt, bnb, xrp, ada, doge, matic, pol), up to 50 coins per call. `symbols` is required on every call. `coins`: comma-separated DefiLlama coin keys such as `coingecko:ethereum`; it is sent in addition to `symbols` (for example `symbols=eth&coins=coingecko:ethereum`) and wins over it, and the answer then carries `warnings`.
- `symbol`: one ticker, required. `id`: a Coinpaprika id such as `btc-bitcoin`, sent in addition to `symbol` (`symbol=btc&id=btc-bitcoin`); it wins over `symbol`, with `warnings`.
- `protocol`: a DefiLlama protocol slug (lowercase). `chain`: a chain name (capitalised). With neither, `/defi/tvl` returns the top chains by TVL.
- `min_tvl`: default 1000000; 0 removes the TVL floor only. `stablecoin` and `include_outliers`: true or false. `limit`: 1 to 50 (default 20).
- `/crypto/fx`: 3-letter currency codes. `base` defaults to EUR, `symbols` to every currency (at most 40). `amount`: a positive decimal with a dot. `date`: YYYY-MM-DD within the past 90 days, default the latest publication. Send `base` or `from`, not both; `symbols` or `to`, not both.

## What comes back

- price: `prices[]` with `coin`, `symbol`, `price_usd`, `confidence`, `observed_at` (DefiLlama).
- market: `market` with rank, price, market cap, 24h volume, 24h change, supply (Coinpaprika).
- tvl: the protocol or chain TVL in USD, or the top chains.
- yields: `pools[]` with chain, project, symbol, TVL, `apy`, `apy_base`, `apy_reward`, `outlier`, `stablecoin`.
- bundle: prices, the market block of the first symbol only, the top 10 chains by TVL and the top yields of `chain`, in one call.
- fx: `base`, `date` (the publication used), `requested_date`, `rates`, and with `amount` the `converted` values; `computed` says that cross rates and conversions are calculated from the euro reference rates; `source_url` and `notice` cite the European Central Bank.

## Traps

- `/crypto/bundle` replaces price, market, tvl and yields in one call, but its market block covers the first symbol only and its yields are the top few with a TVL floor. For another filter, use `/defi/yields`.
- Yield outliers (pools flagged for an abnormal APY) are excluded unless `include_outliers=true`. A very high APY on a small TVL is usually an incentive or an outlier: compare `apy_base` with `apy_reward`.
- A filter that leaves no pool, or a coin the source does not know, answers 404 `NO_DATA` (not billed) rather than an empty 200: relax the filter. An unknown ticker is a free 400: add `coins` for other tokens.
- Prices are not tick data: each row carries `observed_at`. Quote it when you report a price. No order book, no historical series, no trading advice.

- Exchange rates are the European Central Bank's euro reference rates, published once each working day, for information only: not live market prices. The same rates are free of charge on the European Central Bank's website: say so to the user before paying (the answer's `notice` gives the address). Cite the ECB when you report a rate. A day without publication answers the publication before it: read `date`.

## Never billed

400 for a bad parameter, 404 when there is no data, 503 when a source fails.
