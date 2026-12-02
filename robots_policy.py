"""Shared robots.txt policy for every automated request to a competitor website.

A site that disallows automated access in robots.txt is not crawled on a schedule
(alinma Pay publishes `User-agent: * / Disallow: /`). A host that answers robots.txt with
401/403 is blocking automated clients at the network edge; requests to it are skipped
too instead of being retried every run. Records already collected are kept as
last-known-good: skipping a source is never evidence that an offer ended.
"""
from __future__ import annotations

import os
import threading
import urllib.robotparser
from urllib.parse import urlsplit

import requests

import relay

ROBOTS_AGENT = "*"
_USER_AGENT = "Mozilla/5.0 (compatible; CompetitorMonitor/5.15; +https://competitor-monitors.com)"
_CACHE: dict[str, tuple[urllib.robotparser.RobotFileParser, str]] = {}
_LOCK = threading.Lock()

# Reason codes shown in source health.
ALLOWED = "allowed"
DISALLOWED = "robots_disallow"
HOST_BLOCKED = "host_blocked"


def _host(url: str) -> str:
    parts = urlsplit(url)
    return f"{parts.scheme}://{parts.netloc}".casefold()


def _get(url: str, **kwargs):
    """GET robots.txt, through the official-site relay for hosts that block runners."""
    if relay.enabled() and relay.handles(url):
        with relay.install(requests.Session()) as http:
            return http.get(url, **kwargs)
    return requests.get(url, **kwargs)


def _load(host: str, timeout: float) -> tuple[urllib.robotparser.RobotFileParser, str]:
    parser = urllib.robotparser.RobotFileParser()
    if os.environ.get("CM_SKIP_NETWORK") == "1":
        parser.allow_all = True
        return parser, "not_checked_offline"
    try:
        response = _get(f"{host}/robots.txt", timeout=timeout, headers={"User-Agent": _USER_AGENT}, allow_redirects=True)
    except Exception:
        # Unknown is not "disallowed": a transient error must not stop collection.
        parser.allow_all = True
        return parser, "robots_unreachable"
    if response.status_code in {401, 403}:
        parser.disallow_all = True
        return parser, f"http_{response.status_code}"
    if response.status_code >= 400:
        parser.allow_all = True
        return parser, f"http_{response.status_code}"
    text = response.text or ""
    if "<html" in text[:800].casefold():
        # Bot-protection shells (e.g. F5 TSPD) return HTML instead of robots rules.
        parser.allow_all = True
        return parser, "robots_not_text"
    parser.parse(text.splitlines())
    return parser, "ok"


def check(url: str, timeout: float = 10.0) -> tuple[bool, str]:
    """Return (allowed, reason) for an automated GET of `url`."""
    if not url or not url.startswith(("http://", "https://")):
        return True, ALLOWED
    host = _host(url)
    with _LOCK:
        cached = _CACHE.get(host)
    if cached is None:
        cached = _load(host, timeout)
        with _LOCK:
            _CACHE.setdefault(host, cached)
            cached = _CACHE[host]
    parser, fetch_status = cached
    if parser.disallow_all and fetch_status.startswith("http_"):
        return False, HOST_BLOCKED
    if not parser.can_fetch(ROBOTS_AGENT, url):
        return False, DISALLOWED
    return True, ALLOWED


def describe(reason: str) -> str:
    if reason == DISALLOWED:
        return "Paused: the site's robots.txt disallows automated access. Last-known-good records are kept."
    if reason == HOST_BLOCKED:
        return "Paused: the site blocks automated clients (robots.txt answered 401/403). Last-known-good records are kept."
    return ""


def reset_cache() -> None:
    with _LOCK:
        _CACHE.clear()
