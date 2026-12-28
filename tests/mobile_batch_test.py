import copy,json,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from mobile_batch import apply_batch
from enhance import extract_dates_from_text, add_manual_new_items, status_for
from datetime import datetime,timezone
config=json.loads((Path(__file__).resolve().parents[1]/"config.json").read_text())
listing="https://d360.com/en/offers"
existing={"id":"old","competitor_id":"d360-bank","content_type":"campaign","title":"Existing offer","link":listing+"/existing","end_date":None}
conflict={"id":"conflict","competitor_id":"d360-bank","content_type":"campaign","title":"Conflict offer","link":listing+"/conflict","end_date":"2027-01-01T00:00:00+00:00"}
data={"items":[existing,conflict],"source_status":[{"competitor_id":"d360-bank","source_type":"website","url":listing,"success":True,"item_count":10}]}
def card(title,slug,summary): return {"title":title,"url":listing+"/"+slug,"summary":summary}
payload={"action":"capture_mobile_batch","item_ids":["new:mobile-batch"],"capture_public":True,"competitor_id":"d360-bank","official_source_url":listing,"offers":[
  card("Existing offer","existing","Valid until 31 December 2027."),
  card("Conflict offer","conflict","Valid until 31 December 2027."),
  card("New cashback promotion","new","Get 10% cashback. Valid until 31 December 2027."),
  card("New cashback promotion","new","Get 10% cashback."),
  card("Read more","generic","Generic text."),
  card("No campaign","not-promo","Read the general information."),
]}
o={"items":{},"new_items":[]}
def run(p=payload,d=data,rid="req"):return apply_batch(p,d,o,config,"admin",rid,"2026-12-28T00:00:00+00:00",extract_dates_from_text)
res=run()
assert (res["added"],res["expiry_added"],res["duplicates"],res["skipped"],res["conflicts"])==(1,1,2,2,1),res
assert o["items"]["old"]["end_date"].startswith("2027-12-31")
assert "conflict" not in o["items"]
assert run()==res and len(o["new_items"])==1
assert run(rid="another")["added"]==0
assert len(o["new_items"])==1
for status in ({"success":False},{"paused_reason":"robots_disallow"},{"item_count":0}):
    blocked=copy.deepcopy(data);blocked["source_status"][0].update(status)
    try:run(d=blocked,rid="blocked")
    except ValueError:pass
    else:raise AssertionError("Blocked source accepted")
for bad in ({"capture_public":False},{"official_source_url":"https://evil.example/offers"},{"offers":[]}, {"competitor_id":"barq"}):
    try:run(p={**payload,**bad},rid="invalid")
    except ValueError:pass
    else:raise AssertionError("Invalid batch accepted")
result=copy.deepcopy(data);add_manual_new_items(result,o)
new=result["items"][-1]
assert new["review_decision"]=="capture_mobile_batch" and new["review_approved"] and not new["review_required"]
assert new["end_date"].startswith("2027-12-31")
print("Mobile auto-batch: deduplication, expiry, idempotence, restricted sources passed")
