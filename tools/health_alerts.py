"""Build the monitor health alert from data.json (Markdown) for a GitHub Issue.

Usage: python tools/health_alerts.py data.json OUTPUT.md
Exit code 0 always; writes `problems=<n>` to $GITHUB_OUTPUT when available.
The workflow opens/updates one issue while problems exist and closes it when clear,
so silent failures (a listing returning 0 offers, a stale social feed, AI failing,
the deployed dataset nearing Cloudflare's size limit) surface by email.
"""
from __future__ import annotations

import json
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

SOCIAL_STALE_DAYS = 14
SIZE_WARN_BYTES = 20 * 1024 * 1024


def parse(value):
    if not value:
        return None
    try:
        moment = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        return moment if moment.tzinfo else moment.replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def main(data_path: str, out_path: str) -> int:
    data = json.loads(Path(data_path).read_text(encoding="utf-8"))
    now = datetime.now(timezone.utc)
    names = {c.get("id"): c.get("name_en") or c.get("id") for c in data.get("competitors", [])}
    problems: list[str] = []
    notes: list[str] = []

    for status in data.get("source_status", []):
        if status.get("source_type") not in {"website", "social", "sitemap"}:
            continue
        label = f"{names.get(status.get('competitor_id'), status.get('competitor_id'))} · {status.get('source_key')}"
        if status.get("paused_reason"):
            notes.append(f"- Paused: {label} — {status.get('error') or status.get('paused_reason')}")
        elif not status.get("success"):
            problems.append(f"- **Failed source:** {label} — {(status.get('error') or 'no detail')[:240]}")

    # Social feeds that "succeed" but stopped delivering new posts (e.g. a stale RSS feed).
    newest: dict[tuple[str, str], datetime] = {}
    for item in data.get("items", []):
        if item.get("source_type") != "social":
            continue
        moment = parse(item.get("published_at"))
        key = (item.get("competitor_id") or "", item.get("platform") or "")
        if moment and (key not in newest or moment > newest[key]):
            newest[key] = moment
    for (competitor, platform), moment in sorted(newest.items()):
        if now - moment > timedelta(days=SOCIAL_STALE_DAYS):
            problems.append(f"- **Stale social feed:** {names.get(competitor, competitor)} · {platform} — newest post {moment.date()} ({(now - moment).days} days ago)")

    ai = data.get("ai_health") or {}
    if ai.get("status") == "failing":
        first = (ai.get("errors") or [{}])[0]
        problems.append(f"- **AI failing:** {ai.get('error_count')} error(s), e.g. {first.get('kind')}: {str(first.get('error'))[:200]}")

    verification = data.get("verification_summary") or {}
    if verification.get("total"):
        notes.append(f"- Offer-page verification: {verification.get('last_check_ok')} ok · {verification.get('last_check_failed')} could not verify · {verification.get('stale_over_24h')} not checked in 24h")

    size = Path(data_path).stat().st_size
    compact = len(json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))
    if compact >= SIZE_WARN_BYTES:
        problems.append(f"- **Dataset size:** compact data.json is {compact / 1048576:.1f} MiB (Cloudflare limit 25 MiB per file).")
    notes.append(f"- data.json: {size / 1048576:.1f} MiB committed, about {compact / 1048576:.1f} MiB before trimming for deploy")

    generated = data.get("generated_at")
    lines = ["<!-- monitor-health-alert -->", f"Generated: `{generated}`", ""]
    if problems:
        lines += [f"## {len(problems)} problem(s) need attention", *problems, ""]
    else:
        lines += ["## No problems detected", ""]
    if notes:
        lines += ["## Notes", *notes, ""]
    lines += ["This issue is updated by the monitor workflow and closed automatically when no problems remain."]
    Path(out_path).write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))
    output = os.environ.get("GITHUB_OUTPUT")
    if output:
        with open(output, "a", encoding="utf-8") as handle:
            handle.write(f"problems={len(problems)}\n")
    return 0


if __name__ == "__main__":
    if len(sys.argv) != 3:
        print(__doc__)
        raise SystemExit(2)
    raise SystemExit(main(sys.argv[1], sys.argv[2]))
