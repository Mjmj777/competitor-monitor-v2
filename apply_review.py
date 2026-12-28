"""Apply an authenticated Admin review decision to persistent project data.

The browser never writes GitHub contents directly.  Cloudflare dispatches review.yml with
one base64url payload; this script validates that payload, updates manual_overrides.json as
the durable source of truth, and mirrors the decision into data.json for immediate display.
"""
from __future__ import annotations

import argparse
import base64
import json
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlsplit

from mobile_capture import create_capture
from mobile_batch import apply_batch

BASE = Path(__file__).resolve().parent
DATA_PATH = BASE / "data.json"
OVERRIDES_PATH = BASE / "manual_overrides.json"
ALLOWED_ACTIONS = {
    "confirm_campaign", "confirm_merchant_offer", "confirm_merchant_offers_bulk", "group_campaign",
    "link_existing", "mark_not_campaign", "mark_awareness", "mark_expired", "merge_campaigns", "undo_merge", "set_site_layout",
    "edit_item", "delete_item", "add_item", "capture_mobile", "capture_mobile_batch",
}
# Fields an Admin may set with "edit_item" (the dashboard's Edit dialog). Lifecycle
# (status/active) is never stored: it is always derived from the dates.
EDIT_TEXT_FIELDS = {"title": 280, "summary": 3000, "mechanic": 600, "eligibility": 600, "terms_note": 1200}
EDIT_RECORD_TYPES = {"campaign", "merchant_offer", "review", "awareness", "social_post"}
EDIT_SOCIAL_PLATFORMS = {"instagram", "facebook", "x", "tiktok", "snapchat", "youtube", "linkedin"}
ALLOWED_CATEGORIES = {"remittance", "musaned", "sadad", "card", "engagement", "other", "merchant"}
ALLOWED_SITE_LAYOUTS = {"classic", "intelligence-os", "fan"}
PROTECTED_MERGE_CATEGORIES = {"remittance", "musaned", "sadad", "card", "engagement"}
MAX_REVIEW_ITEMS = 50
MAX_SEPARATE_MERCHANT_ITEMS = 200


