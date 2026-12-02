#!/usr/bin/env python3
"""x402_call.py - call one x402 route: read the price first (free), pay only with --pay.

Usage:
  python3 x402_call.py <url> --max-usdc <amount>            price check only, nothing is paid
  EVM_PRIVATE_KEY=0x... python3 x402_call.py <url> --max-usdc <amount> --pay

Order of work (the order is the safety):
  1. validate the URL host (x402.tbs-digital.com, or a loopback address for local tests)
  2. send ONE unpaid GET and read the 402 challenge (free, standard library only)
  3. refuse unless: scheme exact, network eip155:8453, asset USDC on Base, price <= --max-usdc
  4. only with --pay: load the signer from EVM_PRIVATE_KEY and the x402 client library,
     which enforces the same maximum a second time before signing
Exit codes: 0 ok, 1 http error, 2 usage, 3 refused (price, network, asset or host),
            4 payment libraries missing, 5 key missing or malformed.
"""
from __future__ import annotations

import base64
import json
import os
import re
import sys
import urllib.error
import urllib.request
from decimal import Decimal, InvalidOperation
from typing import Any
from urllib.parse import urlparse

BASE_NETWORK = "eip155:8453"
USDC_BASE = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"
ALLOWED_HOSTS = ("x402.tbs-digital.com",)
LOOPBACK_HOSTS = ("127.0.0.1", "localhost", "::1")
USER_AGENT = "x402-agent-skills/0.1 (x402@tbs-digital.com)"


class Refusal(Exception):
    def __init__(self, message: str, code: int = 3) -> None:
        super().__init__(message)
        self.code = code


def parse_usdc(text: str) -> int:
    """'0.01' -> 10000 (USDC has 6 decimals). Plain decimals only."""
    m = re.fullmatch(r"(\d+)(?:\.(\d{1,6}))?", str(text).strip())
    if not m:
        raise Refusal(f'--max-usdc must be a plain decimal with at most 6 decimals, got "{text}"', 2)
    return int(m.group(1)) * 1_000_000 + int((m.group(2) or "").ljust(6, "0"))


def format_usdc(atomic: int) -> str:
    text = format(Decimal(atomic) / Decimal(1_000_000), "f")
    if "." in text:
        text = text.rstrip("0")
        if text.endswith("."):
            text += "0"
    return text


def check_url(raw: str) -> str:
    u = urlparse(raw)
    host = u.hostname or ""
    loopback = host in LOOPBACK_HOSTS and u.scheme == "http"
    ours = host in ALLOWED_HOSTS and u.scheme == "https"
    if not (loopback or ours):
        raise Refusal(
            f"host {u.scheme}://{host} refused: this script pays only {', '.join(ALLOWED_HOSTS)} over https "
            "(or a loopback address for local tests)."
        )
    return raw


def decode_challenge(header_value: str | None, body_text: str) -> dict[str, Any]:
    if header_value:
        try:
            decoded = json.loads(base64.b64decode(header_value))
            if isinstance(decoded, dict):
                return decoded
        except (ValueError, json.JSONDecodeError):
            pass
    try:
        body = json.loads(body_text)
        if isinstance(body, dict) and isinstance(body.get("accepts"), list):
            return body
    except json.JSONDecodeError:
        pass
    raise Refusal("the 402 answer carries no readable x402 challenge")


def check_challenge(challenge: dict[str, Any], max_atomic: int) -> dict[str, Any]:
    """Pick the one option this script is willing to pay; raise Refusal otherwise."""
    accepts = challenge.get("accepts")
    option = next(
        (
            a
            for a in (accepts if isinstance(accepts, list) else [])
            if a.get("scheme") == "exact"
            and a.get("network") == BASE_NETWORK
            and str(a.get("asset", "")).lower() == USDC_BASE.lower()
        ),
        None,
    )
    if option is None:
        raise Refusal(
            "no payment option on USDC / Base mainnet (eip155:8453, scheme exact) in the challenge; nothing was paid."
        )
    if not re.fullmatch(r"\d+", str(option.get("amount"))):
        raise Refusal(f'unreadable amount "{option.get("amount")}"')
    price = int(option["amount"])
    resource = challenge.get("resource")
    summary = {
        "version": challenge.get("x402Version"),
        "price_usdc": format_usdc(price),
        "max_usdc": format_usdc(max_atomic),
        "pay_to": option.get("payTo"),
        "network": option.get("network"),
        "asset": option.get("asset"),
        "resource": resource.get("url") if isinstance(resource, dict) else None,
    }
    if price > max_atomic:
        raise Refusal(
            f"price {summary['price_usdc']} USDC is above your maximum {summary['max_usdc']} USDC; nothing was paid."
        )
    return summary


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args: Any, **kwargs: Any) -> None:  # noqa: D401
        return None


