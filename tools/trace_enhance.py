"""Temporary diagnostic: run enhance.py and report which function drops a record id."""
import functools, inspect, os, runpy, sys
sys.path.insert(0, os.getcwd())
import enhance
TARGETS = [x for x in os.environ.get("CM_TRACE_ID", "").split(",") if x]
def present(data, target):
    try: return any(isinstance(i, dict) and i.get("id") == target for i in data.get("items", []))
    except Exception: return None
def wrap(name, fn):
    @functools.wraps(fn)
    def inner(*a, **k):
        data = next((x for x in list(a) + list(k.values()) if isinstance(x, dict) and isinstance(x.get("items"), list)), None)
        befores = {t: present(data, t) for t in TARGETS} if data is not None else {}
        out = fn(*a, **k)
        if data is not None:
            for TARGET in TARGETS:
                before, after = befores[TARGET], present(data, TARGET)
                if before and not after: print(f"[TRACE] {TARGET} removed by {name}", flush=True)
                if before is False and after: print(f"[TRACE] {TARGET} added by {name}", flush=True)
                if after and name in WATCH:
                    row = next(i for i in data["items"] if i.get("id") == TARGET)
                    print(f"[TRACE] after {name}: {TARGET[-8:]} title={row.get('title')!r} link={row.get('link')} type={row.get('content_type')} active={row.get('active')} dup={row.get('duplicate_candidate_id')} method={row.get('duplicate_match_method')} lang={enhance._page_language(row)} absorbed={[x.get('url') for x in row.get('absorbed_records') or []][-3:]}", flush=True)
        return out
    return inner
WATCH = {"consolidate_duplicates", "consolidate_review_duplicates", "verify_details", "rescan_needs_review", "apply_manual_deletions"}
for name, fn in list(vars(enhance).items()):
    if inspect.isfunction(fn) and fn.__module__ == "enhance" and name not in {"present"}:
        setattr(enhance, name, wrap(name, fn))
sys.argv = ["enhance.py"] + sys.argv[1:]
enhance.main() if hasattr(enhance, "main") else runpy.run_path("enhance.py", run_name="__main__")
