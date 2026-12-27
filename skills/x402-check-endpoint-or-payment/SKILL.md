---
name: x402-check-endpoint-or-payment
description: 'Checks if a USDC payment settled on Base, if an x402 endpoint is payable before paying it, and tests an x402 client with one real paid call. /crypto/payment-status: send the tx hash or the PAYMENT-RESPONSE receipt and get settled, mismatch, reverted or pending, with transfers and confirmations read from two nodes. /crypto/x402-check: send the https URL of an endpoint and get a verdict (payable, malformed, not_x402 or unreachable) with the quoted price, network, asset and pay_to, fresh at each call and never paying. /crypto/ping: pay once to test your client. Paid per call with x402 (USDC on Base, no account): 0.002 USDC. Needs x402-pay-and-call.'
license: MIT-0
compatibility: 'HTTPS access to x402.tbs-digital.com; paying needs the x402-pay-and-call skill.'
metadata:
  version: "0.2.0"
  contact: x402@tbs-digital.com
---

# Check an endpoint or a payment by x402

Paying: use the `x402-pay-and-call` skill (same repository: install it too if it is missing). Price check first; pay only after the user agrees to the route, the price and a total budget, with a maximum per call. Base address: `https://x402.tbs-digital.com`.

## Routes

| Route | Price (USDC) | Parameters |
|---|---|---|
| `GET /crypto/x402-check` | 0.002 | `url`; optional `method` |
| `GET /crypto/payment-status` | 0.002 | `tx` or `receipt`; optional `pay_to`, `payer`, `amount`, `sent_at` |
| `GET /crypto/ping` | 0.002 | optional `echo` |

Examples: `/crypto/x402-check?url=https%3A%2F%2Fx402.tbs-digital.com%2Fweather%2Fcurrent`, `/crypto/payment-status?tx=<your transaction hash>`, `/crypto/ping?echo=my-client-check`.

- `url`: the https URL of the endpoint, percent-encoded when it carries its own `?` or `&` (otherwise the rest is read as parameters of this route), on a public DNS name and the default port. `method`: `GET` (default) or `POST`.
- `tx`: a Base mainnet transaction hash (0x and 64 hex characters). `receipt`: the base64 `PAYMENT-RESPONSE` header a seller returned. Either alone is valid; both must name the same transaction.
- `pay_to`, `payer`: expected recipient and sender. `amount`: expected USDC amount, a decimal string with up to 6 decimals. `sent_at`: when you sent the payment, ISO-8601 with a time zone, or epoch seconds.
- `echo`: 1 to 64 characters among letters, digits, dot, underscore and hyphen; returned as is.

## Use

- Before paying a seller you do not know: `x402-check`. One unpaid request, it never pays. The verdict is `payable`, `malformed`, `not_x402` or `unreachable`, with the quote (price, network, asset, pay_to). It tells what our checker saw from our host at `checked_at`: a `payable` verdict avoids wasted first calls; it does not say that the seller's answers are right. This checker also sells routes in this market; say so to the user. Refused or throttled targets are not charged.
- For our own routes the 402 is already free: a plain GET without payment shows the price. Use `x402-check` for other sellers.
- After paying: `payment-status` with the `tx` hash or the `receipt`. States: `settled`, `mismatch` and `reverted` are mined; `pending` may still land. Pass `pay_to`, `payer` and `amount` to get a `matched` verdict, and `sent_at` to get timing.
- To test your own client wiring: `ping` pays once and returns what the seller read of your payment (payer, price, network, asset, pay_to, the header you used, your echo). The settlement transaction is in the `PAYMENT-RESPONSE` header of the reply.

## Traps

- `pending` is not `reverted`. `reverted` is final. `pending` may still land: a blind retry can pay twice, so wait and ask again after `timing.recheck_after_s`.
- With `sent_at`, a payment not yet visible answers `too_early: true` and is not charged. A hash unknown to both nodes is a 404 `NO_DATA` with a reason in the body. Nodes unreadable: 503, not charged.
- `payment-status` reads Base mainnet USDC transfers only.
- Every instant in an answer is tied to a clock named in `clocks` (our server, the chain's block time, or the clock you supplied). Compare instants only when they share a clock.

## Never billed

400 for a bad parameter, 404 when there is no data, 503 when the nodes cannot be read, `too_early` answers, refused or throttled targets.
