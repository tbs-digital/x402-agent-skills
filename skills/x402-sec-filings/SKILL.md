---
name: x402-sec-filings
description: 'Look up a US public company in SEC EDGAR through paid x402 calls (USDC on Base): resolve a ticker or company name to its 10-digit CIK, list recent filings (10-K, 10-Q, 8-K and other forms) with the direct sec.gov document URL, or pull XBRL financial facts (revenue, net income, operating income, assets, liabilities, equity, cash, EPS; us-gaap and IFRS) where every value cites its accession number, form and filing date. Use for equity research, due diligence, earnings and annual-report questions. Not real-time quotes. 0.002 USDC per call, 0.003 for facts. Needs x402-pay-and-call.'
license: MIT-0
compatibility: 'HTTPS access to x402.tbs-digital.com; paying needs the x402-pay-and-call skill.'
metadata:
  version: "0.1.0"
  contact: x402@tbs-digital.com
---

# SEC EDGAR filings and facts by x402

Paying: use the `x402-pay-and-call` skill (same repository: install it too if it is missing). Price check first; pay only after the user agrees to the route, the price and a total budget, with a maximum per call. Base address: `https://x402.tbs-digital.com`.

## Routes

| Route | Price (USDC) | Parameters |
|---|---|---|
| `GET /sec/resolve` | 0.002 | `ticker` or `name` |
| `GET /sec/filings` | 0.002 | `ticker` or `cik`; optional `type`, `form`, `limit` |
| `GET /sec/facts` | 0.003 | `ticker` or `cik`; optional `concept`, `concepts`, `fy`, `fp`, `period` |

Examples: `/sec/resolve?ticker=AAPL`, `/sec/filings?ticker=AAPL&type=10-K&limit=20`, `/sec/facts?ticker=AAPL&concept=NetIncomeLoss&fy=2023&fp=FY`.

Values:
- `type` (alias `form`): 10-K, 10-Q, 8-K and other form names. `limit`: 1 to 50 (default 20).
- `concept`: one XBRL concept such as `NetIncomeLoss`, `us-gaap:Assets` or `ifrs-full:Revenue`; omit it for the core financials. `concepts`: up to 10, comma-separated.
- `fy`: fiscal year. `fp`: `FY`, `Q1`, `Q2` or `Q3` (the fourth quarter is inside FY). `period`: `annual` (12 months) or `quarter` (3 months).

## Which call

- A ticker works directly in `filings` and `facts`. Call `resolve` only when you hold a name, or need the CIK.
- `filings` returns pointers: each row has the form, the filing date, the accession number and the sec.gov URL of the primary document. Fetch that URL yourself (free, on sec.gov) when you need the text. The route does not return the filing text.
- `facts` returns numbers as filed, each with unit, period, fiscal year, form, accession number and filing date.

## Traps

- `facts` returns the newest period per concept unless `fy`, `fp` or `period` narrow it. Check `end`, `fy`, `fp` and `period_months` of each row before comparing companies. `period=annual` selects the 12-month figure.
- An unknown or ambiguous ticker or name is a 404 `NOT_FOUND`; an unknown concept is a 404 `NO_DATA` with suggestions. Neither is billed.
- Amounts are reported as filed, in the filed unit. No restatement, no derived ratios, no real-time quotes.
- `filings` has a `coverage` block that says how far back the search went.

## Never billed

400 for a bad parameter, 404 when nothing is found, 503 when EDGAR cannot be read.
