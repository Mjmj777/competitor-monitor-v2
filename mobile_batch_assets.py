"""Build a small mobile-scanner manifest from current source health and processed scan history."""
import json
from pathlib import Path
from mobile_batch import allowed_listing
root=Path(__file__).resolve().parent
data=json.loads((root/"data.json").read_text())
config=json.loads((root/"config.json").read_text())
sites=[]
for comp in config["competitors"]:
    site={"id":comp["id"],"name":comp["name_en"],"url":comp["offers_url"],"allowed":False}
    try:
        listing=allowed_listing(data,config,comp["id"],comp["offers_url"])
        site.update(allowed=True,patterns=listing.get("detail_link_patterns",[]))
    except ValueError: pass
    sites.append(site)
out=root/"cloudflare-site"/"mobile-sources.json"
out.parent.mkdir(parents=True,exist_ok=True)
out.write_text(json.dumps({"sites":sites,"history":data.get("mobile_scan_history",[])},ensure_ascii=False),encoding="utf-8")