def _get(url: str) -> tuple[int, dict[str, str], str]:
    """One unpaid GET, no redirects. A normal client name is sent: the edge refuses bare library names."""
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    opener = urllib.request.build_opener(_NoRedirect)
    try:
        with opener.open(req, timeout=60) as r:
            return r.status, {k.lower(): v for k, v in r.headers.items()}, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, {k.lower(): v for k, v in e.headers.items()}, e.read().decode("utf-8", "replace")


def _try_json(text: str) -> Any:
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return text


def main(argv: list[str], env: dict[str, str] | None = None) -> int:
    env = os.environ if env is None else env
    pay = False
    url: str | None = None
    max_usdc: str | None = None
    i = 0
    while i < len(argv):
        a = argv[i]
        if a == "--pay":
            pay = True
        elif a == "--max-usdc":
            i += 1
            max_usdc = argv[i] if i < len(argv) else None
        elif a.startswith("--max-usdc="):
            max_usdc = a.split("=", 1)[1]
        elif a.startswith("--"):
            raise Refusal(f"unknown option {a}", 2)
        elif url is None:
            url = a
        else:
            raise Refusal("one URL only", 2)
        i += 1
    if url is None or max_usdc is None:
        raise Refusal("usage: x402_call.py <url> --max-usdc <amount> [--pay]", 2)
    max_atomic = parse_usdc(max_usdc)
    check_url(url)
    key = env.get("EVM_PRIVATE_KEY", "")
    if pay and not re.fullmatch(r"0x[0-9a-fA-F]{64}", key):
        raise Refusal("--pay needs EVM_PRIVATE_KEY in the environment (0x + 64 hex characters).", 5)

    status, headers, body = _get(url)
    if status != 402:
        print(json.dumps({"status": status, "billed": False, "body": _try_json(body)}, indent=2))
        return 0 if 200 <= status < 300 else 1
    summary = check_challenge(decode_challenge(headers.get("payment-required"), body), max_atomic)
    if not pay:
        print(json.dumps({"status": 402, "paid": False, **summary, "note": "price check only, nothing was paid"}, indent=2))
        return 0

    try:
        import requests  # noqa: F401
        from eth_account import Account
        from x402 import x402ClientSync
        from x402.http import decode_payment_response_header
        from x402.http.clients import x402_requests
        from x402.mechanisms.evm.exact import register_exact_evm_client
        from x402.mechanisms.evm.signers import EthAccountSigner
    except ImportError as exc:
        raise Refusal(
            "payment libraries missing. Run: python3 -m venv .x402venv && "
            '.x402venv/bin/pip install "x402[requests,evm]==2.29.0" '
            "then run this script with .x402venv/bin/python",
            4,
        ) from exc

    client = x402ClientSync()
    client.set_spend_controls({"max_amount_per_payment": f"${format_usdc(max_atomic)}"})
    register_exact_evm_client(client, EthAccountSigner(Account.from_key(key)), networks=BASE_NETWORK)
    with x402_requests(client) as session:
        session.headers["User-Agent"] = USER_AGENT
        r = session.get(url, allow_redirects=False, timeout=60)
    receipt_header = r.headers.get("payment-response")
    receipt: Any = decode_payment_response_header(receipt_header) if receipt_header else None
    if hasattr(receipt, "model_dump"):
        receipt = receipt.model_dump(mode="json", exclude_none=True)
    print(
        json.dumps(
            {
                "status": r.status_code,
                "paid": r.ok,
                "price_usdc": summary["price_usdc"],
                "receipt": receipt,
                "body": _try_json(r.text),
            },
            indent=2,
            default=str,
        )
    )
    return 0 if r.ok else 1


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except Refusal as err:
        print(err, file=sys.stderr)
        sys.exit(err.code)
    except (InvalidOperation, OSError) as err:
        print(f"error: {err}", file=sys.stderr)
        sys.exit(1)
