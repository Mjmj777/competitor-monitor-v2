"""Write the deployed copy of data.json: compact and without fields the site never reads.

The committed data.json stays indented and complete (readable diffs, full history for
the pipeline). Only the copy uploaded to Cloudflare Workers Static Assets is slimmed:
- no indentation whitespace (about a third of the file),
- `outbound_links` removed (not read by any page),
- `change_history` limited to the latest entries shown on the item page.
Cloudflare rejects static assets larger than 25 MiB, so the build fails early with a
clear message before that limit is reached.

Usage: python tools/build_site_data.py data.json cloudflare-site/data.json
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

DROP_FIELDS = {"outbound_links"}
HISTORY_KEEP = 10
WARN_BYTES = 20 * 1024 * 1024
LIMIT_BYTES = 25 * 1024 * 1024


def slim(payload: dict) -> dict:
    items = []
    for item in payload.get("items", []):
        row = {key: value for key, value in item.items() if key not in DROP_FIELDS}
        history = row.get("change_history")
        if isinstance(history, list) and len(history) > HISTORY_KEEP:
            row["change_history"] = history[-HISTORY_KEEP:]
        items.append(row)
    return {**payload, "items": items}


def main(source: str, target: str) -> int:
    payload = json.loads(Path(source).read_text(encoding="utf-8"))
    output = json.dumps(slim(payload), ensure_ascii=False, separators=(",", ":"))
    encoded = output.encode("utf-8")
    original = Path(source).stat().st_size
    if len(encoded) >= LIMIT_BYTES:
        print(f"ERROR: deployed data.json would be {len(encoded) / 1048576:.1f} MiB; Cloudflare's per-file limit is 25 MiB.")
        return 1
    Path(target).parent.mkdir(parents=True, exist_ok=True)
    Path(target).write_bytes(encoded)
    print(f"Deployed data.json: {original / 1048576:.1f} MiB -> {len(encoded) / 1048576:.1f} MiB ({len(payload.get('items', []))} records)")
    if len(encoded) >= WARN_BYTES:
        print(f"::warning::Deployed data.json is {len(encoded) / 1048576:.1f} MiB, approaching Cloudflare's 25 MiB limit.")
    return 0


if __name__ == "__main__":
    if len(sys.argv) != 3:
        print(__doc__)
        raise SystemExit(2)
    raise SystemExit(main(sys.argv[1], sys.argv[2]))
