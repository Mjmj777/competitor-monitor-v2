"""Social-only campaigns: grouped into one record, matched to the website first, merchant
discounts/financing/teasers excluded, winners attached, activity-based status, no invented end date."""
import os
import sys
from datetime import timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
os.environ["CM_SKIP_NETWORK"] = "1"
import enhance  # noqa: E402

now = enhance.now()
iso = enhance.iso
config = {"settings": {}, "competitors": []}


def post(pid, comp, platform, days_ago, title, **extra):
    row = {"id": f"post:{comp}:{platform}:{pid}", "competitor_id": comp, "source_type": "social", "content_type": "social_post",
           "platform": platform, "published_at": iso(now - timedelta(days=days_ago)), "title": title, "snippet": title,
           "link": f"https://www.instagram.com/p/{pid}/" if platform == "instagram" else f"https://x.com/{comp}/status/{pid}"}
    row.update(extra)
    return row


items = [
    # tiqmo: one prize campaign posted in English and Arabic on several platforms, plus a winner post.
    post("a1", "tiqmo", "instagram", 20, "SAR 2 million in Weekly Prizes! Make #EveryRiyalCounts with tiqmo and win an iPhone"),
    post("a2", "tiqmo", "x", 20, "مليونين ريال جوائز أسبوعية! كل ريال مع تكمو يقربك من الفوز بآيفون #EveryRiyalCounts"),
    post("a3", "tiqmo", "facebook", 2, "Every Riyal Could Win You Big! Make #EveryRiyalCounts with tiqmo and win gold"),
    post("w1", "tiqmo", "instagram", 1, "Congratulations to our Week 4 iPhone 18 Duo winner! Along with over 2,000 other winners"),
    # tiqmo: a partner discount is a merchant offer, not a campaign.
    post("m1", "tiqmo", "instagram", 5, "White Friday just got better! Get 33% off your HungerStation orders with tiqmo"),
    post("m2", "tiqmo", "x", 5, "Get 33% off your HungerStation orders with tiqmo using code WF33"),
    # barq: a named campaign posted only on X, over weeks.
    post("b1", "barq", "x", 40, "ماراثون برق بدا والآيفون والـ Apple Watch تنتظرك اصرف بفيزا برق"),
    post("b2", "barq", "x", 25, "كل نقطة تجمعها في ماراثون برق تقرّبك أكثر من الآيفونات"),
    post("b3", "barq", "x", 4, "ادخل التطبيق وعلمنا كم مركزك في ماراثون برق؟ وبتدخل السحب على 3 آيفونات"),
    # barq: financing ad and teaser are not campaigns.
    post("f1", "barq", "x", 3, "تمويل شخصي بدون تعقيد حتى 50,000 ريال من التطبيق"),
    post("f2", "barq", "instagram", 3, "تمويل شخصي بدون تعقيد حتى 50,000 ريال من التطبيق"),
    # stc: an old campaign with no recent posts becomes inactive (no end date invented).
    post("s1", "stc-bank", "x", 70, "حوّل دوليًا لمصر بدون رسوم تحويل من تطبيقنا", corridors=["Egypt"]),
    post("s2", "stc-bank", "instagram", 60, "حوالتك لمصر من تطبيقنا بدون رسوم تحويل", corridors=["Egypt"]),
    # urpay: posts that link to the official offer page attach to the website record.
    post("u1", "urpay", "x", 3, "كاش باك 10% على الشحن الدولي https://urpay.com.sa/offers/topup-cashback"),
    post("u2", "urpay", "instagram", 3, "10% cashback on international top-ups https://urpay.com.sa/offers/topup-cashback"),
    {"id": "detected:urpay:topup", "competitor_id": "urpay", "source_type": "website", "content_type": "campaign", "active": True,
     "title": "Top-up cashback", "link": "https://urpay.com.sa/offers/topup-cashback",
     "official_campaign_page_url": "https://urpay.com.sa/offers/topup-cashback"},
]
data = {"items": items}
created = enhance.capture_social_campaigns(data, config)
by = {i["id"]: i for i in data["items"]}
records = [i for i in data["items"] if str(i["id"]).startswith("social-campaign:")]
by_comp = {}
for r in records:
    by_comp.setdefault(r["competitor_id"], []).append(r)

