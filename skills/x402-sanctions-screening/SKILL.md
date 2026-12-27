---
name: x402-sanctions-screening
description: 'Screen a person or company name against the OFAC SDN and UN sanctions lists for AML, KYC and KYB, with aliases, fuzzy matching and scores. Use before onboarding a customer, paying a vendor or releasing funds. Each match carries its list, program, type and source reference; also possible_matches (respelled or reordered names) and first_pass_review, a strong, moderate or weak label per match (weak is likely a coincidence: review if cheap, not a verdict). Latin letters only; wallets are not screened. Informational, not legal advice. Paid per call with x402 (USDC on Base, no account): 0.004 USDC. Needs x402-pay-and-call.'
license: MIT-0
compatibility: 'HTTPS access to x402.tbs-digital.com; paying needs the x402-pay-and-call skill.'
metadata:
  version: "0.2.0"
  contact: x402@tbs-digital.com
---

# Sanctions name screening by x402

Paying: use the `x402-pay-and-call` skill (same repository: install it too if it is missing). Price check first; pay only after the user agrees to the route, the price and a total budget, with a maximum per call. Base address: `https://x402.tbs-digital.com`.

## Routes

| Route | Price (USDC) | Parameters |
|---|---|---|
| `GET /screen/entity` | 0.004 | `name`; optional `type`, `min_score`, `limit` |
| `GET /screen/status` | free | none |

Example: `/screen/entity?name=Vladimir%20Putin`.

- `name`: a person or an organisation, at most 200 characters.
- `type`: `individual` or `entity`. `min_score`: a number from 0.5 to 1 (default 0.6; a lower value is refused with a free 400). `limit`: 1 to 50 (default 10).

Before paying, call the free `GET /screen/status`: it gives `refreshed_at` for each list and the entries per list. Quote those dates in your report.

## Reading the answer

1. `matches`: the first pass, scored 0 to 1 against names and aliases, kept at or above `min_score`. Each has `name`, `score`, `list`, `program`, `type`, `source_ref`, `matched_alias`. It is never filtered.
2. `first_pass_review.labels`: one label per match (join on `source_ref`), each with a `strength` and a `reason`: `strong`, `moderate` or `weak`. A label never removes a match. `weak` means likely a coincidence (a near spelling, or only common words shared): review if cheap, not a verdict. `review_count` is the number of matches not labelled weak.
3. `possible_matches`: respelled or reordered names that the first pass did not return, each with a status, a reason and a strength.
4. `lists_checked` and `disclaimer`: show them to the user.

Set your own review rule for what goes to a person; the labels only rank the matches. Only `weak` matches means "no likely match; coincidences listed". Read `possible_matches` before saying "clear".

## Traps

- Zero matches is a billed result (HTTP 200, `match_count` 0). It means no list entry reached `min_score`, not "cleared". Read `possible_matches` and `unscreened_text`.
- Latin letters only. Text in other scripts is not screened: `unscreened_text` names what was left out, and a name with no usable Latin part is refused with a free 400. Transliterate before calling and say so to the user.
- Lists screened: OFAC SDN and the UN consolidated list. Not wallet addresses, not the other national lists, not adverse media. Say so in the report.
- One name per call. A person known under several spellings is several calls.
- A single generic word (such as "limited" or "bank") gives weak matches: report that, not a risk.
- The result is informational, not legal advice; verify against the official sources before any decision.

## Never billed

400 for a bad parameter or a name with no Latin part, 503 when the lists are unavailable. A screening that matches nobody is billed.
