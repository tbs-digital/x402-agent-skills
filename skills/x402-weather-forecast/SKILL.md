---
name: x402-weather-forecast
description: 'Weather for a city or coordinates: current, 7-day forecast, past daily temperatures, air quality, pollen, solar radiation, soil, irrigation. Also 24-hour hourly series, severe-weather alerts, UV, sunrise and moon phase, evapotranspiration. Use for "what is the weather in Paris", "will it rain", "pollen today", "PV yield", "was it hot last week". One call of /weather/current replaces separate forecast, air-quality and astronomy lookups. Paid per call with x402 (USDC on Base, no account): 0.002 USDC, 0.003 for soil. Needs x402-pay-and-call.'
license: MIT-0
compatibility: 'HTTPS access to x402.tbs-digital.com; paying needs the x402-pay-and-call skill.'
metadata:
  version: "0.2.0"
  contact: x402@tbs-digital.com
---

# Weather by x402

Paying: use the `x402-pay-and-call` skill (same repository: install it too if it is missing). Price check first; pay only after the user agrees to the route, the price and a total budget, with a maximum per call. Base address: `https://x402.tbs-digital.com`.

## Routes

| Route | Price (USDC) | Parameters |
|---|---|---|
| `GET /weather/current` | 0.002 | `city` or `lat`+`lon`; optional `timezone`, `language`, `country` |
| `GET /weather/now` | 0.002 | same as current |
| `GET /weather/historical` | 0.002 | `city` or `lat`+`lon`; optional `start`, `end`, `date`, `timezone` |
| `GET /weather/air-quality` | 0.002 | same as current |
| `GET /weather/solar` | 0.002 | same as current |
| `GET /weather/agriculture` | 0.003 | same as current |

Examples: `/weather/current?city=Paris`, `/weather/historical?city=Paris&start=2026-07-01&end=2026-07-07`, `/weather/air-quality?city=Paris`.

Parameter rules:
- Give `city` (a place name) or both `lat` (-90 to 90) and `lon` (-180 to 180). Sending both a city and coordinates, or a lone `lat` or `lon`, is refused with a free 400. The OpenAPI file lists `city` first because it is the first alternative.
- `timezone`: an IANA name such as `Europe/Paris`, `UTC` or `auto`; the default is the location's local time.
- `language` (2 letters) and `country` (2-letter ISO code) apply to the place lookup when you send `city`.
- `start` and `end` (YYYY-MM-DD) default to the last 7 complete UTC days and to yesterday; `date` is one day and is not sent together with `start` or `end`.

## Which route

- `/weather/current` holds current conditions, 24-hour hourly series, 7-day daily forecast, air quality, solar, astronomy (sunrise, sunset, moon phase) and rule-derived alerts. Do not add `now`, `air-quality` or `solar` calls for the same place: `current` already holds those blocks.
- `/weather/now`: current conditions only, plus today's min and max and an air-quality snapshot, no hourly series.
- `/weather/air-quality`: European and US AQI, particulates, gases and pollen where available.
- `/weather/solar`: shortwave, direct, diffuse and normal radiation, sunshine duration.
- `/weather/agriculture`: soil moisture and temperature at several depths, evapotranspiration, vapour pressure deficit.
- `/weather/historical`: daily archive for a past range (min and max temperature, precipitation).
- Sea state, tides and rivers: skill `x402-marine-flood-tides`.

Fields of each block: `references/answer-fields.md`.

## Traps

- Place names are ambiguous. Read `location.country`, `location.country_code` and `location.alternatives` in the answer before using it. If the place is wrong, add `country=`, send `lat` and `lon`, or look the place up first with `x402-geocoding` (`/geo/places`).
- Every answer says `cached` and `data_age_s`: quote the age when you report the weather.
- A past range must end before today; the 400 names the accepted dates. Read it instead of guessing.
- Over open sea or where the source holds nothing, a route answers 404 `NO_DATA` and is not billed.
- Alert texts are written in English.

## Never billed

400 for a bad or contradictory parameter, 404 `NO_DATA` when the source has nothing, 503 when the source fails.
