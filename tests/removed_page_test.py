"""An official offer ends only when its page is gone on repeated checks AND no recent social post exists."""
import os
import sys
from datetime import timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
os.environ["CM_SKIP_NETWORK"] = "1"
import enhance  # noqa: E402

now = enhance.now()
iso = enhance.iso
config = {"settings": {"removed_page_min_checks": 2, "removed_page_min_hours": 20, "removed_page_social_days": 30}}


def offer(ident, **extra):
    row = {"id": ident, "competitor_id": "barq", "source_type": "website", "content_type": "merchant_offer", "active": True,
           "title": ident, "link": f"https://barq.com/ar/offers/{ident}/", "end_date": None,
           "last_seen": iso(now - timedelta(days=2))}
    row.update(extra)
    return row


def gone(count, hours):
    return {"success": False, "not_found_count": count, "not_found_first_at": iso(now - timedelta(hours=hours)),
            "not_found_last_at": iso(now)}


items = [
    offer("gone"),                                   # 404 twice over 30 h, no social -> ended
    offer("once"),                                   # one 404 only -> kept
    offer("quick"),                                  # two 404s within 2 h -> kept (not spread out)
    offer("social"),                                 # 404s but a social post 5 days ago -> kept
    offer("listed", last_seen=iso(now)),             # still on the listing -> kept
    offer("oldsocial"),                              # social post 60 days ago -> ended
    {"id": "post:1", "source_type": "social", "campaign_id": "social", "published_at": iso(now - timedelta(days=5))},
    {"id": "post:2", "source_type": "social", "campaign_id": "oldsocial", "published_at": iso(now - timedelta(days=60))},
]
state = {"detail_cache": {"gone": gone(2, 30), "once": gone(1, 30), "quick": gone(2, 2), "social": gone(3, 48),
                          "listed": gone(2, 30), "oldsocial": gone(2, 30)}}
data = {"items": items}
assert enhance.retire_removed_official_pages(data, state, config) == 2
by = {i["id"]: i for i in items}
for ended in ("gone", "oldsocial"):
    row = by[ended]
    assert row["active"] is False and row["ended_reason"] == "official_page_removed" and row["end_date"] is None, row
    assert row["source_verification"]["status"] == "page_removed"
for kept in ("once", "quick", "social", "listed"):
    assert by[kept]["active"] is True, kept
assert data["removed_page_retirement"]["kept_by_recent_social"] == 1

# Page comes back: the count resets, and the marker is cleared on the next run.
state["detail_cache"]["gone"] = {"success": True, "not_found_count": 0}
by["gone"]["active"] = True  # monitor.py rebuilds it active from the listing/state
enhance.retire_removed_official_pages(data, state, config)
assert by["gone"]["active"] is True and "ended_reason" not in by["gone"]
print("Removed official pages end only after repeated 404s with no recent social posts")

# verify_details records consecutive 404s in the detail cache.
import requests  # noqa: E402

os.environ.pop("CM_SKIP_NETWORK", None)


class NotFound:
    status_code = 404
    headers = {}

    def raise_for_status(self):
        err = requests.HTTPError("404 Client Error: Not Found")
        err.response = self
        raise err


requests.Session.get = lambda self, url, **kw: NotFound()
enhance.robots_policy.check = lambda url, timeout=10.0: (True, "allowed")  # hermetic: no live robots.txt
row = offer("check404", official_discovery=True, verified=True)
row["link"] = row["official_campaign_page_url"] = "https://barq.com/ar/offers/check404/"
st = {"detail_cache": {}}
cfg = {"settings": {"max_detail_checks_per_run": 5, "detail_verification_time_budget_seconds": 60}}
enhance.verify_details({"items": [row]}, st, cfg, {})
entry = st["detail_cache"].get("check404") or {}
assert entry.get("not_found_count") == 1 and entry.get("not_found_first_at"), entry
print("verify_details counts 404 answers")
