---
name: x402-domain-lookup
description: 'Look up an Internet domain in one paid x402 call (USDC on Base): whois over RDAP (registered or not, registrar, created, updated and expiry dates, status codes, nameservers, DNSSEC), DNS records (A, AAAA, MX, TXT, NS, CNAME, SOA, CAA with TTLs), the TLS certificate of a host (issuer, names covered, days remaining, chain and host name validity), or an e-mail address check (syntax, mail exchangers, disposable and role flags, no message sent). Use for domain availability and expiry checks, certificate monitoring, mail setup debugging and sign-up address checks. 0.002 to 0.005 USDC per call. Needs x402-pay-and-call.'
license: MIT-0
compatibility: 'HTTPS access to x402.tbs-digital.com; paying needs the x402-pay-and-call skill.'
metadata:
  version: "0.1.0"
  contact: x402@tbs-digital.com
---

# Whois, DNS, certificate and e-mail checks by x402

Paying: use the `x402-pay-and-call` skill (same repository: install it too if it is missing). Price check first; pay only after the user agrees to the route, the price and a total budget, with a maximum per call. Base address: `https://x402.tbs-digital.com`.

## Routes

| Route | Price (USDC) | Parameters |
|---|---|---|
| `GET /domain/whois` | 0.005 | `domain` (required) |
| `GET /domain/dns` | 0.002 | `domain` (required); optional `types` |
| `GET /domain/ssl` | 0.003 | `host` (required) |
| `GET /domain/email` | 0.002 | `email` (required) |

Examples: `/domain/whois?domain=example.com`, `/domain/dns?domain=example.com&types=MX,TXT`, `/domain/ssl?host=www.example.org`, `/domain/email?email=jane@example.com`.

Values:
- whois `domain`: exactly the registrable name, `label.tld`. A sub-domain such as `www.example.com` is a free 400.
- dns `domain`: any public host name. `types`: comma-separated among A, AAAA, MX, TXT, NS, CNAME, SOA, CAA (default A,AAAA,MX,TXT,NS,SOA).
- ssl `host`: a bare host name, no scheme, path or port. The port is always 443.
- Names with accents are accepted and converted to their `xn--` form.

## What comes back

- whois: `registered`, `registrar` (`name`, `iana_id`), `status[]`, `created`, `updated`, `expires`, `nameservers[]`, `dnssec`, `registrant` (organisation and country only, often null), `registry.source_url`.
- dns: `records` by type, `unresolved_types` (asked, but the resolver failed for them), `truncated_types`.
- ssl: `certificate` (`subject_cn`, `issuer_cn`, `valid_from`, `valid_to`, `days_remaining`, `expired`, `sans[]`, `fingerprint_sha256`), `chain[]`, `chain_valid`, `chain_error`, `hostname_match`, `protocol`, `cipher`.
- email: `syntax_valid`, `domain_exists`, `mx_records[]`, `null_mx`, `domain_accepts_mail`, `disposable`, `local_part_role_account`.

Every answer carries `retrieved_at`: the time the source was read. Quote it with a result that can change.

## Traps

- Two "no" answers are results, and are billed: whois `registered` false (the registry holds no such name) and email `domain_exists` false.
- `registered` false means the registry has no record at that moment. It does not say that the name can be bought, nor at what price: a registry can reserve it.
- whois does not cover every ending. .com, .net, .org, .info, .ai, .fr and .nl are served; others, .uk, .de and .io among them, answer a free 400 that says why. Send the request without paying to find out: the refusal comes before the price.
- The mailbox itself is never checked. `domain_accepts_mail` says that the domain publishes a mail server, not that the person exists.
- An expired, self-signed or mismatched certificate is an answer: read `chain_valid`, `chain_error`, `hostname_match` and `expired` before calling a site safe.
- The same name can be asked about twice a minute on dns, ssl and email. The next one answers 429, not billed: wait a minute.

## Never billed

400 for a bad parameter or an ending that is not served, 404 when the name does not resolve, has no record of the asked types or shows no certificate, 422 for a host whose address is not public, 429 when a limit is reached, 503 when a source fails.
