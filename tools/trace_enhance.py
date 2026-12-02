"""Temporary diagnostic: run enhance.py and report which function drops a record id."""
import functools, inspect, os, runpy, sys
sys.path.insert(0, os.getcwd())
import enhance
TARGET = os.environ.get("CM_TRACE_ID", "")
def present(data):
    try: return any(isinstance(i, dict) and i.get("id") == TARGET for i in data.get("items", []))
    except Exception: return None
def wrap(name, fn):
    @functools.wraps(fn)
    def inner(*a, **k):
        data = next((x for x in list(a) + list(k.values()) if isinstance(x, dict) and isinstance(x.get("items"), list)), None)
        before = present(data) if data is not None else None
        out = fn(*a, **k)
        if data is not None:
            after = present(data)
            if before and not after: print(f"[TRACE] {TARGET} removed by {name}", flush=True)
            if before is False and after: print(f"[TRACE] {TARGET} added by {name}", flush=True)
            if after:
                row = next(i for i in data["items"] if i.get("id") == TARGET)
                print(f"[TRACE] after {name}: type={row.get('content_type')} active={row.get('active')} merged_into={row.get('merged_into')} dup={row.get('duplicate_candidate_id')}", flush=True) if name in WATCH else None
        return out
    return inner
WATCH = {"consolidate_duplicates", "consolidate_review_duplicates", "verify_details", "rescan_needs_review", "apply_manual_deletions"}
for name, fn in list(vars(enhance).items()):
    if inspect.isfunction(fn) and fn.__module__ == "enhance" and name not in {"present"}:
        setattr(enhance, name, wrap(name, fn))
sys.argv = ["enhance.py"] + sys.argv[1:]
enhance.main() if hasattr(enhance, "main") else runpy.run_path("enhance.py", run_name="__main__")
