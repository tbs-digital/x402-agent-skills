---
name: x402-youtube-transcript
description: 'Get the transcript of a public YouTube video by URL or id through a paid x402 call (USDC on Base): the original-language captions as plain text, timestamped segments, SRT or VTT, with title, channel, duration, language and word count. Use to summarize, quote, search or translate a video. Never machine-translated captions. The 402 states the price for that video before you pay. If a video has no captions, request a machine transcript (free to start, paid on delivery) and poll the job. Playlist listing is free. From 0.01 USDC per transcript. Needs x402-pay-and-call.'
license: MIT-0
compatibility: 'HTTPS access to x402.tbs-digital.com; paying needs the x402-pay-and-call skill.'
metadata:
  version: "0.1.0"
  contact: x402@tbs-digital.com
---

# YouTube transcripts by x402

Paying: use the `x402-pay-and-call` skill (same repository: install it too if it is missing). Price check first; pay only after the user agrees to the route, the price and a total budget, with a maximum per call. Base address: `https://x402.tbs-digital.com`.

## Routes

| Route | Price (USDC) | Parameters |
|---|---|---|
| `GET /youtube/transcript` | 0.01 and up, the 402 states the price of the video | `url`; optional `lang`, `format`; or `job_id` in place of `url` |
| `POST /youtube/generate` | free | `url` |
| `GET /youtube/generate/{job_id}` | free | `job_id` |
| `GET /youtube/playlist` | free | `url`; optional `lang`, `format`, `page` |

Examples: `/youtube/transcript?url=dQw4w9WgXcQ` (the 11-character id), `/youtube/transcript?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3DdQw4w9WgXcQ` (a full URL, percent-encoded).

- `url`: a video URL or an 11-character id, one video per call. Prefer the id. A full URL goes in percent-encoded (`encodeURIComponent`, `curl --data-urlencode`): an unencoded `&t=30s` or `&list=...` would be read as parameters of the route, not as part of the URL. A playlist URL is a free 400 that points to `/youtube/playlist`.
- `lang`: preferred language among the video's original caption tracks (default `en`): a manual track in that language if there is one, else the video's own original track.
- `format`: `text` (default), `timestamped`, `srt` or `vtt`.

## Price

The price follows the length of the video, and the 402 states it for that video before you pay. Published rule: 0.01 USDC up to 30 minutes, plus 0.005 USDC per extra 30 minutes, at most 0.05 USDC. Always check the 402 amount with the price check of `x402-pay-and-call`, and set `--max-usdc` to what the user accepts for this video (a 3-hour video costs more than a 10-minute one).

## Answer

`video` (id, title, channel, duration, publication date, URL), `language` (the one delivered), `requested_language`, `language_note` when they differ, `format`, `transcript` (a string for text, srt and vtt; an array of segments for timestamped), `word_count`. The header `x402-Track-Language` says which language will be delivered when it is not the one asked.

## When the video has no captions

1. `GET /youtube/transcript?url=...` answers a free 404 `NO_CAPTIONS`; its body carries a `generation` block with the `generate_url` and the price rule.
2. `POST /youtube/generate?url=...` (free; the scripts of `x402-pay-and-call` only send GET, so use curl: `curl -sS -X POST -A "<your agent name>" "https://x402.tbs-digital.com/youtube/generate?url=<id>"`) answers 202 with `job_id`, `status`, `eta_s`, `price_usdc` and `status_url`. The price of the job is fixed when it is created: 0.003 USDC per minute of the video, minimum 0.02 and maximum 0.72 USDC, up to 240 minutes, paid on delivery only.
3. Poll `GET /youtube/generate/{job_id}` (free; `curl -sS -A "<your agent name>" "https://x402.tbs-digital.com/youtube/generate/<job_id>"`) until `status` is `done`.
4. `GET /youtube/transcript?job_id=<id>`: 425 `TOO_EARLY` with `Retry-After` while the job is not finished (not charged; the script prints `{"status":425,"billed":false}` and exits 1: that is the signal to wait `Retry-After` seconds and run it again); 402 at the job's price once the text exists; 200 with the text once paid. A failed job is a free 404 (`JOB_NOT_FOUND`, `NO_SPEECH`, `LANGUAGE_UNCERTAIN`, `AUDIO_UNAVAILABLE`, `AUDIO_TOO_LARGE`), never charged.

Show the job price to the user and get their yes before the paid call of step 4.

## Traps

- Error names such as `NO_CAPTIONS` are the `error_code` values of the answer body; branch on the HTTP status first and read `error_code` for the reason.
- Original language only: asking `lang=en` for a French video returns the French original and `language` says so. Compare `language` with `requested_language` before you summarise.
- `job_id` and `url` are alternatives: send one of them.
- A video that has captions refuses generation with 409 `CAPTIONS_AVAILABLE`: buy the captions instead. A video over 240 minutes is refused with a 400.
- 429 and 503 `RATE_LIMITED` carry `Retry-After`: wait that long. Do not loop. These answers are never charged.
- A playlist is not a transcript: `/youtube/playlist` lists the videos with their price and a transcript link each, free; you pay per video.
- `srt` and `vtt` are normalised (cues starting at the same instant are merged); `timestamped` keeps the raw segments.

## Never billed

400, 404 (`NO_CAPTIONS`, `VIDEO_UNAVAILABLE` and the job errors above), 425, and 503 (`RATE_LIMITED`, `FETCHER_UNAVAILABLE`, `PROVIDER_ERROR`).
