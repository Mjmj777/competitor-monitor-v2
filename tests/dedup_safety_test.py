"""Regression guard: deduplication must never delete a distinct official offer.

Background (2026-12): similarity matches and AI "link" decisions set
duplicate_candidate_id, and consolidate_duplicates physically removed those rows
without checking the official URL. 18 STC Bank offers and a new Alinma Pay India
campaign were deleted this way.
"""
from __future__ import annotations

import copy
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import enhance  # noqa: E402


def campaign(cid, title, url, **extra):
    row = {
        "id": cid, "competitor_id": "stc-bank", "content_type": "campaign", "title": title,
        "official_campaign_page_url": url, "primary_official_source_url": url, "link": url,
        "source_type": "website", "active": True, "campaign_category": "card",
        "start_date": "2026-11-01T00:00:00+00:00", "end_date": "2026-12-31T00:00:00+00:00",
    }
    row.update(extra)
    return row


def review(cid, title, url, target_id, **extra):
    row = campaign(cid, title, url, content_type="review", review_required=True,
                   duplicate_candidate_id=target_id, **extra)
    return row


target = campaign("campaign:stc:credit-card", "STC Bank Credit Card Launch",
                  "https://stcbank.com.sa/en/web/guest/w/credit-card")

# 1) Different official URL: must survive and become an Admin suggestion.
data = {"items": [copy.deepcopy(target), review("detected:stc:farfetch", "Up to SAR 500 off FARFETCH",
                                                 "https://stcbank.com.sa/en/web/guest/w/farfetch-winter",
                                                 target["id"])]}
removed = enhance.consolidate_duplicates(data)
ids = {i["id"] for i in data["items"]}
assert removed == 0, "a distinct official page was removed"
assert "detected:stc:farfetch" in ids
row = next(i for i in data["items"] if i["id"] == "detected:stc:farfetch")
assert row.get("suggested_campaign_id") == target["id"]
assert "duplicate_candidate_id" not in row
assert data["deduplication"]["downgraded_to_suggestion"] == 1

# 2) Same official URL (EN/AR twin): consolidated, with an audit trail.
data = {"items": [copy.deepcopy(target), review("detected:stc:credit-card-ar", "إطلاق بطاقة الائتمان",
                                                 "https://stcbank.com.sa/web/guest/w/credit-card",
                                                 target["id"])]}
removed = enhance.consolidate_duplicates(data)
assert removed == 1, "same-URL twin should be consolidated"
kept = data["items"][0]
assert kept["id"] == target["id"]
assert kept["absorbed_records"][0]["id"] == "detected:stc:credit-card-ar"
assert kept["absorbed_records"][0]["reason"] == "same_official_url"

# 3) Admin-approved rows are never removed through a duplicate link.
data = {"items": [copy.deepcopy(target), review("detected:stc:approved", "Approved offer",
                                                 "https://stcbank.com.sa/en/web/guest/w/credit-card",
                                                 target["id"], review_approved=True)]}
removed = enhance.consolidate_duplicates(data)
assert removed == 0, "an Admin-approved row was removed"

# 4) Cross-competitor links are ignored.
other = review("detected:alinma:x", "Other company", "https://www.alinmapay.com.sa/Offers/x", target["id"],
               competitor_id="alinma-pay")
data = {"items": [copy.deepcopy(target), other]}
assert enhance.consolidate_duplicates(data) == 0

print("Deduplication safety tests passed")
