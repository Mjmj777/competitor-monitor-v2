"""tiqmo campaigns come from the official CMS JSON; ids match the old modal records; modal is the fallback."""
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
os.environ["CM_SKIP_NETWORK"] = "1"
import monitor  # noqa: E402

config = json.loads((ROOT / "config.json").read_text(encoding="utf-8"))
competitor = next(c for c in config["competitors"] if c["id"] == "tiqmo")
source = competitor["website_sources"][0]
fixture = json.loads((ROOT / "tests/fixtures/tiqmo_cms_page6.json").read_text(encoding="utf-8"))

assert source["discovery_mode"] == "cms_api" and source["cms_api_url"].startswith("https://tiqmo.com/localapi/")

# Ordinal suffixes (including the live typo "30st") no longer hide dates.
assert monitor.listing_date_hints("The campaign is valid from June 1st, 2026 until June 30st, 2026, KSA time.")[:2] == (
    "2026-06-01T00:00:00+00:00", "2026-06-30T00:00:00+00:00")

calls = {"modal": 0}
monitor.tiqmo_cms_payloads = lambda src, timeout: ({"en": fixture["en"], "ar": fixture["ar"]}, "http")
rows, status = monitor.website_items(None, competitor, source, config, "2026-12-02T06:00:00+00:00")
assert status["success"] and status["fetch_mode"] == "cms_api" and status["item_count"] == 4, status
by_title = {r["title"]: r for r in rows}
assert set(by_title) == {"Every riyal you spend is a chance to win 250,000 SAR", "Your Monthly Streak", "Play and Earn",
                         "Zero International Card Transaction Fees"}, set(by_title)

# Same record ids as the modal capture produced, so history and Admin decisions carry over.
assert by_title["Your Monthly Streak"]["id"] == "detected:tiqmo:d176b1db63a815ac9a33"
assert by_title["Play and Earn"]["id"] == "detected:tiqmo:89908f62d5f010cd07ea"
assert by_title["Every riyal you spend is a chance to win 250,000 SAR"]["id"] == "detected:tiqmo:62f452efb0655e36f2bb"

zero = by_title["Zero International Card Transaction Fees"]
assert zero["start_date"].startswith("2026-05-01") and zero["end_date"].startswith("2026-12-31")
assert zero["content_type"] == "campaign" and zero["source_verification"]["status"] == "verified_website"
assert zero["media"]["url"] == "https://tiqmo.com/assets/campaigns/banner_0feesEn.png"
assert "مشترياتك الدولية بدون أي رسوم عمليات" in zero["snippet"], "Arabic twin text is kept as evidence"
assert by_title["Your Monthly Streak"]["end_date"].startswith("2026-06-30")
assert by_title["Play and Earn"]["end_date"] is None, "no date is invented when the terms have none"
assert "<li>" not in zero["snippet"]

# Arabic-only answer -> never used as primary (ids come from English titles); modal fallback.
monitor.tiqmo_cms_payloads = lambda src, timeout: ({"ar": fixture["ar"]}, "http")
_orig_modal = monitor.tiqmo_modal_items
monitor.tiqmo_modal_items = lambda comp, src, cfg, checked: ([], {"success": False, "item_count": 0, "fetch_mode": "browser_modal"})
rows, status = monitor.website_items(None, competitor, source, config, "2026-12-02T06:00:00+00:00")
assert not rows and status["fetch_mode"] == "browser_modal" and "English" in status["cms_api_error"], status
monitor.tiqmo_modal_items = _orig_modal

# CMS unavailable -> modal capture is used, and the reason is recorded.
monitor.tiqmo_cms_payloads = lambda src, timeout: ({}, "browser")


def fake_modal(comp, src, cfg, checked):
    calls["modal"] += 1
    return [], {"success": False, "item_count": 0, "fetch_mode": "browser_modal"}


monitor.tiqmo_modal_items = fake_modal
rows, status = monitor.website_items(None, competitor, source, config, "2026-12-02T06:00:00+00:00")
assert calls["modal"] == 1 and status["fetch_mode"] == "browser_modal" and status["cms_api_error"]

# CMS answers with no blocks -> a failure (zero items is never silent success).
empty = json.loads(json.dumps(fixture["en"]))
empty["layout"][0]["campaignBlock"] = []
monitor.tiqmo_cms_payloads = lambda src, timeout: ({"en": empty}, "http")
rows, status = monitor.website_items(None, competitor, source, config, "2026-12-02T06:00:00+00:00")
assert not rows and not status["success"] and "no campaign or offer blocks" in status["error"]

print("tiqmo CMS capture tests passed")
