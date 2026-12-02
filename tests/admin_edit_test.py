"""Admin Edit/Delete are stored server-side (manual_overrides.json) and survive refreshes."""
import json
import os
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
os.environ["CM_SKIP_NETWORK"] = "1"
import apply_review  # noqa: E402
import enhance  # noqa: E402

tmp = Path(tempfile.mkdtemp())
apply_review.DATA_PATH = tmp / "data.json"
apply_review.OVERRIDES_PATH = tmp / "overrides.json"
items = [
    {"id": "campaign:barq:2", "competitor_id": "barq", "content_type": "campaign", "source_type": "inventory",
     "title": "Prediction Game", "active": True, "end_date": None, "terms_note": "The official post does not state a campaign end date."},
    {"id": "campaign:barq:9", "competitor_id": "barq", "content_type": "campaign", "source_type": "inventory", "title": "Other", "active": True},
    {"id": "campaign:tiqmo:1", "competitor_id": "tiqmo", "content_type": "campaign", "source_type": "inventory", "title": "SADAD", "active": True},
    {"id": "post:barq:x:1", "competitor_id": "barq", "content_type": "social_post", "source_type": "social", "title": "post"},
]
apply_review.DATA_PATH.write_text(json.dumps({"items": items}), encoding="utf-8")
apply_review.OVERRIDES_PATH.write_text(json.dumps({"schema_version": 3, "items": {}}), encoding="utf-8")

# Edit: dates and text are stored, lifecycle is not; the stale "no end date" note is cleared.
apply_review.apply({"action": "edit_item", "item_ids": ["campaign:barq:2"], "title": "Prediction Game 2026",
                    "end_date": "2026-07-19", "start_date": "", "campaign_category": "engagement",
                    "social_links": {"facebook": "https://www.facebook.com/usebarq/posts/1", "bogus": "https://x"},
                    "link_campaign_id": ""}, "admin", "req-edit-1")
o = json.loads(apply_review.OVERRIDES_PATH.read_text(encoding="utf-8"))["items"]["campaign:barq:2"]
assert o["end_date"] == "2026-07-19T00:00:00+00:00" and o["start_date"] is None and o["title"] == "Prediction Game 2026"
assert o["review_decision"] == "edit_item" and o["review_approved"] and o["reviewed_by"] == "admin" and o["review_request_id"] == "req-edit-1"
assert "current_status" not in o and "active" not in o and o["terms_note"] == ""
assert o["social_links"] == {"facebook": "https://www.facebook.com/usebarq/posts/1"} and o["categories"] == ["engagement"]

# Invalid edits are rejected.
for bad in ({"end_date": "31/12/2026"}, {"campaign_category": "nope"}, {"record_type": "nope"}, {"title": "  "},
            {"official_source_url": "javascript:alert(1)"}, {"link_campaign_id": "campaign:tiqmo:1"}):
    try:
        apply_review.apply({"action": "edit_item", "item_ids": ["campaign:barq:9"], **bad}, "admin", "req-bad")
    except ValueError:
        pass
    else:
        raise AssertionError(f"accepted {bad}")
try:
    apply_review.apply({"action": "edit_item", "item_ids": ["campaign:barq:9", "campaign:barq:2"]}, "admin", "r")
except ValueError:
    pass
else:
    raise AssertionError("multi-item edit accepted")

# Link to another record of the same competitor.
apply_review.apply({"action": "edit_item", "item_ids": ["campaign:barq:9"], "link_campaign_id": "campaign:barq:2"}, "admin", "req-link")
assert json.loads(apply_review.OVERRIDES_PATH.read_text(encoding="utf-8"))["items"]["campaign:barq:9"]["campaign_id"] == "campaign:barq:2"

# Delete: tombstone stored and the record leaves the published data.
apply_review.apply({"action": "delete_item", "item_ids": ["campaign:tiqmo:1"]}, "admin", "req-del")
saved = json.loads(apply_review.OVERRIDES_PATH.read_text(encoding="utf-8"))
assert saved["items"]["campaign:tiqmo:1"]["deleted"] is True and saved["items"]["campaign:tiqmo:1"]["deleted_title"] == "SADAD"
assert "campaign:tiqmo:1" not in {i["id"] for i in json.loads(apply_review.DATA_PATH.read_text(encoding="utf-8"))["items"]}
try:
    apply_review.apply({"action": "delete_item", "item_ids": ["post:barq:x:1"]}, "admin", "r")
except ValueError:
    pass
else:
    raise AssertionError("deleting a social post accepted")
assert [h["action"] for h in saved["review_history"]][-1] == "delete_item"

# A later refresh re-applies the edit and classifiers do not undo it.
row = {"id": "campaign:barq:2", "competitor_id": "barq", "content_type": "campaign", "title": "old", "end_date": None,
       "source_type": "website", "official_discovery": True}
data = {"items": [row]}
enhance.apply_persistent_item_overrides(data, saved)
assert row["title"] == "Prediction Game 2026" and row["end_date"].startswith("2026-07-19") and row["content_type"] == "campaign"
assert enhance.admin_final(row)
# Add campaign is stored server-side in new_items.
apply_review.DATA_PATH.write_text(json.dumps({"items": items, "competitors": [{"id": "barq"}, {"id": "tiqmo"}]}), encoding="utf-8")
apply_review.apply({"action": "add_item", "item_ids": ["new:item"], "competitor_id": "barq", "campaign_category": "engagement",
                    "title": "New barq campaign", "official_source_url": "https://barq.com/ar/offers/new/"}, "admin", "req-add-123456789")
new = json.loads(apply_review.OVERRIDES_PATH.read_text(encoding="utf-8"))["new_items"][-1]
assert new["competitor_id"] == "barq" and new["official_campaign_page_url"] == "https://barq.com/ar/offers/new/" and new["reviewed_by"] == "admin"
for bad in ({"competitor_id": "nope"}, {"official_source_url": ""}, {"campaign_category": "x"}):
    try:
        apply_review.apply({"action": "add_item", "item_ids": ["new:item"], "competitor_id": "barq", "official_source_url": "https://barq.com/x", **bad}, "admin", "r")
    except ValueError:
        pass
    else:
        raise AssertionError(f"add accepted {bad}")
print("Admin edit/delete persistence tests passed")
