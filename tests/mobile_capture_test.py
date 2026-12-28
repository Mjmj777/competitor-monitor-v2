"""Public user-directed capture: durable pending review, no automatic counting."""
import copy
import json
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import apply_review
import enhance
import mobile_capture

payload = {
    "action": "capture_mobile", "item_ids": ["new:mobile"], "capture_public": True,
    "competitor_id": "stc-bank", "title": "Public sample", "summary": "A public remittance offer.",
    "campaign_category": "remittance", "official_source_url": "https://www.stcbank.com.sa/en/offers/sample?tracking=secret#detail",
}
with tempfile.TemporaryDirectory() as folder:
    temp = Path(folder)
    apply_review.DATA_PATH = temp / "data.json"
    apply_review.OVERRIDES_PATH = temp / "manual_overrides.json"
    existing = {"id": "campaign:stc:test", "competitor_id": "stc-bank", "source_type":"inventory",
                "content_type":"campaign", "title":"Existing campaign", "active":True, "review_required":False}
    data={"competitors":[{"id":"stc-bank"}],"items":[existing]}
    apply_review.DATA_PATH.write_text(json.dumps(data))
    apply_review.apply(payload,"admin","capture-request-one")
    apply_review.apply(payload,"admin","capture-request-two")
    overrides = json.loads(apply_review.OVERRIDES_PATH.read_text())
    assert len(overrides["new_items"]) == 1
    row = overrides["new_items"][0]
    assert row["official_campaign_page_url"] == "https://www.stcbank.com.sa/en/offers/sample"
    assert row["content_type"]=="review" and not row["review_approved"]
    assert len(overrides["review_history"])==1
    for bad in [
        {**payload,"capture_public":False}, {**payload,"summary":""},
        {**payload,"competitor_id":"barq"},
        {**payload,"official_source_url":"https://stcbank.com.sa.example.com/"},
        {**payload,"official_source_url":"http://stcbank.com.sa/"},
        {**payload,"official_source_url":"https://user@stcbank.com.sa/"},
    ]:
        try: apply_review.apply(bad,"admin","capture-invalid")
        except ValueError: pass
        else: raise AssertionError(f"Invalid submission accepted: {bad}")

    result=copy.deepcopy(data)
    enhance.add_manual_new_items(result,overrides)
    assert len(result["items"])==1, "Pending evidence must not enter automated verification"
    mobile_capture.restore_captures(result,overrides,enhance.PERSISTENT_ITEM_OVERRIDE_FIELDS)
    mobile_capture.restore_captures(result,overrides,enhance.PERSISTENT_ITEM_OVERRIDE_FIELDS)
    assert len(result["items"])==2, "Repeated restore must be idempotent"
    capture=result["items"][-1]
    assert capture["id"]==row["id"] and capture["review_required"] is True
    assert capture["verified"] is False and capture["content_type"]=="review"
    enhance.recompute_stats(result)
    assert result["stats"]["active_campaigns"]==1 and result["stats"]["review_required"]==1
    apply_review.DATA_PATH.write_text(json.dumps(result))
    apply_review.apply({"action":"link_existing","item_ids":[row["id"]],"target_campaign_id":existing["id"]},"admin","link-request-id")
    overrides=json.loads(apply_review.OVERRIDES_PATH.read_text())
    mobile_capture.restore_captures(result,overrides,enhance.PERSISTENT_ITEM_OVERRIDE_FIELDS)
    capture=result["items"][-1]
    assert capture["campaign_id"]==existing["id"]
    assert capture["content_type"]=="awareness" and not capture["review_required"]
    assert len(result["items"])==2

print("Mobile capture persistence and review-only tests passed")
