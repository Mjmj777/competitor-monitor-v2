"""Sitemap discovery and robots.txt policy (offline; HTTP is mocked)."""
from __future__ import annotations

import json
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
os.environ.pop("CM_SKIP_NETWORK", None)
import monitor  # noqa: E402
import robots_policy  # noqa: E402

CONFIG = json.loads((ROOT / "config.json").read_text(encoding="utf-8"))
now = datetime.now(timezone.utc)
checked = now.isoformat()
recent = (now - timedelta(days=2)).isoformat()
stale = (now - timedelta(days=400)).isoformat()


class FakeResponse:
    def __init__(self, status: int, text: str):
        self.status_code = status
        self.text = text


ROBOTS = {
    "https://www.alinmapay.com.sa": FakeResponse(200, "User-agent: *\nDisallow: /\n"),
    "https://www.barq.com": FakeResponse(403, "<html>Attention Required! | Cloudflare</html>"),
    "https://mobilypay.sa": FakeResponse(200, "User-agent: *\nAllow: /\n"),
    "https://urpay.com.sa": FakeResponse(200, "User-agent: *\nDisallow: /neo-api/\nDisallow: /cards/\n"),
    "https://tiqmo.com": FakeResponse(200, "<!doctype html><html><head><script>TSPD</script></head></html>"),
}


def fake_get(url, timeout=None, headers=None, allow_redirects=True):
    host = url.rsplit("/robots.txt", 1)[0]
    if host in ROBOTS:
        return ROBOTS[host]
    raise ConnectionError("offline")


robots_policy.requests.get = fake_get
robots_policy.reset_cache()

assert robots_policy.check("https://www.alinmapay.com.sa/Offers") == (False, robots_policy.DISALLOWED)
assert robots_policy.check("https://www.barq.com/ar/offers") == (False, robots_policy.HOST_BLOCKED)
assert robots_policy.check("https://mobilypay.sa/en/offers.html") == (True, robots_policy.ALLOWED)
assert robots_policy.check("https://urpay.com.sa/en/all-offers") == (True, robots_policy.ALLOWED)
assert robots_policy.check("https://urpay.com.sa/neo-api/x") == (False, robots_policy.DISALLOWED)
assert robots_policy.check("https://tiqmo.com/en/offers") == (True, robots_policy.ALLOWED), "HTML shells are not robots rules"
assert robots_policy.check("https://unreachable.example/x") == (True, robots_policy.ALLOWED), "unknown is not disallowed"

# A disallowed listing is skipped without a request and reported as paused.
alinma = next(c for c in CONFIG["competitors"] if c["id"] == "alinma-pay")


class NoNetwork:
    def get(self, *args, **kwargs):
        raise AssertionError("a robots-disallowed site must not be requested")


rows, status = monitor.website_items(NoNetwork(), alinma, alinma["website_sources"][0], CONFIG, checked)
assert rows == [] and status["success"] is False and status["paused_reason"] == robots_policy.DISALLOWED
assert "robots.txt" in status["error"]

# Sitemap selection: only new, recently modified, included, non-expired pages.
mobily = next(c for c in CONFIG["competitors"] if c["id"] == "mobily-pay")
source = mobily["website_sources"][0]
entries = [
    ["https://mobilypay.sa/en/dec-flash-offer.html", recent],
    ["https://mobilypay.sa/ar/dec-flash-offer.html", recent],
    ["https://mobilypay.sa/en/nov-flash-offer2.html", stale],
    ["https://mobilypay.sa/en/offers/offer-77.html", recent],
    ["https://mobilypay.sa/en/expiredoffers/expired-offer-66.html", recent],
    ["https://mobilypay.sa/en/about.html", recent],
    ["https://mobilypay.sa/en/philippines-offer-details.html", None],
]
known = {"offer-77"}
rows = monitor.sitemap_candidates(mobily, source, CONFIG, entries, known, checked)
links = [row["link"] for row in rows]
assert links == ["https://mobilypay.sa/en/dec-flash-offer.html"], links
row = rows[0]
assert row["title"] == monitor.SITEMAP_PLACEHOLDER_TITLE
assert row["start_date"] is None and row["end_date"] is None, "dates are never invented"
assert row["review_reasons"] == ["new_official_item_from_sitemap"] and row["content_type"] == "review"
assert row["id"] == f"detected:mobily-pay:{monitor.digest(row['link'])}"
assert not monitor.invalid_discovered_website_item(row)

# STC sitemap URLs (/en/w/x) are matched to listing URLs (/en/web/guest/w/x) by slug.
assert monitor.offer_slug("https://stcbank.com.sa/en/w/moalimy-offer") == monitor.offer_slug("https://www.stcbank.com.sa/en/web/guest/w/moalimy-offer")
assert monitor.offer_slug("https://mobilypay.sa/en/offers/offer-77.html") == "offer-77"

# Zero offers from a reachable listing is a failure with a diagnostic, not "OK".
class ChallengePage:
    def get(self, url, timeout=None):
        class R:
            status_code = 200
            headers = {"content-type": "text/html; charset=utf-8"}
            encoding = "utf-8"
            apparent_encoding = "utf-8"
            content = b"<html><head><title>Attention Required! | Cloudflare</title></head><body>blocked</body></html>"
            text = content.decode()
            def raise_for_status(self):
                return None
        return R()


zero_source = dict(source, browser_fallback=False)
rows, status = monitor.website_items(ChallengePage(), mobily, zero_source, CONFIG, checked)
assert rows == [] and status["success"] is False and status["zero_items"] is True, status
assert status["diagnostic_page_title"] == "Attention Required! | Cloudflare", status

# Sitemap discoveries never raise KPIs without an Admin decision.
import enhance  # noqa: E402
held_data = {"items": [
    dict(rows[0] if False else {}, id="s1", discovery_section="sitemap", content_type="campaign", competitor_id="mobily-pay"),
    dict(id="s2", discovery_section="sitemap", content_type="campaign", competitor_id="mobily-pay", review_approved=True),
    dict(id="s3", discovery_section="current", content_type="campaign", competitor_id="mobily-pay"),
]}
assert enhance.hold_sitemap_discoveries(held_data) == 1
by = {r["id"]: r for r in held_data["items"]}
assert by["s1"]["content_type"] == "review" and by["s1"]["suggested_record_type"] == "campaign" and by["s1"]["review_required"]
assert by["s2"]["content_type"] == "campaign" and by["s3"]["content_type"] == "campaign"

print("Sitemap discovery and robots policy tests passed")
