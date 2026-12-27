import sys,os
sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import enhance as E
from datetime import datetime,timezone,timedelta
def node(text,day):
    post={"source_type":"social","competitor_id":"stc-bank","title":text,"snippet":"","published_at":(datetime(2026,12,1,tzinfo=timezone.utc)+timedelta(days=day)).isoformat()}
    return {"post":post,"at":datetime.fromisoformat(post["published_at"]),"sig":E._social_signature(post)}
a=node("كل ساعة فرصة جديدة للفوز مع حساب مكسب افتح حسابك وفالك المكسب",5)
b=node("افتح حساب مكسب.. أودع 100 ريال أو أكثر.. ادخل السحب كل ساعة",12)
c=node("يمكن إشعار فوزك يوصلك الساعة الجاية افتح حساب مكسب وفالك المكسب",19)
assert E._same_promotion(a,b) and E._same_promotion(b,c), "weekly Maksab creatives must be one campaign"
plain=node("افتح حساب توفير جديد معنا",12)
assert not E._same_promotion(a,plain), "an account ad without a draw must not join the campaign"
print("social named campaign test OK")
