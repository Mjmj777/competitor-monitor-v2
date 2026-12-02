"""Semantic validation of generated competitor-monitor data after monitor.py + enhance.py."""
from __future__ import annotations
import json, re, sys, unicodedata
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlsplit, parse_qsl, urlencode

from enhance import is_winner_announcement

BASE=Path(__file__).resolve().parent
DATA=BASE/'data.json'; CONFIG=BASE/'config.json'
errors=[]; warnings=[]
def fail(x): errors.append(x)
def warn(x): warnings.append(x)

SOCIAL_HOSTS=("instagram.com","facebook.com","m.facebook.com","x.com","twitter.com","tiktok.com")
DIAC=re.compile(r"[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed]")
STOP={"offer","offers","campaign","campaigns","promotion","promotions","promo","deal","deals","عرض","عروض","حملة","حملات"}
LOGIN_MARKERS=("sign in to access the monitoring dashboard","instagram تسجيل الدخول","instagram log in","log into instagram","instagram from meta","meta verified","تحميل جهات الاتصال وغير المستخدمين")

def norm_title(v):
    s=unicodedata.normalize('NFKC',str(v or '')).casefold().replace('ـ','');s=DIAC.sub('',s)
    s=re.sub(r'[^\w%]+',' ',s,flags=re.UNICODE)
    return ' '.join(x for x in s.split() if x not in STOP)

def is_social(v):
    if not v:return False
    try:
        h=(urlsplit(str(v)).hostname or '').casefold().removeprefix('www.')
        return any(h==x or h.endswith('.'+x) for x in SOCIAL_HOSTS)
    except Exception:return False

def social_id(v):
    if not v:return ''
    try:
        p=urlsplit(str(v).strip());h=(p.hostname or '').casefold().removeprefix('www.')
        if h=='twitter.com':h='x.com'
        if h=='m.facebook.com':h='facebook.com'
        path=re.sub(r'/{2,}','/',p.path or '/').rstrip('/').casefold() or '/'
        # Keep validation identity exactly aligned with enhance.py. Instagram commonly
        # exposes the same post both as /p/<id> and /<account>/p/<id>; those are one post,
        # not two. X/Twitter aliases and TikTok account paths need the same treatment.
        if h=='instagram.com' or h.endswith('.instagram.com'):
            match=re.search(r'/(?:[^/]+/)?(p|reel|reels|tv)/([^/?#]+)',path,re.I)
            if match:return f"instagram.com/{match.group(1).casefold()}/{match.group(2).casefold()}"
        if h=='x.com' or h.endswith('.x.com'):
            match=re.search(r'/status/(\d+)',path,re.I)
            if match:return f"x.com/status/{match.group(1)}"
        if h=='tiktok.com' or h.endswith('.tiktok.com'):
            match=re.search(r'/video/(\d+)',path,re.I)
            if match:return f"tiktok.com/video/{match.group(1)}"
        return h+path
    except Exception:return str(v).strip().casefold().rstrip('/')

def url_id(v):
    if not v:return ''
    try:
        p=urlsplit(str(v).strip());h=(p.hostname or '').casefold().removeprefix('www.')
        path=re.sub(r'/{2,}','/',p.path or '/').rstrip('/').casefold() or '/';path=re.sub(r'^/(?:ar|en)(?=/)','',path)
        q=urlencode(sorted((k.casefold(),val) for k,val in parse_qsl(p.query,keep_blank_values=True) if not k.casefold().startswith('utm_')))
        return h+path+('?'+q if q else '')
    except Exception:return str(v).strip().casefold().rstrip('/')

def specific_social(v):
    if not is_social(v):return False
    p=urlsplit(str(v));h=(p.hostname or '').casefold();path=(p.path or '').casefold()
    if 'instagram.com' in h:return bool(re.search(r'/(?:p|reel|reels|tv)/[^/]+',path))
    if 'x.com' in h or 'twitter.com' in h:return '/status/' in path
    if 'tiktok.com' in h:return '/video/' in path
    if 'facebook.com' in h:return any(x in path for x in ('/posts/','/videos/','/reel/','/share/','/photo','/permalink')) or 'story.php' in str(v).casefold()
    return False

def generic_competitor_source_url(v, competitor_id, config):
    if not v or not competitor_id:return False
    ident=url_id(v)
    for comp in config.get('competitors',[]):
        if comp.get('id')!=competitor_id:continue
        vals=[comp.get('website'),comp.get('offers_url')]+[src.get('url') for src in comp.get('website_sources',[]) if src.get('url')]
        return any(url_id(x)==ident for x in vals if x)
    return False

