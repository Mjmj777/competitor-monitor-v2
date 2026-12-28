"""Compare a baseline data.json with a shadow-run data.json and write a Markdown report.

Usage: python tools/shadow_report.py BASELINE_DATA.json SHADOW_DATA.json REPORT.md
Read-only: it never modifies either dataset.
"""
from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path


def load(path: str) -> dict:
    return json.loads(Path(path).read_text(encoding="utf-8"))


def active(row: dict) -> bool:
    return row.get("active") is not False


def counted(rows: list[dict], kind: str) -> list[dict]:
    return [r for r in rows if r.get("content_type") == kind and active(r)]


def table(headers: list[str], rows: list[list]) -> str:
    out = ["| " + " | ".join(headers) + " |", "|" + "---|" * len(headers)]
    out += ["| " + " | ".join(str(c).replace("|", "/") for c in row) + " |" for row in rows]
    return "\n".join(out)


def main(baseline_path: str, shadow_path: str, report_path: str) -> int:
    before, after = load(baseline_path), load(shadow_path)
    b_items, a_items = before.get("items", []), after.get("items", [])
    b_by, a_by = {r["id"]: r for r in b_items}, {r["id"]: r for r in a_items}
    comps = sorted({r.get("competitor_id") for r in b_items + a_items if r.get("competitor_id")})
    lines = ["# Shadow run comparison", "",
             f"- Baseline generated: `{before.get('generated_at')}`",
             f"- Shadow generated: `{after.get('generated_at')}`", ""]

    # Headline KPIs
    def kpis(d: dict) -> dict:
        items = d.get("items", [])
        st = d.get("stats", {})
        return {
            "Active campaigns": len(counted(items, "campaign")),
            "Merchant offers": len(counted(items, "merchant_offer")),
            "Remittance campaigns": sum(r.get("campaign_category") == "remittance" for r in counted(items, "campaign")),
            "Needs Review queue": sum(bool(active(r) and r.get("review_required")) for r in items),
            "Total records": len(items),
            "Healthy sources": st.get("healthy_sources"),
            "Failed sources": st.get("failed_sources"),
            "Paused sources (robots/blocked)": st.get("paused_sources", "n/a"),
        }
    kb, ka = kpis(before), kpis(after)
    lines += ["## Headline numbers", table(["Metric", "Baseline", "Shadow"], [[k, kb[k], ka[k]] for k in kb]), ""]

    # Per competitor
    rows = []
    for c in comps:
        rows.append([c,
                     len([r for r in counted(b_items, "campaign") if r.get("competitor_id") == c]),
                     len([r for r in counted(a_items, "campaign") if r.get("competitor_id") == c]),
                     len([r for r in counted(b_items, "merchant_offer") if r.get("competitor_id") == c]),
                     len([r for r in counted(a_items, "merchant_offer") if r.get("competitor_id") == c]),
                     sum(bool(active(r) and r.get("review_required")) for r in b_items if r.get("competitor_id") == c),
                     sum(bool(active(r) and r.get("review_required")) for r in a_items if r.get("competitor_id") == c)])
    lines += ["## Per competitor", table(["Competitor", "Campaigns before", "after", "Merchant before", "after", "Review before", "after"], rows), ""]

    # Official website records present after but not before (restored or newly discovered)
    added = [a_by[i] for i in a_by.keys() - b_by.keys() if a_by[i].get("source_type") == "website"]
    removed = [b_by[i] for i in b_by.keys() - a_by.keys() if b_by[i].get("source_type") == "website"]
    def listing(rows: list[dict], limit: int = 60) -> str:
        rows = sorted(rows, key=lambda r: (r.get("competitor_id") or "", r.get("title") or ""))
        return table(["Competitor", "Title", "Type", "End date", "Discovery", "URL"],
                     [[r.get("competitor_id"), (r.get("title") or "")[:70], r.get("content_type"), str(r.get("end_date") or "")[:10],
                       r.get("discovery_section") or "", r.get("link") or ""] for r in rows[:limit]]) + (f"\n\n…and {len(rows) - limit} more" if len(rows) > limit else "")
    lines += [f"## Official website records added ({len(added)})", listing(added) if added else "_None_", ""]
    lines += [f"## Official website records removed ({len(removed)})", listing(removed) if removed else "_None_", ""]

    # End-date concentration (contamination signal)
    rows = []
    for c in comps:
        def top(items: list[dict]) -> str:
            ends = [str(r.get("end_date"))[:10] for r in items if r.get("competitor_id") == c and r.get("source_type") == "website" and active(r) and r.get("end_date")]
            if not ends:
                return "—"
            date, n = Counter(ends).most_common(1)[0]
            return f"{date} ({n}/{len(ends)})"
        rows.append([c, top(b_items), top(a_items)])
    lines += ["## Most common end date among active website offers", table(["Competitor", "Baseline", "Shadow"], rows), ""]

    # End dates that changed on records present in both
    changed = []
    for i in a_by.keys() & b_by.keys():
        b, a = b_by[i], a_by[i]
        if b.get("source_type") == "website" and str(b.get("end_date"))[:10] != str(a.get("end_date"))[:10]:
            changed.append([a.get("competitor_id"), (a.get("title") or "")[:60], str(b.get("end_date"))[:10], str(a.get("end_date"))[:10]])
    lines += [f"## End dates changed ({len(changed)})", table(["Competitor", "Title", "Before", "After"], sorted(changed)[:60]) if changed else "_None_", ""]

    # Review reasons
    def reasons(items: list[dict]) -> Counter:
        return Counter(reason for r in items if active(r) and r.get("review_required") for reason in (r.get("review_reasons") or ["(none)"]))
    rb, ra = reasons(b_items), reasons(a_items)
    lines += ["## Needs Review reasons", table(["Reason", "Baseline", "Shadow"], [[k, rb.get(k, 0), ra.get(k, 0)] for k in sorted(rb.keys() | ra.keys())]), ""]

    # Social posts whose link target disappeared: show what they pointed to before.
    broken = [r for r in a_items if "linked_campaign_deleted" in (r.get("review_reasons") or [])]
    if broken:
        rows = []
        for r in broken[:20]:
            prev = b_by.get(r["id"], {})
            broken_target = r.get("broken_link_target") or {}
            target_id = broken_target.get("id") or prev.get("campaign_id") or prev.get("linked_campaign_id") or prev.get("suggested_campaign_id")
            target_before = b_by.get(target_id, {})
            target_after = a_by.get(target_id, {})
            rows.append([r.get("competitor_id"), (r.get("title") or "")[:50], target_id,
                         f"{target_before.get('content_type')} {str(target_before.get('title') or '')[:40]}",
                         f"{target_after.get('content_type') if target_after else 'MISSING'} {str(target_after.get('title') or '')[:40]} {broken_target.get('field', '')}",
                         ",".join(x.get("id", "")[:30] for x in (target_after.get("absorbed_records") or [])[:2]) if target_after else ""])
        lines += ["## Posts with linked_campaign_deleted", table(["Competitor", "Post", "Linked id (baseline)", "Target before", "Target after", "Absorbed"], rows), ""]

    # Source status
    bs = {s.get("source_key"): s for s in before.get("source_status", []) if s.get("source_type") in {"website", "sitemap"}}
    as_ = {s.get("source_key"): s for s in after.get("source_status", []) if s.get("source_type") in {"website", "sitemap"}}
    rows = []
    for k in sorted(bs.keys() | as_.keys()):
        b, a = bs.get(k, {}), as_.get(k, {})
        state = "paused" if a.get("paused_reason") else ("OK" if a.get("success") else "FAILED")
        rows.append([k, f"{'OK' if b.get('success') else 'FAILED' if b else '—'} {b.get('item_count', '')}", f"{state} {a.get('item_count', '')}", (a.get("error") or "")[:110]])
    lines += ["## Website and sitemap sources", table(["Source", "Baseline", "Shadow", "Shadow note"], rows), ""]

    v = after.get("verification_summary") or {}
    if v:
        lines += ["## Offer-page verification (shadow)", table(["Metric", "Value"], [[k, v[k]] for k in v if k not in {"by_competitor", "computed_at"}]), ""]
    dvs = after.get("detail_verification_stats") or {}
    if dvs:
        lines += ["Detail verification this run: " + json.dumps(dvs, ensure_ascii=False), ""]
    ai = after.get("ai_health")
    if ai:
        lines += [f"AI health: `{ai.get('status')}` · {ai.get('policy')}", ""]

    Path(report_path).write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines[:40]))
    return 0


if __name__ == "__main__":
    if len(sys.argv) != 4:
        print(__doc__)
        raise SystemExit(2)
    raise SystemExit(main(*sys.argv[1:]))
