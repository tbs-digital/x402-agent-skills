# All paid routes

Generated from `tests/fixtures/openapi.json` by `tests/tools/make-all-routes.mjs`. Prices are the fixed prices of `x-payment-info` (USDC per call). The youtube transcript price follows the length of the video: the 402 states it.

| Route | Price (USDC) | Parameters (see the route's skill for which are required) |
|---|---|---|
| `GET /weather/current` | 0.002 | `city`, `lat`, `lon`, `timezone`, `language`, `country` |
| `GET /weather/historical` | 0.002 | `city`, `lat`, `lon`, `start`, `end`, `date`, `timezone` |
| `GET /weather/now` | 0.002 | `city`, `lat`, `lon`, `timezone`, `language`, `country` |
| `GET /weather/air-quality` | 0.002 | `city`, `lat`, `lon`, `timezone`, `language`, `country` |
| `GET /weather/marine` | 0.002 | `city`, `lat`, `lon`, `timezone`, `language`, `country` |
| `GET /weather/flood` | 0.002 | `city`, `lat`, `lon`, `timezone`, `language`, `country` |
| `GET /weather/solar` | 0.002 | `city`, `lat`, `lon`, `timezone`, `language`, `country` |
| `GET /weather/agriculture` | 0.003 | `city`, `lat`, `lon`, `timezone`, `language`, `country` |
| `GET /weather/tides` | 0.002 | `city`, `lat`, `lon`, `timezone`, `language`, `country`, `hours` |
| `GET /company/resolve` | 0.004 | `name`, `vat`, `domain`, `country`, `director`, `city` |
| `GET /company/lookup` | 0.002 | `id`, `id_type`, `country` |
| `GET /crypto/price` | 0.002 | `symbols`, `coins` |
| `GET /crypto/market` | 0.002 | `symbol`, `id` |
| `GET /defi/tvl` | 0.002 | `protocol`, `chain` |
| `GET /defi/yields` | 0.002 | `chain`, `project`, `symbol`, `min_tvl`, `include_outliers`, `stablecoin`, `limit` |
| `GET /crypto/bundle` | 0.002 | `symbols`, `chain` |
| `GET /crypto/payment-status` | 0.002 | `tx`, `receipt`, `pay_to`, `payer`, `amount`, `sent_at` |
| `GET /crypto/x402-check` | 0.002 | `url`, `method` |
| `GET /crypto/ping` | 0.002 | `echo` |
| `GET /crypto/fx` | 0.002 | `base`, `symbols`, `amount`, `date`, `from`, `to` |
| `GET /screen/entity` | 0.004 | `name`, `type`, `min_score`, `limit` |
| `GET /sec/resolve` | 0.002 | `ticker`, `name` |
| `GET /sec/filings` | 0.002 | `ticker`, `cik`, `type`, `form`, `limit` |
| `GET /sec/facts` | 0.003 | `ticker`, `cik`, `concept`, `concepts`, `fy`, `fp`, `period` |
| `GET /geo/forward` | 0.002 | `q`, `city`, `query`, `name`, `address`, `language`, `country` |
| `GET /geo/reverse` | 0.002 | `lat`, `lon`, `latitude`, `longitude`, `q` |
| `GET /geo/places` | 0.002 | `q`, `count`, `limit`, `city`, `query`, `name`, `address`, `language`, `country` |
| `GET /youtube/transcript` | 0.01 | `url`, `lang`, `format`, `job_id` |
| `GET /domain/whois` | 0.005 | `domain` |
| `GET /domain/dns` | 0.002 | `domain`, `types` |
| `GET /domain/ssl` | 0.003 | `host` |
| `GET /domain/email` | 0.002 | `email` |