try:data=json.loads(DATA.read_text(encoding='utf-8'));config=json.loads(CONFIG.read_text(encoding='utf-8'))
except Exception as exc:
    print('POST-FLIGHT FAILED\n - Cannot load data/config:',exc);raise SystemExit(1)

items=data.get('items',[]);byid={i.get('id'):i for i in items};valid_comp={c.get('id') for c in config.get('competitors',[])}
scan=data.get('full_review_scan') or {}
actual_review=sum(i.get('active') is not False and i.get('review_required') for i in items)
if not scan.get('completed_at'):fail('Full Needs Review reconciliation summary is missing')
if int(scan.get('review_after',-1))!=actual_review:fail(f'Full review summary reports {scan.get("review_after")}, actual queue is {actual_review}')
# Promotional intake (recent unlinked promotional posts) is the one expected source of new review rows.
if int(scan.get('review_before',0))+int(scan.get('promotional_intake',0))<actual_review:fail('Full review reconciliation increased the Needs Review queue unexpectedly')
routine_reasons={'social_campaign_match_uncertain','social_post_cannot_create_campaign','ai_needs_review','new_social_campaign_needs_review','potential_merchant_offer_unmatched'}
for row in items:
    if row.get('content_type')=='awareness' and routine_reasons&set(row.get('review_reasons') or []):
        fail(f"{row.get('id')}: awareness content retained a promotional review reason")
# Every configured discovery source should have a status row after monitor execution.
generated_at=datetime.fromisoformat(str(data.get('generated_at') or '1970-01-01T00:00:00+00:00').replace('Z','+00:00'))
if generated_at.tzinfo is None:generated_at=generated_at.replace(tzinfo=timezone.utc)
expected=set()
for c in config.get('competitors',[]):
    for s in c.get('website_sources',[]):
        introduced=s.get('introduced_at')
        if introduced:
            introduced_at=datetime.fromisoformat(str(introduced).replace('Z','+00:00'))
            if introduced_at.tzinfo is None:introduced_at=introduced_at.replace(tzinfo=timezone.utc)
            # A package may introduce a new source after its bundled last-known-good data.
            # The very first monitor run must create the status; subsequent runs are strict.
            if generated_at < introduced_at:continue
        expected.add(f"website:{c['id']}:{s['id']}")
expected |= {f"social:{c['id']}:{p}" for c in config.get('competitors',[]) for p in c.get('social_feeds',{})}
actual={s.get('source_key') for s in data.get('source_status',[])}
missing=sorted(expected-actual)
if missing:fail('Missing discovery source status rows: '+', '.join(missing))

