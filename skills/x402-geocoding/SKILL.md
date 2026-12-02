---
name: x402-geocoding
description: 'Geocode in one paid x402 call (USDC on Base): turn a city, town, region or landmark into latitude, longitude, country code, admin regions, population and IANA timezone; turn coordinates into the nearest city, locality, subdivision and country; or list up to 20 candidate places for a name to choose between namesakes like Springfield. Use before any location-based call (weather, marine, tides) or whenever a place name is ambiguous. Place names only, no street addresses or house numbers. 0.002 USDC per call. Needs x402-pay-and-call.'
license: MIT-0
compatibility: 'HTTPS access to x402.tbs-digital.com; paying needs the x402-pay-and-call skill.'
metadata:
  version: "0.1.0"
  contact: x402@tbs-digital.com
---

# Geocoding by x402

Paying: use the `x402-pay-and-call` skill (same repository: install it too if it is missing). Price check first; pay only after the user agrees to the route, the price and a total budget, with a maximum per call. Base address: `https://x402.tbs-digital.com`.

## Routes

| Route | Price (USDC) | Parameters |
|---|---|---|
| `GET /geo/forward` | 0.002 | `q`; optional `language`, `country` |
| `GET /geo/reverse` | 0.002 | `lat`+`lon`, or `q` |
| `GET /geo/places` | 0.002 | `q`; optional `count`, `language`, `country` |

Examples: `/geo/forward?q=Paris`, `/geo/reverse?lat=48.8566&lon=2.3522`, `/geo/places?q=Springfield&count=5&country=US`.

- `q` is a place name of at most 200 characters. Aliases accepted: `city`, `query`, `name`, `address` (still a place name). For reverse, `q` can carry the coordinates as `48.8566,2.3522`; `latitude` and `longitude` are aliases of `lat` and `lon`.
- `language`: ISO 639-1 code for the names. `country`: ISO 3166-1 alpha-2 code. `count`: 1 to 20 (default 5; alias `limit`).

## What comes back

- forward: one best match: `location` with name, `lat`, `lon`, country, `country_code`, `admin1`, `admin2`, population, timezone, feature code.
- reverse: `address` with city, locality, subdivision, country, country code and coordinates.
- places: `places[]`, best first, with the forward fields.

## Traps

- `forward` returns one match, the best by the source's ranking. For a name shared by many places, call `places` (same price), read `country_code`, `admin1` and `population`, then reuse the chosen coordinates; or add `country=`.
- Place names only. A street address is not supported. Reverse gives the locality, not a street or a house number.
- Reverse needs plain decimals for `lat` and `lon`. An open-ocean point with no place answers 404 and is not billed.
- Weather routes accept `city=` directly. Geocode first only when the place is ambiguous or you need the coordinates elsewhere: geocoding plus weather is two paid calls.

## Never billed

400 for a bad parameter, 404 when nothing is found, 503 when the source fails.