tiqmo = by_comp["tiqmo"]
assert len(tiqmo) == 1, [r["title"] for r in tiqmo]
t = tiqmo[0]
assert t["content_type"] == "campaign" and t["source_type"] == "official_social_group" and t["active"] is True
assert t["end_date"] is None and t["start_date_estimated"] is True and t["campaign_category"] in {"engagement", "remittance"}
for pid in ("post:tiqmo:instagram:a1", "post:tiqmo:x:a2", "post:tiqmo:facebook:a3"):
    assert by[pid]["campaign_id"] == t["id"], pid
assert by["post:tiqmo:instagram:w1"]["campaign_id"] == t["id"], "winner announcement is evidence of the campaign"
assert not by["post:tiqmo:instagram:m1"].get("campaign_id") and not by["post:tiqmo:x:m2"].get("campaign_id"), "merchant discount is not a campaign"

barq = by_comp["barq"]
assert len(barq) == 1 and barq[0]["active"] is True and "ماراثون" in barq[0]["title"], [r["title"] for r in barq]
assert not by["post:barq:x:f1"].get("campaign_id"), "financing ad is not a campaign"

stc = by_comp["stc-bank"][0]
assert stc["active"] is False and stc["inactive_reason"] and stc["end_date"] is None

assert "urpay" not in by_comp, "posts that link to the official page attach to the website record"
assert by["post:urpay:x:u1"]["campaign_id"] == "detected:urpay:topup"

# Stable id on the next run; Admin edits on the record are kept.
first_id = t["id"]
by[first_id]["manual_override"] = True
by[first_id]["title"] = "Every Riyal Counts (Admin title)"
enhance.capture_social_campaigns(data, config)
assert by[first_id]["title"] == "Every Riyal Counts (Admin title)"
assert len([i for i in data["items"] if str(i["id"]).startswith("social-campaign:tiqmo")]) == 1
assert data["social_campaign_capture"]["created"] == 3, data["social_campaign_capture"]
print("Social-only campaign capture tests passed")

# Needs Review cleanup: ended items and stale social posts leave the queue; Admin decisions stay.
old = now - timedelta(days=90)
review = {"items": [
    {"id": "r1", "source_type": "website", "competitor_id": "stc-bank", "review_required": True, "title": "15% discount from Carrefour",
     "snippet": "Valid until 1 Nov 2026", "content_type": "review"},
    {"id": "r2", "source_type": "social", "competitor_id": "barq", "review_required": True, "title": "old promo", "published_at": iso(old), "content_type": "review"},
    {"id": "r3", "source_type": "social", "competitor_id": "barq", "review_required": True, "title": "new promo", "published_at": iso(now - timedelta(days=3)), "content_type": "review"},
    {"id": "r4", "source_type": "social", "competitor_id": "barq", "review_required": True, "title": "admin kept", "published_at": iso(old), "review_decision": "link_existing", "content_type": "review"},
    {"id": "r5", "source_type": "website", "competitor_id": "barq", "review_required": True, "title": "undated page", "content_type": "review"},
]}
assert enhance.retire_stale_review_items(review, {"settings": {"review_social_max_age_days": 60}}) == 2
state = {i["id"]: (i["review_required"], i.get("active")) for i in review["items"]}
assert state == {"r1": (False, False), "r2": (False, False), "r3": (True, None), "r4": (True, None), "r5": (True, None)}, state
assert review["items"][0]["end_date"].startswith("2026-11-01")
print("Stale Needs Review cleanup tests passed")
