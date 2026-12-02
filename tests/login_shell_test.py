"""The dashboard's own login page must never be stored as an official page."""
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
os.environ["CM_SKIP_NETWORK"] = "1"
import enhance  # noqa: E402

shell = {"title": "Competitor Intelligence Monitor", "summary": "Sign in to access the monitoring dashboard."}
assert enhance.is_own_login_shell(shell)
assert not enhance.is_own_login_shell({"title": "عرض مطعم نوتو", "summary": "يسري العرض من 1 فبراير 2026 إلى 4 يناير 2027"})
assert not enhance.is_own_login_shell(None)

state = {"detail_cache": {"detected:barq:x": {"success": True, "extracted": shell},
                          "detected:barq:y": {"success": True, "extracted": {"title": "ok", "summary": "real page"}}}}
data = {"items": []}
config = {"settings": {"max_detail_checks_per_run": 0}}
enhance.verify_details(data, state, config, {})
assert "detected:barq:x" not in state["detail_cache"] and "detected:barq:y" in state["detail_cache"]
print("Dashboard login page is purged from and rejected by detail verification")
