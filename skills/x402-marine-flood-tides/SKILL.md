---
name: x402-marine-flood-tides
description: 'Get sea and river conditions for a coastal or river coordinate through pay-per-call x402 routes (USDC on Base): significant wave height, swell, wave period and direction, ocean current; hourly sea level with high and low tide times; river discharge and flood risk. Use for shipping, offshore, fishing, surfing, port operations, flood forecasting, insurance or river logistics. Inland or open-water points return a free 404 NO_DATA. Tides are a global sea-level model, not a harmonic tide table, not for navigation. 0.002 USDC per call. Needs the x402-pay-and-call skill.'
license: MIT-0
compatibility: 'HTTPS access to x402.tbs-digital.com; paying needs the x402-pay-and-call skill.'
metadata:
  version: "0.1.0"
  contact: x402@tbs-digital.com
---

# Sea, tides and river flow by x402

Paying: use the `x402-pay-and-call` skill (same repository: install it too if it is missing). Price check first; pay only after the user agrees to the route, the price and a total budget, with a maximum per call. Base address: `https://x402.tbs-digital.com`.

## Routes

| Route | Price (USDC) | Parameters |
|---|---|---|
| `GET /weather/marine` | 0.002 | `city` or `lat`+`lon`; optional `timezone`, `language`, `country` |
| `GET /weather/tides` | 0.002 | `city` or `lat`+`lon`; optional `hours`, `timezone`, `language`, `country` |
| `GET /weather/flood` | 0.002 | `city` or `lat`+`lon`; optional `timezone`, `language`, `country` |

Examples: `/weather/marine?city=Saint-Malo`, `/weather/tides?city=Saint-Malo&hours=48`, `/weather/flood?city=Paris`.

- `hours` is an integer from 1 to 168 (default 24).
- Same `city` or coordinates rule as the weather routes: a place name, or both `lat` and `lon`.

## What each route returns

- `marine`: wave height, direction and period, wind-wave and swell components, ocean current speed and direction, sea surface temperature, with the observation time.
- `tides`: hourly `series` of sea level in metres and derived `extremes` (high and low), plus a note.
- `flood`: river discharge (and its statistical variants) for the nearest river cell of the 5 km grid, the grid position, and the discharge at the requested point.

## Traps

- Use a coastal point for `marine` and `tides`. An inland or open-water point can hold no data: the route answers 404 `NO_DATA` and is not billed.
- Tides come from a global sea-level model, not a harmonic tide table. Do not use them for navigation. Heights are model heights, so negative values occur. With a short `hours`, a rising or falling stretch can contain no high or low.
- `flood` describes the nearest river cell of the grid, not the exact point: compare the grid position with your point before drawing a conclusion.
- Times are in the location's local timezone unless you set `timezone`.
- Ambiguous city names: check `location.country_code` or send coordinates (skill `x402-geocoding`).

## Never billed

400 for a bad parameter, 404 `NO_DATA` when the source has nothing at the point, 503 when the source fails.
