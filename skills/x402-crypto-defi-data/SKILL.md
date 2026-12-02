---
name: x402-crypto-defi-data
description: 'Get crypto and DeFi numbers in one paid x402 call (USDC on Base): USD token prices with observation time (btc, eth, sol, usdc, usdt, bnb, xrp, ada, doge, pol, or any DefiLlama coin key), market cap, 24h volume, supply, rank and 24h change, DeFi TVL by protocol or chain, best-APY yield pools with filters (chain, project, token, stablecoin, minimum TVL), or a bundle of price, market, top chains and top yields. Use for portfolio, trading, treasury and yield agents. Prices and market data are not real-time ticks: read observed_at. 0.002 USDC per call. Needs x402-pay-and-call.'
license: MIT-0
compatibility: 'HTTPS access to x402.tbs-digital.com; paying needs the x402-pay-and-call skill.'
metadata:
  version: "0.1.0"
  contact: x402@tbs-digital.com
---

# Crypto prices, market data and DeFi by x402

Paying: use the `x402-pay-and-call` skill (same repository: install it too if it is missing). Price check first; pay only after the user agrees to the route, the price and a total budget, with a maximum per call. Base address: `https://x402.tbs-digital.com`.

## Routes

| Route | Price (USDC) | Parameters |
|---|---|---|
| `GET /crypto/price` | 0.002 | `symbols` (required); optional `coins` |
| `GET /crypto/market` | 0.002 | `symbol` (required); optional `id` |
| `GET /defi/tvl` | 0.002 | optional `protocol`, `chain` |
| `GET /defi/yields` | 0.002 | optional `chain`, `project`, `symbol`, `min_tvl`, `include_outliers`, `stablecoin`, `limit` |
| `GET /crypto/bundle` | 0.002 | optional `symbols`, `chain` |

Examples: `/crypto/price?symbols=btc,eth`, `/crypto/market?symbol=btc`, `/defi/tvl?protocol=aave`, `/defi/tvl?chain=Ethereum`, `/defi/yields?chain=Ethereum&project=aave-v3&symbol=USDC&stablecoin=true&limit=20`, `/crypto/bundle?symbols=btc,eth&chain=Ethereum`.

Values:
- `symbols`: comma-separated tickers (btc, eth, sol, usdc, usdt, bnb, xrp, ada, doge, matic, pol), up to 50 coins per call. `symbols` is required on every call. `coins`: comma-separated DefiLlama coin keys such as `coingecko:ethereum`; it is sent in addition to `symbols` (for example `symbols=eth&coins=coingecko:ethereum`) and wins over it, and the answer then carries `warnings`.
- `symbol`: one ticker, required. `id`: a Coinpaprika id such as `btc-bitcoin`, sent in addition to `symbol` (`symbol=btc&id=btc-bitcoin`); it wins over `symbol`, with `warnings`.
- `protocol`: a DefiLlama protocol slug (lowercase). `chain`: a chain name (capitalised). With neither, `/defi/tvl` returns the top chains by TVL.
- `min_tvl`: default 1000000; 0 removes the TVL floor only. `stablecoin` and `include_outliers`: true or false. `limit`: 1 to 50 (default 20).

## What comes back

- price: `prices[]` with `coin`, `symbol`, `price_usd`, `confidence`, `observed_at` (DefiLlama).
- market: `market` with rank, price, market cap, 24h volume, 24h change, supply (Coinpaprika).
- tvl: the protocol or chain TVL in USD, or the top chains.
- yields: `pools[]` with chain, project, symbol, TVL, `apy`, `apy_base`, `apy_reward`, `outlier`, `stablecoin`.
- bundle: prices, the market block of the first symbol only, the top 10 chains by TVL and the top yields of `chain`, in one call.

## Traps

- `/crypto/bundle` replaces price, market, tvl and yields in one call, but its market block covers the first symbol only and its yields are the top few with a TVL floor. For another filter, use `/defi/yields`.
- Yield outliers (pools flagged for an abnormal APY) are excluded unless `include_outliers=true`. A very high APY on a small TVL is usually an incentive or an outlier: compare `apy_base` with `apy_reward`.
- A filter that leaves no pool, or a coin the source does not know, answers 404 `NO_DATA` (not billed) rather than an empty 200: relax the filter. An unknown ticker is a free 400: add `coins` for other tokens.
- Prices are not tick data: each row carries `observed_at`. Quote it when you report a price. No order book, no historical series, no trading advice.

## Never billed

400 for a bad parameter, 404 when there is no data, 503 when a source fails.