seen_title={};seen_url={}
for i in items:
    iid=i.get('id') or '<no-id>';comp=i.get('competitor_id');ctype=i.get('content_type')
    if comp not in valid_comp:fail(f'{iid}: unknown competitor_id {comp}')
    if comp in {'mobily-pay','tiqmo'}:
        rendered=' '.join(str(i.get(field) or '') for field in ('title','summary','snippet','evidence_snapshot'))
        if 'Ø' in rendered or 'Ù' in rendered or '\ufffd' in rendered:
            fail(f'{iid}: official offer text contains mojibake')
    if i.get('source_type')=='social' and ctype in {'campaign','merchant_offer'}:fail(f'{iid}: social item promoted to counted {ctype}')
    # Legacy builds labelled any mention of a recurring winner as a result
    # announcement. Validate the current text, not the stale role alone, so campaign
    # mechanics such as "one winner every week" do not block the entire deployment.
    if i.get('post_role')=='winner_announcement' and is_winner_announcement(i) and not i.get('campaign_id') and ctype!='review':
        fail(f'{iid}: unlinked winner announcement must be Needs Review')
    cid=i.get('campaign_id')
    if cid:
        target=byid.get(cid)
        if not target:fail(f'{iid}: campaign_id points to missing record {cid}')
        elif target.get('competitor_id')!=comp:fail(f'{iid}: cross-competitor campaign link to {cid}')

    ev=' '.join(str(i.get(f) or '') for f in ('evidence_snapshot','summary','snippet')).casefold()
    if any(x in ev for x in LOGIN_MARKERS):fail(f'{iid}: login/navigation shell stored as evidence')

    if ctype in {'campaign','merchant_offer'}:
        if i.get('source_type')=='website' and i.get('official_discovery') and not i.get('review_approved'):
            sv=(i.get('source_verification') or {}).get('status')
            seen=None
            try:seen=datetime.fromisoformat(str(i.get('last_seen') or '').replace('Z','+00:00'))
            except Exception:pass
            if seen is not None and seen.tzinfo is None:seen=seen.replace(tzinfo=timezone.utc)
            listing_merchant=(
                comp=='barq' and ctype=='merchant_offer' and i.get('verified') is True
                and i.get('classification_method')=='verified_official_listing_merchant_v1'
                and seen is not None and seen>=datetime.now(timezone.utc)-timedelta(days=3)
                and bool(i.get('start_date')) and bool(re.search(r'(?:^|\s)[x×](?:\s|$)',str(i.get('title') or ''),re.I))
                and bool(re.search(r'\bbarq\b|برق',str(i.get('title') or ''),re.I))
            )
            if sv!='verified_website' and not listing_merchant:fail(f'{iid}: auto-registered official website item is not verified')
            if (i.get('source_verification') or {}).get('verification_method')=='official_website_modal' and not i.get('source_locator'):
                fail(f'{iid}: modal-verified item is missing its source locator')
        if i.get('review_approved') and not all(i.get(field) for field in ('reviewed_by','reviewed_at','review_request_id')):
            fail(f'{iid}: Admin-approved record is missing audit metadata')
        end=i.get('end_date')
        if end:
            try:
                d=datetime.fromisoformat(str(end).replace('Z','+00:00'))
                if d.tzinfo is None:d=d.replace(tzinfo=timezone.utc)
                if d.date()<datetime.now(timezone.utc).date() and i.get('active') is not False:
                    fail(f'{iid}: expired offer is still active')
            except Exception:pass
        # Hard duplicate check within same competitor + record type.
        tk=norm_title(i.get('title'))
        if tk:
            k=(comp,ctype,tk)
            if k in seen_title:fail(f'{iid}: duplicate title with {seen_title[k]} ({i.get("title")})')
            seen_title[k]=iid
        modal_source=(i.get('source_verification') or {}).get('verification_method')=='official_website_modal' and bool(i.get('source_locator'))
        for u in (i.get('official_campaign_page_url'),i.get('primary_official_source_url'),i.get('link')):
            if not u or is_social(u) or modal_source or generic_competitor_source_url(u,comp,config):continue
            ident=url_id(u);k=(comp,ctype,ident)
            if ident and k in seen_url and seen_url[k]!=iid:fail(f'{iid}: duplicate official URL with {seen_url[k]}')
            if ident:seen_url[k]=iid

        # Campaign media must be proven to come from the same official detail page.
        m=i.get('media') or {}
        if m:
            official=i.get('official_campaign_page_url') or i.get('primary_official_source_url')
            if m.get('source_type')!='official_website' or not m.get('source_url') or not official or is_social(m.get('source_url')) or url_id(m.get('source_url'))!=url_id(official):
                fail(f'{iid}: campaign media has invalid/unproven provenance')

        # Social analytics must include all approved/master links and all linked RSS posts exactly once.
        unique={};master_ids=set()
        for platform,raw in (i.get('social_links') or {}).items():
            vals=raw if isinstance(raw,list) else [raw]
            for u in vals:
                if not u:continue
                if not specific_social(u):
                    warn(f'{iid}: {platform} link is not a specific social post: {u}')
                    continue
                ident=social_id(u)
                if ident:master_ids.add(ident);unique[ident]=platform
        for p in i.get('linked_posts') or []:
            u=p.get('link')
            if not specific_social(u):
                if u:warn(f'{iid}: linked post is not a specific social post: {u}')
                continue
            ident=social_id(u)
            if ident:unique[ident]=p.get('platform') or unique.get(ident)
        total=len(unique);reported=int(i.get('social_posts_total') or 0)
        counts=i.get('social_post_counts') or {};countsum=sum(int(counts.get(p,0) or 0) for p in ('instagram','x','facebook','tiktok'))
        platform_count=sum(int(counts.get(p,0) or 0)>0 for p in ('instagram','x','facebook','tiktok'))
        if master_ids and reported==0:fail(f'{iid}: has {len(master_ids)} approved social link(s) but social_posts_total is 0')
        if reported!=total:fail(f'{iid}: social_posts_total={reported}, expected unique links/posts={total}')
        if countsum!=reported:fail(f'{iid}: social platform counts sum to {countsum}, total is {reported}')
        if int(i.get('social_platform_count') or 0)!=platform_count:fail(f'{iid}: social_platform_count is inconsistent')

