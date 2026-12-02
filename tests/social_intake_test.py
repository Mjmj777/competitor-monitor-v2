"""Promotional social posts must reach Needs Review, grouped per promotion.

Regression (2026-12): 20+ STC Bank posts about zero transfer fees to Egypt stayed plain
social posts because new posts only entered review when they looked like winner posts,
and every row carried manual_override=True, so "skip manual rows" skipped everything.
"""
from __future__ import annotations

import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import enhance  # noqa: E402
import monitor  # noqa: E402

CONFIG = json.loads((ROOT / "config.json").read_text(encoding="utf-8"))
recent = (datetime.now(timezone.utc) - timedelta(days=3)).isoformat()
old = (datetime.now(timezone.utc) - timedelta(days=200)).isoformat()


def post(pid, title, platform, published=recent, **extra):
    row = {
        "id": pid, "competitor_id": "stc-bank", "source_type": "social", "content_type": "social_post",
        "platform": platform, "title": title, "snippet": title, "published_at": published,
        "first_seen": published, "active": True, "corridors": ["Egypt"],
    }
    row.update(extra)
    return row


egypt = "حوالتك لمصر بدون رسوم تحويل مع STC Bank! 0 ريال رسوم على التحويل إلى مصر"
rows = [
    post("social:stc:x:1", egypt, "x"),
    post("social:stc:ig:1", egypt, "instagram"),
    post("social:stc:fb:1", egypt, "facebook"),
    post("social:stc:old", egypt, "x", published=old),
    post("social:stc:reviewed", egypt, "tiktok", review_decision="mark_not_campaign"),
    post("social:stc:plain", "صباح الخير من فريق STC Bank", "x", corridors=[]),
]
data = {"items": rows}
summary = enhance.rescan_needs_review(data, CONFIG)
by_id = {row["id"]: row for row in data["items"]}

flagged = [row for row in data["items"] if "new_social_campaign_needs_review" in (row.get("review_reasons") or [])]
assert len(flagged) == 1, [row["id"] for row in flagged]
lead = flagged[0]
assert lead["content_type"] == "review" and lead["review_required"] is True
assert len(lead.get("related_post_ids") or []) == 2, lead.get("related_post_ids")
assert summary["promotional_intake"] == 1
assert by_id["social:stc:old"].get("review_required") is not True, "posts outside the scan window stay as they are"
assert by_id["social:stc:reviewed"].get("review_required") is not True, "Admin decisions are respected"
assert by_id["social:stc:plain"].get("review_required") is not True, "ordinary posts do not enter review"

# apply_override marks only rows that really have an Admin override.
assert "manual_override" not in monitor.apply_override({"id": "a", "title": "x"}, {})
assert monitor.apply_override({"id": "a", "title": "x"}, {"title": "y"})["manual_override"] is True

print("Social promotional intake tests passed")
