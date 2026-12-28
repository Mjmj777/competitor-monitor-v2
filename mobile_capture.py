"""User-initiated public offer evidence; never fetch a submitted URL."""
from __future__ import annotations

import hashlib
import re
from urllib.parse import urlsplit, urlunsplit

HOSTS = {
    "stc-bank": "stcbank.com.sa", "barq": "barq.com",
    "mobily-pay": "mobilypay.sa", "tiqmo": "tiqmo.com",
    "urpay": "urpay.com.sa", "alinma-pay": "alinmapay.com.sa",
    "d360-bank": "d360.com",
}
CATEGORIES = {"remittance", "musaned", "sadad", "card", "engagement", "other", "merchant"}


def public_source(competitor, value):
    if not isinstance(value, str) or not value or len(value) > 1800:
        raise ValueError("A public official HTTPS source is required")
    if re.search(r"[\\\x00-\x20\x7f]", value):
        raise ValueError("Invalid source URL")
    try:
        url = urlsplit(value)
        host = (url.hostname or "").lower().removeprefix("www.")
        if (url.scheme != "https" or host != HOSTS.get(competitor) or
                url.username is not None or url.password is not None or url.port not in (None, 443)):
            raise ValueError("Source must match the selected competitor's official HTTPS website")
        # Do not persist tracking, fragments, or potentially sensitive query parameters.
        return urlunsplit(("https", url.hostname.lower(), url.path or "/", "", ""))
    except ValueError:
        raise ValueError("Source must match the selected competitor's official HTTPS website") from None


def _text(value, limit, label):
    if not isinstance(value, str) or not value.strip() or len(value) > limit:
        raise ValueError(f"Enter {label} (max {limit} characters)")
    return re.sub(r"\s+", " ", value).strip()


def create_capture(payload, reviewer, request_id, created_at):
    if payload.get("capture_public") is not True:
        raise ValueError("Confirm that the submitted text is public offer information")
    competitor = payload.get("competitor_id")
    if competitor not in HOSTS:
        raise ValueError("Unknown competitor")
    url = public_source(competitor, payload.get("official_source_url"))
    title = _text(payload.get("title"), 280, "offer title")
    summary = _text(payload.get("summary"), 3000, "selected public offer text")
    category = payload.get("campaign_category") or "other"
    if category not in CATEGORIES:
        raise ValueError("Unknown category")
    identity_url = url.replace("https://www.", "https://", 1).rstrip("/")
    identity = hashlib.sha256(f"{competitor}\n{identity_url}\n{title.casefold()}".encode()).hexdigest()[:24]
    return {
        "id": f"manual:mobile:{competitor}:{identity}",
        "competitor_id": competitor, "mobile_capture": True,
        "content_type": "review", "campaign_category": category,
        "title": title, "summary": summary,
        "official_campaign_page_url": url, "primary_official_source_url": url,
        "created_at": created_at, "reviewed_by": reviewer,
        "review_request_id": request_id, "review_decision": "capture_mobile",
        "review_approved": False, "active": True,
    }


def mobile_ids(overrides):
    return {r["id"] for r in overrides.get("new_items", []) if r.get("mobile_capture") and r.get("id")}


def restore_captures(data, overrides, allowed_fields):
    """Do not feed pending submissions into automated classification or fetch logic.

    Persistent reviewer decisions may link or dismiss the evidence. Approving an
    offer uses the existing group/confirm flow and creates a canonical record.
    """
    ids = mobile_ids(overrides)
    data["items"] = [r for r in data.get("items", []) if r.get("id") not in ids]
    for row in overrides.get("new_items", []):
        if row.get("id") not in ids:
            continue
        patch = (overrides.get("items") or {}).get(row["id"], {})
        if patch.get("deleted"):
            continue
        category = row["campaign_category"]
        item = {
            "id": row["id"], "competitor_id": row["competitor_id"],
            "mobile_capture": True, "source_type": "manual", "platform": "website",
            "source_key": f"mobile:{row['competitor_id']}",
            "title": row["title"], "snippet": row["summary"], "summary": row["summary"],
            "content_type": "review",
            "suggested_record_type": "merchant_offer" if category == "merchant" else "campaign",
            "campaign_category": category, "primary_category": category, "categories": [category],
            "link": row["official_campaign_page_url"],
            "official_campaign_page_url": row["official_campaign_page_url"],
            "primary_official_source_url": row["primary_official_source_url"],
            "source_verification": {"status": "needs_review", "verification_method": "manual_mobile_submission"},
            "verified": False, "review_required": True, "review_approved": False,
            "review_reasons": ["mobile_capture_pending_review"], "current_status": "Needs Review",
            "active": True, "manual_override": True, "first_seen": row["created_at"],
            "last_changed": row["created_at"], "review_decision": "capture_mobile",
            "review_request_id": row["review_request_id"], "social_links": {}, "evidence_ids": [],
            "published_at": None, "start_date": None, "end_date": None,
        }
        # A manual capture remains evidence, not a counted offer.
        item.update({k: v for k, v in patch.items() if k in allowed_fields})
        if item.get("content_type") in {"campaign", "merchant_offer"}:
            item.update(content_type="review", review_required=True, review_approved=False,
                        current_status="Needs Review", review_reasons=["mobile_capture_pending_review"])
        data["items"].append(item)
