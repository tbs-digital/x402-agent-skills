# Coverage by register

| Register | Reached with | Officers | Activity |
|---|---|---|---|
| France (SIREN, SIRET) | `country=fr` or an id of type `siren` / `siret` | yes | code and label (section) |
| EU VAT (VIES) | `vat`, or `country=eu` | no | none |
| Global LEI (GLEIF) | `country=global`, or id type `lei` | no | none |
| Norway | `country=no` | yes | code and label |
| Finland | `country=fi` | no | code and label |
| Ireland | `country=ie` | no | code only |
| Czechia | `country=cz` | no | none |

Source: the route descriptions in `/openapi.json`. Fields of `resolve`: `query`, `best` (id, name, country, confidence, address, ambiguous, registration numbers), `candidates[]`, `provenance[]`. Fields of `lookup`: `record` (id, name, status, legal form, registration numbers, address, activity, size) and `provenance` (source, retrieval time, record URL, record update time).