# ---------------------------------------------------------------------------
# Collection-integrity guards (added after the 2026-12 audit: these defects all
# passed the checks above).
# ---------------------------------------------------------------------------
def _parse_ts(v):
    try:
        t=datetime.fromisoformat(str(v).replace('Z','+00:00'))
        return t if t.tzinfo else t.replace(tzinfo=timezone.utc)
    except Exception:return None

STATE=BASE/'state.json'
try:state_payload=json.loads(STATE.read_text(encoding='utf-8')) if STATE.exists() else {}
except Exception:state_payload={}
state_rows=state_payload.get('items') or {}
state_rows=list(state_rows.values()) if isinstance(state_rows,dict) else list(state_rows)
run_stamp=_parse_ts(state_payload.get('updated_at'))

def _seen_this_run(row):
    seen=_parse_ts(row.get('last_seen'))
    return bool(run_stamp and seen and abs((run_stamp-seen).total_seconds())<=120)

# 1) Card contamination: an offer scraped in this run must not carry other offers' titles.
fresh_web=[i for i in items if i.get('source_type')=='website' and i.get('official_discovery') and _seen_this_run(i)]
titles_by_comp={}
for i in items:
    if i.get('source_type')=='website' and i.get('official_discovery'):
        t=str(i.get('title') or '').strip()
        if len(t)>=12:titles_by_comp.setdefault(i.get('competitor_id'),set()).add(t)
contaminated=[]
for i in fresh_web:
    snippet=str(i.get('snippet') or '')
    others=[t for t in titles_by_comp.get(i.get('competitor_id'),()) if t!=i.get('title') and t in snippet]
    if len(others)>=2:contaminated.append(i)
if contaminated:
    fail(f"{len(contaminated)} offer(s) scraped this run contain other offers' titles in their snippet (listing card scope is broken), e.g. {contaminated[0].get('id')}")

# 2) No official page scraped in this run may disappear without a same-URL record.
def _slug(u):
    path=(urlsplit(str(u or '')).path or '').rstrip('/')
    return re.sub(r'\.(?:html?|aspx|php)$','',path.rsplit('/',1)[-1].casefold())

represented=set()
for i in items:
    primaries=[i.get(f) for f in ('link','official_campaign_page_url','primary_official_source_url') if i.get(f)]
    for u in primaries:represented.add(url_id(u))
    # An alternate URL counts only when it is the same offer (language twin); a record
    # that absorbed unrelated offers' URLs must not make those offers look represented.
    primary_slugs={_slug(u) for u in primaries}
    for u in i.get('alternate_official_source_urls') or []:
        if _slug(u) in primary_slugs:represented.add(url_id(u))
    for a in i.get('absorbed_records') or []:
        if isinstance(a,dict) and a.get('url'):represented.add(url_id(a['url']))
lost=[]
for row in state_rows:
    if row.get('source_type')!='website' or row.get('active') is False or not _seen_this_run(row):continue
    u=row.get('official_campaign_page_url') or row.get('link')
    if u and row.get('id') not in byid and url_id(u) not in represented:lost.append(row)
if lost:
    fail(f"{len(lost)} official page(s) scraped this run are missing from data.json with no same-URL record, e.g. {lost[0].get('title')!r} {lost[0].get('link')}")

# 3) A listing that yields zero offers must not be reported as healthy.
for st in data.get('source_status',[]):
    if st.get('source_type')=='website' and st.get('success') and int(st.get('item_count') or 0)==0 and 'cashback-terms' not in str(st.get('source_key')):
        fail(f"{st.get('source_key')}: reported success with 0 offers")

# 4) Warning: most dated offers of one competitor sharing one end date suggests a parsing error.
from collections import Counter as _Counter
for comp in valid_comp:
    ends=[str(i.get('end_date'))[:10] for i in items if i.get('competitor_id')==comp and i.get('source_type')=='website' and i.get('active') is not False and i.get('end_date')]
    if len(ends)>=8:
        date,count=_Counter(ends).most_common(1)[0]
        if count/len(ends)>=0.6:warn(f"{comp}: {count}/{len(ends)} active website offers share end date {date}; check listing date extraction")

if errors:
    print('POST-FLIGHT FAILED')
    for x in errors:print(' -',x)
    if warnings:
        print('WARNINGS')
        for x in warnings[:20]:print(' -',x)
    sys.exit(1)
print(f'POST-FLIGHT OK: {len(items)} records; no duplicate counted offers, cross-company links, social-count mismatches, login-shell evidence, or unproven campaign media.')
if warnings:
    print(f'POST-FLIGHT WARNINGS: {len(warnings)}')
    for x in warnings[:20]:print(' -',x)
