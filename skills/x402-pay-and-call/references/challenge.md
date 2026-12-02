# The 402 challenge

A bare `GET` of a paid route answers HTTP 402. The `payment-required` response header holds base64 JSON; the body holds the same object.

Fields read by the scripts:

| Field | Meaning |
|---|---|
| `x402Version` | protocol version, `2` |
| `resource.url` | the route being priced |
| `accepts[0].scheme` | `exact` |
| `accepts[0].network` | `eip155:8453` (Base mainnet) |
| `accepts[0].asset` | USDC on Base, `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` |
| `accepts[0].amount` | price in atomic USDC units, 6 decimals (`2000` = 0.002 USDC) |
| `accepts[0].payTo` | the seller's receiving address |
| `accepts[0].maxTimeoutSeconds` | how long the signed payment stays valid |

Read the price without the scripts:

```bash
curl -s -D - -o /dev/null "https://x402.tbs-digital.com/weather/current" \
  | awk -F': ' 'tolower($1)=="payment-required"{print $2}' | tr -d '\r\n' | base64 -d | jq '.accepts[0]'
```

The client retries once with the payment attached. A second 402 means no data was delivered. After a successful call the `PAYMENT-RESPONSE` header holds base64 JSON with `success`, `transaction`, `network` and `payer`.
