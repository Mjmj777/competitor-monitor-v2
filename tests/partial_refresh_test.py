"""A single-competitor refresh must leave every other competitor's published records untouched."""
import json
import os
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
os.environ["CM_SKIP_NETWORK"] = "1"
import monitor  # noqa: E402

config = json.loads((ROOT / "config.json").read_text(encoding="utf-8"))
tmp = Path(tempfile.mkdtemp())
monitor.DATA_PATH = tmp / "data.json"
monitor.STATE_PATH = tmp / "state.json"

enriched = {"id": "detected:barq:mimosa", "competitor_id": "barq", "source_type": "website", "source_key": "website:barq:offers",
            "content_type": "merchant_offer", "title": "عرض مطعم ميموزا جدة", "link": "https://barq.com/ar/offers/mimosa/",
            "active": True, "start_date": "2026-02-01T00:00:00+00:00", "end_date": "2027-01-04T00:00:00+00:00",
            "campaign_category": "merchant", "source_verification": {"status": "verified_website"}}
raw = {k: v for k, v in enriched.items() if k not in {"start_date", "end_date", "campaign_category", "source_verification"}}
monitor.DATA_PATH.write_text(json.dumps({"items": [enriched], "source_status": []}), encoding="utf-8")
monitor.STATE_PATH.write_text(json.dumps({"schema_version": 4, "items": {raw["id"]: raw}}), encoding="utf-8")


def quiet(*args, **kwargs):
    competitor = args[1]
    return [], {"source_key": f"x:{competitor['id']}", "competitor_id": competitor["id"], "source_type": "website",
                "success": True, "item_count": 0, "checked_at": "now"}


monitor.website_items = quiet
monitor.social_items = quiet
monitor.sitemap_discovery = lambda *a, **k: ([], {"source_key": "sitemap", "success": True, "item_count": 0})
data = monitor.run(config, "tiqmo", "test-partial")
kept = next(i for i in data["items"] if i["id"] == "detected:barq:mimosa")
assert kept["end_date"] == "2027-01-04T00:00:00+00:00" and kept["campaign_category"] == "merchant", kept
assert kept["source_verification"]["status"] == "verified_website"
assert sum(1 for i in data["items"] if i["id"] == "detected:barq:mimosa") == 1
print("Single-competitor refresh preserves other competitors' records")