def load(path: Path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return default


def save(path: Path, value):
    temp = path.with_suffix(path.suffix + ".tmp")
    temp.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temp.replace(path)


def clean(value, limit=500):
    return re.sub(r"\s+", " ", str(value or "")).strip()[:limit]


def merge_categories_compatible(source, target):
    """Reject only clearly contradictory campaign families; 'other' remains flexible."""
    source_category = clean(source.get("campaign_category") or source.get("primary_category"), 40)
    target_category = clean(target.get("campaign_category") or target.get("primary_category"), 40)
    return not (
        source_category in PROTECTED_MERGE_CATEGORIES
        and target_category in PROTECTED_MERGE_CATEGORIES
        and source_category != target_category
    )


def merge_social_links(existing, incoming):
    result = dict(existing or {})
    for platform, raw in (incoming or {}).items():
        values = [value for value in (raw if isinstance(raw, list) else [raw]) if value]
        current = [value for value in (result.get(platform) if isinstance(result.get(platform), list) else [result.get(platform)]) if value]
        for value in values:
            if value not in current:
                current.append(value)
        if current:
            result[platform] = current[0] if len(current) == 1 else current
    return result


def campaign_merge_patch(target, sources):
    """Preserve the selected primary record while filling its missing official evidence."""
    patch = {
        "social_links": dict(target.get("social_links") or {}),
        "evidence_ids": list(target.get("evidence_ids") or []),
    }
    for source in sources:
        patch["social_links"] = merge_social_links(patch["social_links"], source.get("social_links"))
        for evidence_id in [source.get("id"), *(source.get("evidence_ids") or [])]:
            if evidence_id and evidence_id not in patch["evidence_ids"]:
                patch["evidence_ids"].append(evidence_id)

        target_verification = (target.get("source_verification") or {}).get("status")
        source_verification = (source.get("source_verification") or {}).get("status")
        source_official = source.get("official_campaign_page_url") or source.get("primary_official_source_url")
        target_official = target.get("official_campaign_page_url") or target.get("primary_official_source_url")
        if source_official and (not target_official or (source_verification == "verified_website" and target_verification != "verified_website")):
            patch["official_campaign_page_url"] = source_official
            patch["primary_official_source_url"] = source_official
            patch["link"] = source_official
            if source.get("source_verification"):
                patch["source_verification"] = source["source_verification"]

        for field in ("summary", "snippet", "mechanic", "eligibility", "terms_note"):
            if not target.get(field) and source.get(field):
                patch[field] = source[field]
        current_start = patch.get("start_date") or target.get("start_date")
        if source.get("start_date") and (
            not current_start or source.get("start_date") < current_start
        ):
            patch["start_date"] = source["start_date"]
            for suffix in ("basis", "source_url", "estimated", "evidence_type"):
                key = f"start_date_{suffix}"
                if key in source:
                    patch[key] = source[key]
        current_end = patch.get("end_date") or target.get("end_date")
        if source.get("end_date") and (
            not current_end or source.get("end_date") > current_end
        ):
            patch["end_date"] = source["end_date"]
            for suffix in ("basis", "source_url", "estimated", "evidence_type"):
                key = f"end_date_{suffix}"
                if key in source:
                    patch[key] = source[key]
        if clean(target.get("campaign_category"), 40) == "other" and clean(source.get("campaign_category"), 40) in PROTECTED_MERGE_CATEGORIES:
            patch["campaign_category"] = source["campaign_category"]
            patch["primary_category"] = source["campaign_category"]
            patch["categories"] = [source["campaign_category"]]
    return {key: value for key, value in patch.items() if value not in (None, [], {})}


def decode_payload(value: str):
    raw = clean(value, 200_000)
    raw += "=" * (-len(raw) % 4)
    try:
        decoded = base64.urlsafe_b64decode(raw.encode("ascii")).decode("utf-8")
        payload = json.loads(decoded)
    except Exception as exc:
        raise ValueError(f"Invalid review payload: {exc}") from exc
    if not isinstance(payload, dict):
        raise ValueError("Review payload must be an object")
    return payload


def valid_http_url(value):
    if not value:
        return None
    text = clean(value, 1800)
    parts = urlsplit(text)
    if parts.scheme not in {"http", "https"} or not parts.hostname:
        raise ValueError("Official source must be an http(s) URL")
    return text


def edit_date(value):
    """'' clears a date; otherwise YYYY-MM-DD (optionally with time) -> midnight UTC ISO."""
    text = clean(value, 40)
    if not text:
        return None
    try:
        day = datetime.strptime(text[:10], "%Y-%m-%d")
    except ValueError as exc:
        raise ValueError(f"Invalid date: {text}") from exc
    return day.replace(tzinfo=timezone.utc).isoformat()


def edit_patch(payload, item):
    patch = {}
    for field, limit in EDIT_TEXT_FIELDS.items():
        if field in payload and payload[field] is not None:
            patch[field] = clean(payload[field], limit)
    if not patch.get("title", "x"):
        raise ValueError("Title cannot be empty")
    if "summary" in patch:
        patch["snippet"] = patch["summary"]
    if payload.get("record_type"):
        record_type = clean(payload["record_type"], 40)
        if record_type not in EDIT_RECORD_TYPES:
            raise ValueError("Unknown record type")
        patch["content_type"] = record_type
        patch["suggested_record_type"] = record_type
    if payload.get("campaign_category"):
        category = clean(payload["campaign_category"], 40)
        if category not in ALLOWED_CATEGORIES:
            raise ValueError("Unknown category")
        patch.update(campaign_category=category, primary_category=category, categories=[category])
    for field in ("start_date", "end_date", "published_at"):
        if field in payload:
            patch[field] = edit_date(payload.get(field))
    if "official_source_url" in payload:
        url = clean(payload.get("official_source_url"), 1800)
        patch["official_campaign_page_url"] = valid_http_url(url) if url else ""
    if "primary_source_url" in payload:
        url = clean(payload.get("primary_source_url"), 1800)
        patch["primary_official_source_url"] = valid_http_url(url) if url else ""
    if "official_campaign_page_url" in patch or "primary_official_source_url" in patch:
        patch["link"] = patch.get("official_campaign_page_url") or patch.get("primary_official_source_url") or item.get("link")
    if isinstance(payload.get("social_links"), dict):
        links = {}
        for platform, url in payload["social_links"].items():
            platform = clean(platform, 20).casefold()
            if platform in EDIT_SOCIAL_PLATFORMS and clean(url, 1800):
                links[platform] = valid_http_url(url)
        patch["social_links"] = links
    if "end_date" in patch and patch["end_date"]:
        note = patch.get("terms_note", item.get("terms_note") or "")
        if "does not state" in note.casefold() or "لا يذكر" in note:
            patch["terms_note"] = ""
    return patch


def patch_for(item, action, campaign_id, reviewer, reviewed_at, request_id):
    patch = {
        "review_required": False,
        "review_reasons": [],
        "review_decision": action,
        "reviewed_by": reviewer,
        "reviewed_at": reviewed_at,
        "review_request_id": request_id,
    }
    if campaign_id:
        patch.update({
            "campaign_id": campaign_id,
            "linked_campaign_id": campaign_id,
            "record_role": "campaign_evidence",
            "content_type": "social_post" if item.get("source_type") == "social" else "awareness",
            "current_status": "Linked",
        })
    return patch


def choose_source(items, supplied=None):
    if supplied:
        return valid_http_url(supplied)
    for item in items:
        for field in ("official_evidence_url", "official_campaign_page_url", "primary_official_source_url", "link"):
            value = valid_http_url(item.get(field)) if item.get(field) else None
            if value:
                return value
    return None


def create_canonical(payload, items, request_id, reviewer, reviewed_at, record_type, action):
    competitor_id = items[0]["competitor_id"]
    category = clean(payload.get("campaign_category") or items[0].get("campaign_category") or "other", 40)
    if record_type == "merchant_offer":
        category = "merchant"
    if category not in ALLOWED_CATEGORIES:
        raise ValueError("Unknown campaign category")
    source = choose_source(items, payload.get("official_source_url"))
    if not source:
        raise ValueError("A specific official source URL is required")
    suffix = re.sub(r"[^0-9a-z-]", "", request_id.casefold())[:40] or str(int(datetime.now().timestamp()))
    campaign_id = f"manual:review:{competitor_id}:{suffix}"
    social_links = {}
    for item in items:
        if item.get("source_type") == "social" and item.get("platform") and item.get("link"):
            platform = item["platform"]
            existing = social_links.get(platform)
            if not existing:
                social_links[platform] = item["link"]
            elif isinstance(existing, list):
                if item["link"] not in existing:
                    existing.append(item["link"])
            elif existing != item["link"]:
                social_links[platform] = [existing, item["link"]]
    return {
        "id": campaign_id,
        "competitor_id": competitor_id,
        "content_type": record_type,
        "campaign_category": category,
        "title": clean(payload.get("title") or items[0].get("title") or "Admin-approved campaign", 280),
        "summary": clean(payload.get("summary") or items[0].get("snippet") or items[0].get("summary"), 3000),
        "official_campaign_page_url": source,
        "primary_official_source_url": source,
        "link": source,
        "social_links": social_links,
        "start_date": clean(payload.get("start_date"), 40) or None,
        "end_date": clean(payload.get("end_date"), 40) or None,
        "active": True,
        "review_approved": True,
        "review_decision": action,
        "review_required": False,
        "reviewed_by": reviewer,
        "reviewed_at": reviewed_at,
        "review_request_id": request_id,
        "evidence_ids": [item["id"] for item in items],
        "created_at": reviewed_at,
    }


def apply(payload, reviewer, request_id):
    action = clean(payload.get("action"), 60)
    if action not in ALLOWED_ACTIONS:
        raise ValueError("Unknown review action")
    raw_ids = payload.get("item_ids")
    if not isinstance(raw_ids, list):
        raise ValueError("item_ids must be an array")
    item_ids = list(dict.fromkeys(clean(value, 220) for value in raw_ids if clean(value, 220)))
    item_limit = MAX_SEPARATE_MERCHANT_ITEMS if action == "confirm_merchant_offers_bulk" else MAX_REVIEW_ITEMS
    if not 1 <= len(item_ids) <= item_limit:
        raise ValueError(f"Select between 1 and {item_limit} review items")

    data = load(DATA_PATH, {"items": []})
    overrides = load(OVERRIDES_PATH, {"schema_version": 3, "items": {}, "new_items": [], "review_history": []})
    if action == "set_site_layout":
        layout = clean(payload.get("layout"), 40)
        if layout not in ALLOWED_SITE_LAYOUTS:
            raise ValueError("Unknown site layout")
        reviewed_at = datetime.now(timezone.utc).isoformat()
        reviewer = clean(reviewer, 100) or "admin"
        request_id = clean(request_id, 120)
        preference = {
            "home_layout": layout,
            "updated_at": reviewed_at,
            "updated_by": reviewer,
            "request_id": request_id,
        }
        overrides["site_preferences"] = preference
        history = overrides.setdefault("review_history", [])
        history.append({
            "request_id": request_id,
            "reviewed_at": reviewed_at,
            "reviewed_by": reviewer,
            "action": action,
            "item_ids": ["site:home-layout"],
            "layout": layout,
        })
        overrides["review_history"] = history[-500:]
        overrides["schema_version"] = 3
        overrides["updated_at"] = reviewed_at
        data["site_preferences"] = preference
        data["review_activity"] = overrides["review_history"][-50:]
        save(OVERRIDES_PATH, overrides)
        save(DATA_PATH, data)
        print(json.dumps({"applied": True, "action": action, "layout": layout}, ensure_ascii=False))
        return
    if action == "capture_mobile_batch":
        from enhance import extract_dates_from_text
        stamp = datetime.now(timezone.utc).isoformat()
        result = apply_batch(payload, data, overrides, load(BASE / "config.json", {}),
                             clean(reviewer, 100) or "admin", clean(request_id, 120), stamp, extract_dates_from_text)
        overrides["updated_at"] = stamp
        overrides["schema_version"] = 3
        save(OVERRIDES_PATH, overrides)
        print(json.dumps(result, ensure_ascii=False))
        return
    if action == "capture_mobile":
        if item_ids != ["new:mobile"]:
            raise ValueError("Invalid mobile capture request")
        known = {c.get("id") for c in data.get("competitors", [])} or {i.get("competitor_id") for i in data.get("items", [])}
        if payload.get("competitor_id") not in known:
            raise ValueError("Unknown competitor")
        stamp = datetime.now(timezone.utc).isoformat()
        row = create_capture(payload, clean(reviewer, 100) or "admin", clean(request_id, 120), stamp)
        new_items = overrides.setdefault("new_items", [])
        if any(item.get("id") == row["id"] for item in new_items):
            print(json.dumps({"applied": True, "duplicate": True, "item_id": row["id"]}))
            return
        new_items.append(row)
        history = overrides.setdefault("review_history", [])
        history.append({"request_id": row["review_request_id"], "reviewed_at": stamp,
                        "reviewed_by": row["reviewed_by"], "action": action, "item_ids": [row["id"]]})
        overrides["review_history"] = history[-500:]
        overrides["schema_version"] = 3
        overrides["updated_at"] = stamp
        save(OVERRIDES_PATH, overrides)
        print(json.dumps({"applied": True, "action": action, "item_id": row["id"]}))
        return
    if action == "add_item":
        competitor_id = clean(payload.get("competitor_id"), 60)
        known = {c.get("id") for c in data.get("competitors", [])} or {i.get("competitor_id") for i in data.get("items", [])}
        if competitor_id not in known:
            raise ValueError("Unknown competitor")
        if not clean(payload.get("official_source_url"), 1800):
            raise ValueError("An official source URL is required")
        source = valid_http_url(payload.get("official_source_url"))
        category = clean(payload.get("campaign_category") or "other", 40)
        if category not in ALLOWED_CATEGORIES:
            raise ValueError("Unknown category")
        reviewed_at = datetime.now(timezone.utc).isoformat()
        reviewer = clean(reviewer, 100) or "admin"
        request_id = clean(request_id, 120)
        new_id = f"manual:{competitor_id}:{request_id[:12] or reviewed_at}"
        row = {"id": new_id, "competitor_id": competitor_id, "content_type": "campaign", "campaign_category": category,
               "title": clean(payload.get("title"), 280) or "New campaign pending source analysis",
               "official_campaign_page_url": source, "primary_official_source_url": source, "created_at": reviewed_at,
               "active": True, "review_decision": action, "reviewed_by": reviewer, "reviewed_at": reviewed_at,
               "review_request_id": request_id}
        overrides.setdefault("new_items", []).append(row)
        history = overrides.setdefault("review_history", [])
        history.append({"request_id": request_id, "reviewed_at": reviewed_at, "reviewed_by": reviewer,
                        "action": action, "item_ids": [new_id]})
        overrides["review_history"] = history[-500:]
        overrides["updated_at"] = reviewed_at
        save(OVERRIDES_PATH, overrides)
        print(json.dumps({"applied": True, "action": action, "items": 1, "campaign_id": new_id}, ensure_ascii=False))
        return
    by_id = {item.get("id"): item for item in data.get("items", []) if item.get("id")}
    missing = [item_id for item_id in item_ids if item_id not in by_id]
    if missing:
        raise ValueError(f"Unknown item ids: {', '.join(missing[:3])}")
    items = [by_id[item_id] for item_id in item_ids]
    competitors = {item.get("competitor_id") for item in items}
    if None in competitors:
        raise ValueError("Every review item must belong to a competitor")
    grouped_actions = {"link_existing", "group_campaign", "confirm_campaign", "confirm_merchant_offer", "merge_campaigns", "undo_merge"}
    if action in grouped_actions and len(competitors) != 1:
        raise ValueError("Grouped review items must belong to one competitor")

    reviewed_at = datetime.now(timezone.utc).isoformat()
    reviewer = clean(reviewer, 100) or "admin"
    request_id = clean(request_id, 120)
    campaign_id = None
    new_record = None
    approved_record_ids = []

    if action in {"edit_item", "delete_item"}:
        if len(items) != 1:
            raise ValueError("Edit and delete apply to one record at a time")
        item = items[0]
        if action == "delete_item" and item.get("content_type") not in {"campaign", "merchant_offer"}:
            raise ValueError("Only campaigns and merchant offers can be deleted")
        audit = {"review_decision": action, "reviewed_by": reviewer, "reviewed_at": reviewed_at,
                 "review_request_id": request_id, "manual_override": True}
        if action == "delete_item":
            patch = {**audit, "deleted": True, "active": False, "current_status": "Deleted", "deleted_at": reviewed_at,
                     "deleted_title": clean(item.get("title"), 280), "deleted_competitor_id": item.get("competitor_id"),
                     "deleted_url": item.get("official_campaign_page_url") or item.get("primary_official_source_url") or item.get("link") or ""}
        else:
            patch = {**audit, **edit_patch(payload, item), "review_required": False, "review_reasons": [], "review_approved": True}
            if "link_campaign_id" in payload:
                target_id = clean(payload.get("link_campaign_id"), 240)
                if target_id:
                    target = by_id.get(target_id)
                    if not target or target.get("competitor_id") != item.get("competitor_id") or target.get("content_type") not in {"campaign", "merchant_offer"} or target_id == item["id"]:
                        raise ValueError("Linked campaign must be another campaign or offer of the same competitor")
                if target_id or item.get("campaign_id") or item.get("linked_campaign_id"):
                    patch["campaign_id"] = target_id or None
                    patch["linked_campaign_id"] = target_id or None
        stored = {**overrides.setdefault("items", {}).get(item["id"], {}), **patch}
        if action == "edit_item":
            for stale in ("current_status", "active"):
                stored.pop(stale, None)
        overrides["items"][item["id"]] = stored
        item.update(patch)
        if action == "delete_item":
            by_id.pop(item["id"], None)

    if action == "confirm_merchant_offers_bulk":
        ineligible = [
            item.get("id") for item in items
            if item.get("source_type") != "website" or not item.get("official_discovery")
        ]
        if ineligible:
            raise ValueError(
                "Separate Merchant Offer approval only accepts official website discoveries; "
                f"invalid items: {', '.join(ineligible[:3])}"
            )
        for item in items:
            if not choose_source([item]):
                raise ValueError(f"Merchant Offer {item['id']} is missing a specific official source URL")
            patch = {
                "content_type": "merchant_offer",
                "suggested_record_type": "merchant_offer",
                "campaign_category": "merchant",
                "primary_category": "merchant",
                "categories": ["merchant"],
                "review_required": False,
                "review_reasons": [],
                "review_decision": action,
                "review_approved": True,
                "manual_override": True,
                "classification_method": "admin_bulk_separate_merchant_v1",
                "reviewed_by": reviewer,
                "reviewed_at": reviewed_at,
                "review_request_id": request_id,
            }
            overrides.setdefault("items", {})[item["id"]] = {
                **overrides.get("items", {}).get(item["id"], {}),
                **patch,
            }
            item.update(patch)
            approved_record_ids.append(item["id"])
    elif action == "merge_campaigns":
        campaign_id = clean(payload.get("target_campaign_id"), 240)
        target = by_id.get(campaign_id)
        if not target or target.get("content_type") != "campaign" or target.get("active") is False:
            raise ValueError("The primary campaign does not exist or is inactive")
        if target.get("competitor_id") not in competitors:
            raise ValueError("Cannot merge campaigns across competitors")
        if campaign_id in item_ids:
            raise ValueError("The primary campaign cannot also be a source campaign")
        if any(item.get("content_type") != "campaign" for item in items):
            raise ValueError("Only campaign records can be merged")
        incompatible = [item.get("title") or item.get("id") for item in items if not merge_categories_compatible(item, target)]
        if incompatible:
            raise ValueError(
                "Cannot merge campaigns from different categories; correct the category first: "
                + ", ".join(incompatible[:3])
            )

        target_patch = {
            "manual_override": True,
            "reviewed_by": reviewer,
            "reviewed_at": reviewed_at,
            "review_request_id": request_id,
            **campaign_merge_patch(target, items),
        }
        overrides.setdefault("items", {})[campaign_id] = {**overrides.get("items", {}).get(campaign_id, {}), **target_patch}
        target.update(target_patch)

        for source_item in items:
            source_id = source_item["id"]
            source_patch = {
                "merged_into": campaign_id,
                "merge_previous_active": source_item.get("active", True),
                "merge_previous_status": source_item.get("current_status") or "Active",
                "active": False,
                "current_status": "Merged",
                "review_required": False,
                "review_reasons": [],
                "manual_override": True,
                "review_decision": action,
                "reviewed_by": reviewer,
                "reviewed_at": reviewed_at,
                "review_request_id": request_id,
            }
            overrides.setdefault("items", {})[source_id] = {**overrides.get("items", {}).get(source_id, {}), **source_patch}
            source_item.update(source_patch)
            for evidence in by_id.values():
                if evidence.get("campaign_id") == source_id or evidence.get("linked_campaign_id") == source_id:
                    evidence_patch = {
                        "campaign_id": campaign_id,
                        "linked_campaign_id": campaign_id,
                        "merge_origin_campaign_id": source_id,
                        "reviewed_by": reviewer,
                        "reviewed_at": reviewed_at,
                        "review_request_id": request_id,
                    }
                    overrides.setdefault("items", {})[evidence["id"]] = {**overrides.get("items", {}).get(evidence["id"], {}), **evidence_patch}
                    evidence.update(evidence_patch)
    elif action == "undo_merge":
        if len(items) != 1:
            raise ValueError("Undo merge accepts one archived campaign at a time")
        source = items[0]
        campaign_id = clean(source.get("merged_into"), 240)
        if not campaign_id:
            raise ValueError("This campaign is not archived by a merge")
        source_patch = {
            "merged_into": None,
            "active": bool(source.get("merge_previous_active", True)),
            "current_status": clean(source.get("merge_previous_status") or "Active", 80),
            "merge_previous_active": None,
            "merge_previous_status": None,
            "manual_override": True,
            "review_decision": action,
            "reviewed_by": reviewer,
            "reviewed_at": reviewed_at,
            "review_request_id": request_id,
        }
        overrides.setdefault("items", {})[source["id"]] = {**overrides.get("items", {}).get(source["id"], {}), **source_patch}
        source.update(source_patch)
        for evidence in by_id.values():
            if evidence.get("merge_origin_campaign_id") == source["id"]:
                evidence_patch = {
                    "campaign_id": source["id"],
                    "linked_campaign_id": source["id"],
                    "merge_origin_campaign_id": None,
                    "reviewed_by": reviewer,
                    "reviewed_at": reviewed_at,
                    "review_request_id": request_id,
                }
                overrides.setdefault("items", {})[evidence["id"]] = {**overrides.get("items", {}).get(evidence["id"], {}), **evidence_patch}
                evidence.update(evidence_patch)
    elif action == "link_existing":
        campaign_id = clean(payload.get("target_campaign_id"), 240)
        target = by_id.get(campaign_id)
        if not target or target.get("content_type") not in {"campaign", "merchant_offer"}:
            raise ValueError("The target campaign does not exist")
        if target.get("competitor_id") not in competitors:
            raise ValueError("Cannot link items across competitors")
    elif action in {"group_campaign", "confirm_campaign", "confirm_merchant_offer"}:
        record_type = "merchant_offer" if action == "confirm_merchant_offer" or payload.get("record_type") == "merchant_offer" else "campaign"
        # A single verified official website row can itself be the canonical campaign.
        direct_item = len(items) == 1 and items[0].get("source_type") == "website" and action != "group_campaign"
        if direct_item:
            item = items[0]
            direct_category = "merchant" if record_type == "merchant_offer" else clean(payload.get("campaign_category") or item.get("campaign_category") or "other", 40)
            if direct_category not in ALLOWED_CATEGORIES:
                raise ValueError("Unknown campaign category")
            patch = {
                "content_type": record_type,
                "suggested_record_type": record_type,
                "campaign_category": direct_category,
                "review_required": False,
                "review_reasons": [],
                "review_decision": action,
                "review_approved": True,
                "manual_override": True,
                "reviewed_by": reviewer,
                "reviewed_at": reviewed_at,
                "review_request_id": request_id,
            }
            overrides.setdefault("items", {})[item["id"]] = {**overrides.get("items", {}).get(item["id"], {}), **patch}
            item.update(patch)
        else:
            new_record = create_canonical(payload, items, request_id, reviewer, reviewed_at, record_type, action)
            campaign_id = new_record["id"]
            overrides.setdefault("new_items", []).append(new_record)

    if action == "mark_expired":
        today = reviewed_at[:10]
        expired_on = (datetime.fromisoformat(reviewed_at).date() - timedelta(days=1)).isoformat()  # the end day itself still counts as active
        for item in items:
            patch = patch_for(item, action, None, reviewer, reviewed_at, request_id)
            social = item.get("source_type") == "social"
            patch["content_type"] = "social_post" if social else ("merchant_offer" if item.get("suggested_record_type") == "merchant_offer" or item.get("content_type") == "merchant_offer" else "campaign")
            patch["review_approved"] = True
            patch["manual_override"] = True
            patch["active"] = False
            patch["current_status"] = "Expired"
            if not social:
                end = item.get("end_date") or ""
                if not end or str(end)[:10] > today:
                    patch.update({"end_date": f"{expired_on}T00:00:00+00:00", "end_date_basis": "admin_marked_expired", "end_date_estimated": False, "end_date_evidence_type": "admin_decision"})
            overrides.setdefault("items", {})[item["id"]] = {**overrides.get("items", {}).get(item["id"], {}), **patch}
            item.update(patch)
    elif action in {"mark_not_campaign", "mark_awareness"}:
        for item in items:
            patch = patch_for(item, action, None, reviewer, reviewed_at, request_id)
            patch["content_type"] = "awareness" if action == "mark_awareness" or item.get("source_type") != "social" else "social_post"
            patch["current_status"] = "Reviewed"
            overrides.setdefault("items", {})[item["id"]] = {**overrides.get("items", {}).get(item["id"], {}), **patch}
            item.update(patch)
    elif campaign_id and action not in {"merge_campaigns", "undo_merge"}:
        for item in items:
            patch = patch_for(item, action, campaign_id, reviewer, reviewed_at, request_id)
            overrides.setdefault("items", {})[item["id"]] = {**overrides.get("items", {}).get(item["id"], {}), **patch}
            item.update(patch)

    history = overrides.setdefault("review_history", [])
    history.append({
        "request_id": request_id,
        "reviewed_at": reviewed_at,
        "reviewed_by": reviewer,
        "action": action,
        "item_ids": item_ids,
        "campaign_id": campaign_id or (items[0]["id"] if action in {"confirm_campaign", "confirm_merchant_offer"} else None),
        "record_ids": approved_record_ids or ([items[0]["id"]] if action in {"confirm_campaign", "confirm_merchant_offer"} else []),
    })
    overrides["review_history"] = history[-500:]
    overrides["schema_version"] = 3
    overrides["updated_at"] = reviewed_at
    data["review_activity"] = overrides["review_history"][-50:]
    data["items"] = list(by_id.values())
    save(OVERRIDES_PATH, overrides)
    save(DATA_PATH, data)
    print(json.dumps({"applied": True, "action": action, "items": len(items), "campaign_id": campaign_id}, ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--payload", required=True)
    parser.add_argument("--reviewer", default="admin")
    parser.add_argument("--request-id", required=True)
    args = parser.parse_args()
    try:
        apply(decode_payload(args.payload), args.reviewer, args.request_id)
    except ValueError as exc:
        message = str(exc).replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")
        print(f"::error title=Review decision rejected::{message}", file=sys.stderr)
        raise SystemExit(2) from exc


if __name__ == "__main__":
    main()
