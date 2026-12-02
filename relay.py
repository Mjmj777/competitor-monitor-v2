"""Route requests for selected official sites through the dashboard Worker's relay.

barq.com rejects GitHub-hosted runners at its edge but answers Cloudflare Workers
normally (verified with a temporary probe Worker on 2026-12-02). When CM_RELAY_URL
and CM_RELAY_TOKEN are set, every requests.Session that calls `install()` sends
GETs for RELAY_HOSTS to `<CM_RELAY_URL>/__relay?url=<original URL>` instead. The
response is handed back with the original/final official URL, so parsers, robots
checks and evidence links are unchanged. Without the variables nothing changes.
"""
from __future__ import annotations

import os
from urllib.parse import quote, urlsplit

import requests
from requests.adapters import HTTPAdapter

# tiqmo.com intermittently blocks GitHub-hosted runners as well (2026-12-02).
RELAY_HOSTS = ("barq.com", "www.barq.com", "tiqmo.com")
TOKEN_HEADER = "X-Relay-Token"


def relay_base() -> str:
    if os.environ.get("CM_SKIP_NETWORK") == "1":
        return ""
    base = os.environ.get("CM_RELAY_URL", "").strip().rstrip("/")
    token = os.environ.get("CM_RELAY_TOKEN", "").strip()
    if not base.startswith("https://") or len(token) < 32:
        return ""
    return base


def enabled() -> bool:
    return bool(relay_base())


def handles(url: str) -> bool:
    try:
        host = (urlsplit(url).hostname or "").casefold()
    except ValueError:
        return False
    return host in RELAY_HOSTS


class RelayAdapter(HTTPAdapter):
    """HTTPAdapter that rewrites the request to the relay and restores the URL."""

    def send(self, request, **kwargs):  # type: ignore[override]
        base = relay_base()
        original = request.url
        if not base or request.method != "GET" or not handles(original):
            return super().send(request, **kwargs)
        request.url = f"{base}/__relay?url={quote(original, safe='')}"
        request.headers[TOKEN_HEADER] = os.environ.get("CM_RELAY_TOKEN", "").strip()
        request.headers.pop("Cookie", None)
        try:
            response = super().send(request, **kwargs)
        finally:
            request.url = original
            request.headers.pop(TOKEN_HEADER, None)
        final = response.headers.get("X-Relay-Final-Url", "")
        if not handles(final):
            # Not an answer from the relay route (e.g. an older Worker serving its
            # login page): never let it count as the official page.
            response.status_code = 502
            response.reason = "Relay unavailable"
            response._content = b""
            response.headers["Content-Type"] = "text/plain"
            final = original
        response.url = final
        response.request = request
        return response


def install(session: requests.Session, max_retries=0) -> requests.Session:
    """Mount the relay adapter for RELAY_HOSTS (longest prefix wins in requests)."""
    if not enabled():
        return session
    adapter = RelayAdapter(max_retries=max_retries)
    for host in RELAY_HOSTS:
        session.mount(f"https://{host}/", adapter)
    return session


def status() -> dict[str, object]:
    return {"enabled": enabled(), "hosts": list(RELAY_HOSTS) if enabled() else []}
