"""Import a dashboard "Export" file (browser-local Admin edits) into manual_overrides.json.

Before v5.19.0 the Edit dialog and "Delete campaign" saved only in the Admin's
browser. This moves such edits into the shared, persistent overrides file:

    python tools/import_local_overrides.py exported.json [--reviewer NAME]

Rules:
- Deletions are imported as-is (tombstones).
- Edited fields are imported; lifecycle (current_status/active) is not, because it is
  always derived from the dates. Empty text never overwrites existing text, and null
  links never clear existing links.
- Existing server-side decisions for the same record are kept; imported fields win.
"""
from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]
OVERRIDES = BASE / "manual_overrides.json"
DELETE_FIELDS = {"deleted", "active", "current_status", "deleted_at", "deleted_title", "deleted_competitor_id", "deleted_url"}
EDIT_FIELDS = {
    "title", "snippet", "summary", "content_type", "campaign_category", "primary_category", "categories",
    "published_at", "start_date", "end_date", "official_campaign_page_url", "primary_official_source_url", "link",
    "mechanic", "eligibility", "terms_note", "social_links", "campaign_id", "linked_campaign_id",
    "review_required", "review_reasons",
}
TEXT_FIELDS = {"title", "snippet", "summary", "mechanic", "eligibility", "terms_note",
               "official_campaign_page_url", "primary_official_source_url", "link"}


def import_patch(local: dict) -> dict:
    if local.get("deleted"):
        return {k: v for k, v in local.items() if k in DELETE_FIELDS}
    patch = {}
    for key, value in local.items():
        if key not in EDIT_FIELDS:
            continue
        if key in TEXT_FIELDS and not str(value or "").strip():
            continue
        if key in {"campaign_id", "linked_campaign_id"} and not value:
            continue
        if key == "social_links":
            value = {k: v for k, v in (value or {}).items() if v}
            if not value:
                continue
        patch[key] = value
    if patch.get("campaign_category"):
        patch["primary_category"] = patch["campaign_category"]
        patch["categories"] = [patch["campaign_category"]]
    if patch.get("content_type"):
        patch["suggested_record_type"] = patch["content_type"]
    if patch.get("end_date") and "does not state" in str(patch.get("terms_note", "")).casefold():
        patch["terms_note"] = ""
    return patch


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("export_file")
    parser.add_argument("--reviewer", default="admin")
    args = parser.parse_args()
    exported = json.loads(Path(args.export_file).read_text(encoding="utf-8"))
    overrides = json.loads(OVERRIDES.read_text(encoding="utf-8"))
    items = overrides.setdefault("items", {})
    now = datetime.now(timezone.utc).isoformat()
    request_id = f"import-local-{now[:19].replace(':', '').replace('-', '')}"
    imported = []
    for item_id, local in (exported.get("items") or {}).items():
        if not isinstance(local, dict):
            continue
        patch = import_patch(local)
        if not patch:
            continue
        action = "delete_item" if patch.get("deleted") else "edit_item"
        audit = {"review_decision": action, "reviewed_by": args.reviewer, "reviewed_at": now,
                 "review_request_id": request_id, "manual_override": True}
        if action == "edit_item":
            audit["review_approved"] = True
        merged = {**items.get(item_id, {}), **patch, **audit}
        if action == "edit_item":
            merged.pop("current_status", None)
            merged.pop("active", None)
        items[item_id] = merged
        imported.append((item_id, action))
    if exported.get("new_items"):
        print(f"note: {len(exported['new_items'])} locally added record(s) were not imported", file=sys.stderr)
    history = overrides.setdefault("review_history", [])
    history.append({"request_id": request_id, "reviewed_at": now, "reviewed_by": args.reviewer,
                    "action": "import_local_edits", "item_ids": [i for i, _ in imported]})
    overrides["review_history"] = history[-500:]
    overrides["updated_at"] = now
    OVERRIDES.write_text(json.dumps(overrides, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for item_id, action in imported:
        print(f"{action}: {item_id}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
