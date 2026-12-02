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

# 5) Merchant-offer language twins with different slugs: allowed only with a strict
#    merchant match recorded by the review rescan.
offer = campaign("merchant:barq:dr-shadow", "عرض د. شادو", "https://barq.com/ar/offers/dr-shadow/",
                 competitor_id="barq", content_type="merchant_offer", campaign_category="merchant")
twin = review("detected:barq:dr-shadow-en", "Dr. Shadow offer", "https://barq.com/offers/dr-shadow-offer/",
              offer["id"], competitor_id="barq", duplicate_match_method="merchant_name_value_date")
data = {"items": [copy.deepcopy(offer), twin]}
assert enhance.consolidate_duplicates(data) == 1
assert data["items"][0]["absorbed_records"][0]["reason"] == "merchant_name_value_date"
# Same-language pages of one merchant are separate offers (Mobily offer-13 vs offer-40).
hotel = campaign("merchant:mobily:offer-13", "AL MABAT HOTEL", "https://mobilypay.sa/en/offers/offer-13.html",
                 competitor_id="mobily-pay", content_type="merchant_offer", campaign_category="merchant")
canton = review("detected:mobily:offer-40", "Canton", "https://mobilypay.sa/en/offers/offer-40.html", hotel["id"],
                competitor_id="mobily-pay", duplicate_match_method="merchant_name_value_date")
data = {"items": [copy.deepcopy(hotel), canton]}
assert enhance.consolidate_duplicates(data) == 0, "two pages in the same language were merged"
# ...but never into a campaign, and never on a weaker method.
weak = review("detected:stc:weak", "Some offer", "https://stcbank.com.sa/en/web/guest/w/other", target["id"],
              duplicate_match_method="campaign_semantic_strong")
data = {"items": [copy.deepcopy(target), weak]}
assert enhance.consolidate_duplicates(data) == 0

print("Deduplication safety tests passed")


# Same merchant title on two different official pages (Mobily Pay "Vogacloset"
# offer-49 in September and offer-75 in November) are different offers: never merged.
def _vc(ident, url, end, active):
    return {"id": ident, "competitor_id": "mobily-pay", "content_type": "merchant_offer", "source_type": "website",
            "title": "Vogacloset", "link": url, "official_campaign_page_url": url, "end_date": end, "active": active,
            "campaign_category": "merchant", "verified": True}


_data = {"items": [_vc("detected:mobily-pay:vc49", "https://mobilypay.sa/en/offers/offer-49.html", "2026-09-30T00:00:00+00:00", False),
                   _vc("detected:mobily-pay:vc75", "https://mobilypay.sa/en/offers/offer-75.html", "2026-11-30T00:00:00+00:00", True)]}
assert enhance.consolidate_duplicates(_data) == 0
assert {i["id"] for i in _data["items"]} == {"detected:mobily-pay:vc49", "detected:mobily-pay:vc75"}
assert _data["deduplication"]["downgraded_to_suggestion"] == 1
# Language twins (same slug) still merge.
_twin = {"items": [_vc("detected:mobily-pay:en75", "https://mobilypay.sa/en/offers/offer-75.html", None, True),
                   _vc("detected:mobily-pay:ar75", "https://mobilypay.sa/ar/offers/offer-75.html", None, True)]}
enhance.consolidate_duplicates(_twin)
assert len(_twin["items"]) == 1
print("Same-title different-page merchant offers are kept apart")


# Cross-language strong merchant match between different Mobily offers (EN offer-75
# "Vogacloset" vs AR offer-20 "سويتر") must not merge; barq twins (different slugs) still do.
_en = _vc("detected:mobily-pay:en75b", "https://mobilypay.sa/en/offers/offer-75.html", "2026-11-30T00:00:00+00:00", False)
_en.update(content_type="review", duplicate_candidate_id="detected:mobily-pay:ar20", duplicate_match_method="merchant_name_value_date")
_ar = _vc("detected:mobily-pay:ar20", "https://mobilypay.sa/ar/offers/offer-20.html", None, True)
_ar["title"] = "سويتر"
_mix = {"items": [_en, _ar]}
enhance.consolidate_duplicates(_mix)
assert {i["id"] for i in _mix["items"]} == {"detected:mobily-pay:en75b", "detected:mobily-pay:ar20"}
assert _en.get("suggested_campaign_id") == "detected:mobily-pay:ar20"

_be = {"id": "detected:barq:en", "competitor_id": "barq", "content_type": "review", "source_type": "website", "title": "Kaizo offer",
       "link": "https://barq.com/offers/kaizo/", "duplicate_candidate_id": "detected:barq:ar", "duplicate_match_method": "merchant_offer_exact_evidence"}
_ba = {"id": "detected:barq:ar", "competitor_id": "barq", "content_type": "merchant_offer", "source_type": "website", "title": "عرض كايزو",
       "link": "https://barq.com/ar/offers/%D9%83%D8%A7%D9%8A%D8%B2%D9%88/", "active": True}
_bq = {"items": [_be, _ba]}
enhance.consolidate_duplicates(_bq)
assert [i["id"] for i in _bq["items"]] == ["detected:barq:ar"], [i["id"] for i in _bq["items"]]

# An absorbed record's own trail travels with it to the next keeper.
_t = {"id": "keep", "absorbed_records": []}
enhance._record_absorbed(_t, {"id": "mid", "link": "https://x/offers/2", "absorbed_records": [{"id": "old", "url": "https://x/offers/1"}]}, "test")
assert [e["id"] for e in _t["absorbed_records"]] == ["old", "mid"]
print("Cross-language merges respect slugs; audit trails are kept")
