"""Auto-import admin-initiated public offer card batches from healthy, permitted sources.

No network requests, hidden data or automated navigation. The source's scheduled
monitor status remains authoritative for access restrictions.
"""
from datetime import datetime, timezone
import hashlib
import re
import unicodedata
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode, unquote
from mobile_capture import public_source

LIMIT = 80
PROMO = re.compile(r"\b(?:cash\s?back|discount|offer|free|reward|win|save|promo|off|voucher)\b|\d\s*%|خصم|استرداد|عرض|مجان[ًاا]|اربح|كاش\s?باك|قسيمة", re.I)
GENERIC = {"offer", "offers", "all offers", "learn more", "read more", "view details",
           "details", "terms and conditions", "عرض", "العروض", "عروض", "اعرف المزيد", "المزيد", "التفاصيل"}
BLOCK = re.compile(r"sign in|log in|password|one.time password|access denied|verify your identity|captcha|كلمة المرور|تسجيل الدخول|رمز التحقق", re.I)


_AR_MONTHS={"يناير":1,"فبراير":2,"مارس":3,"أبريل":4,"ابريل":4,"مايو":5,"يونيو":6,"يوليو":7,"أغسطس":8,"اغسطس":8,"سبتمبر":9,"أكتوبر":10,"اكتوبر":10,"نوفمبر":11,"ديسمبر":12}
_EN_MONTHS={m:i+1 for i,m in enumerate("january february march april may june july august september october november december".split())}
_LISTING_END=re.compile(
    r"(?:حتى|until(?:\s+the\s+end\s+of)?|ends?(?:\s+on)?|valid\s+(?:until|till|through))\s+"
    r"(?:(?P<am>[\u0621-\u064a]+)\s+(?P<ad>\d{1,2})\s*,?\s*(?P<ay>20\d{2})"
    r"|(?P<em>[A-Za-z]+)\s+(?P<ed>\d{1,2})(?:st|nd|rd|th)?\s*,?\s*(?P<ey>20\d{2}))", re.I)

def listing_end(text):
    """Explicit full-year end date written on an official listing card or offer page ('حتى ديسمبر 31, 2026')."""
    found=None
    for m in _LISTING_END.finditer(unicodedata.normalize("NFKC",str(text or ""))):
        month=_AR_MONTHS.get(m.group("am")) if m.group("am") else _EN_MONTHS.get((m.group("em") or "").lower())
        day=int(m.group("ad") or m.group("ed") or 0);year=int(m.group("ay") or m.group("ey") or 0)
        try:
            if month: found=datetime(year,month,day,tzinfo=timezone.utc).strftime("%Y-%m-%dT00:00:00+00:00"),m.group(0)
        except ValueError: pass
    return found

def _host(value):
    try: return (urlsplit(str(value or "")).hostname or "").casefold().removeprefix("www.")
    except ValueError: return ""

def key_title(value):
    s = unicodedata.normalize("NFKC", str(value or "")).casefold().replace("ـ", "")
    s = re.sub(r"[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed]", "", s)
    return " ".join(x for x in re.sub(r"[^\w%]+", " ", s).split() if x not in {"offer","offers","campaign","campaigns","promotion","promotions","promo","deal","deals","عرض","عروض","حملة","حملات"})

def identity(value):
    try:
        u = urlsplit(str(value or ""))
        if not u.hostname: return ""
        path = re.sub(r"^/(?:ar|en)(?=/)", "", unquote(u.path).rstrip("/").casefold())
        q = sorted((k.casefold(), v) for k,v in parse_qsl(u.query) if k.casefold() == "id")
        return u.hostname.casefold().removeprefix("www.") + path + ("?" + urlencode(q) if q else "")
    except ValueError:
        return ""

def detail_url(comp, raw):
    url = public_source(comp, raw)
    # A Mobily offer ID is a public content locator, unlike arbitrary query data.
    if comp == "mobily-pay" and re.search(r"/offer-details\.html$", urlsplit(url).path, re.I):
        ids = [v for k,v in parse_qsl(urlsplit(raw).query) if k == "id" and re.fullmatch(r"offer-[a-zA-Z0-9-]{1,45}",v)]
        if len(ids) != 1: raise ValueError("Unclear Mobily offer ID")
        url += "?" + urlencode({"id": ids[0]})
    return url

def allowed_listing(data, config, comp, source):
    candidate = public_source(comp, source)
    info = next((c for c in config.get("competitors", []) if c.get("id") == comp), {})
    listing = next((s for s in info.get("website_sources", []) if s.get("id") == "offers" and identity(s.get("url")) == identity(candidate)), None)
    if not listing: raise ValueError("Open the configured public offers listing")
    # Fail closed for blocked/failed/unknown sources; this is not a route around robots or access denials.
    # manual_capture listings are ones the scheduled monitor may not read (robots/edge block/timeouts).
    # They are still only accepted from the admin's own Safari page view of the configured listing:
    # no fetching, no scheduling, no navigation; the scanner reads what the person already sees.
    if listing.get("manual_capture") is True: return listing
    checks = [r for r in data.get("source_status", []) if r.get("source_type") == "website" and r.get("competitor_id") == comp and identity(r.get("url")) == identity(candidate)]
    if not checks or any(r.get("paused_reason") or r.get("success") is not True or not r.get("item_count") or r.get("error") for r in checks):
        raise ValueError("Source is paused, unavailable, or not confirmed healthy; batch capture is disabled")
    return listing

def category_for(text):
    if re.search(r"remittance|international transfer|transfer (?:money|to)|تحويل دولي|حوال[ةات]|تحويل الأموال", text, re.I): return "remittance"
    if re.search(r"musaned|مساند", text, re.I): return "musaned"
    if re.search(r"\bsadad\b|سداد", text, re.I): return "sadad"
    if re.search(r"discount|%\s*off|خصم|promo code|كود الخصم",text,re.I): return "merchant"
    if re.search(r"cash\s?back|استرداد|كاش\s?باك|card|بطاقة",text,re.I): return "card"
    return "other"

def apply_batch(payload, data, overrides, config, reviewer, request_id, stamp, dates):
    if payload.get("capture_public") is not True or payload.get("item_ids") != ["new:mobile-batch"]: raise ValueError("Public batch confirmation required")
    comp = payload.get("competitor_id")
    listing = allowed_listing(data, config, comp, payload.get("official_source_url"))
    cards = payload.get("offers")
    if not isinstance(cards,list) or not 1 <= len(cards) <= LIMIT: raise ValueError("Invalid batch size")
    history = overrides.setdefault("mobile_scan_history", [])
    previous = next((r for r in history if r.get("request_id") == request_id), None)
    if previous: return previous
    result = {"request_id":request_id,"competitor_id":comp,"at":stamp,"discovered":len(cards),"added":0,"duplicates":0,"expiry_added":0,"links_added":0,"skipped":0,"conflicts":0,"reasons":{}}
    def skip(reason):
        result["skipped"] += 1
        result["reasons"][reason] = result["reasons"].get(reason,0)+1
    rows = [r for r in data.get("items", []) if r.get("competitor_id")==comp]
    new = overrides.setdefault("new_items", [])
    existing_ids = {r.get("id") for r in rows}
    rows += [r for r in new if r.get("competitor_id")==comp and r.get("id") not in existing_ids]
    patches = overrides.setdefault("items", {})
    tombs = [p for p in patches.values() if p.get("deleted") and p.get("deleted_competitor_id")==comp]
    seen = set()
    for card in cards:
        if not isinstance(card,dict): skip("invalid_card"); continue
        title, summary = card.get("title"), card.get("summary")
        if not isinstance(title,str) or not isinstance(summary,str) or not 3<=len(title.strip())<=280 or not 3<=len(summary.strip())<=700:
            skip("invalid_text"); continue
        title, summary = (" ".join(s.split()) for s in (title,summary))
        tk = key_title(title)
        if not tk or title.casefold() in GENERIC or BLOCK.search(title+" "+summary):
            skip("unclear_card"); continue
        try: url=detail_url(comp,card.get("url"))
        except ValueError: skip("invalid_url"); continue
        idurl=identity(url); path=urlsplit(url).path + ("?"+urlsplit(url).query if urlsplit(url).query else "")
        if idurl==identity(listing["url"]) or not any(re.search(p,path,re.I) for p in listing.get("detail_link_patterns", [])) or re.search(r"/(?:privacy|terms|faq|login|contact)(?:[/.]|$)",path,re.I):
            skip("not_offer_link"); continue
        if idurl in seen: result["duplicates"]+=1; continue
        seen.add(idurl)
        if any(key_title(p.get("deleted_title"))==tk or identity(p.get("deleted_url"))==idurl for p in tombs):
            skip("previously_deleted"); continue
        matches=[]
        for row in rows:
            if row.get("merged_into") or patches.get(row.get("id"),{}).get("deleted"): continue
            urls = [identity(row.get(f)) for f in ("official_campaign_page_url","primary_official_source_url","link")]
            if idurl in urls or (row.get("content_type") in {"campaign","merchant_offer"} and key_title(row.get("title"))==tk):
                matches.append(row)
        counted = [r for r in matches if r.get("content_type") in {"campaign","merchant_offer"}]
        if len(counted)>1: skip("ambiguous_existing");continue
        # Use only explicit full-year expiry evidence scoped to this card.
        _, end, evidence = dates(title+" "+summary)
        if not evidence or not re.search(r"20\d{2}",str(evidence).translate(str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹","01234567890123456789"))): end=None
        if not end:
            found=listing_end(summary) or listing_end(title)
            if found: end=found[0]
        if counted:
            row=counted[0]; rid=row["id"]; patch=patches.get(rid,{})
            old=patch.get("end_date",row.get("end_date"))
            # Date updates need exact source identity, not just a matching title.
            exact=idurl in [identity(row.get(f)) for f in ("official_campaign_page_url","primary_official_source_url","link")]
            official_host=_host(listing["url"])
            has_official=any(_host(patch.get(f,row.get(f)))==official_host for f in ("official_campaign_page_url","primary_official_source_url"))
            if not exact and not has_official and len(matches)==1 and key_title(row.get("title"))==tk:
                # Same competitor + same normalized title on its own official listing: the official page becomes the reference.
                patches.setdefault(rid,{}).update(official_campaign_page_url=url,primary_official_source_url=url)
                result["links_added"]=result.get("links_added",0)+1; exact=True
            if end and old and str(old)[:10]!=end[:10]: result["conflicts"]+=1;result["duplicates"]+=1;continue
            if end and not old and exact and not row.get("ended_reason") and not ("end_date" in patch and patch["end_date"] is None):
                start=patch.get("start_date",row.get("start_date"))
                if start and str(start)[:10]>end[:10]: result["conflicts"]+=1;result["duplicates"]+=1;continue
                patches.setdefault(rid,{}).update(end_date=end,end_date_basis="explicit_mobile_listing",end_date_source_url=url,end_date_estimated=False,end_date_evidence_type="official_listing")
                result["expiry_added"]+=1
            else: result["duplicates"]+=1
            continue
        if matches: skip("existing_unconfirmed_evidence"); continue
        if not PROMO.search(title+" "+summary): skip("no_offer_evidence");continue
        category=category_for(title+" "+summary)
        rid="manual:mobile-batch:"+comp+":"+hashlib.sha256(idurl.encode()).hexdigest()[:24]
        row={"id":rid,"competitor_id":comp,"title":title,"summary":summary,
             "content_type":"merchant_offer" if category=="merchant" else "campaign","campaign_category":category,
             "official_campaign_page_url":url,"primary_official_source_url":url,"link":url,
             "end_date":end,"active":True,"review_approved":True,"review_required":False,
             "review_decision":"capture_mobile_batch","reviewed_by":reviewer,"reviewed_at":stamp,
             "review_request_id":request_id,"created_at":stamp}
        if end: row.update(end_date_basis="explicit_mobile_listing",end_date_source_url=url,end_date_estimated=False,end_date_evidence_type="official_listing")
        new.append(row); rows.append(row); result["added"]+=1
    history.append(result); overrides["mobile_scan_history"]=history[-100:]
    return result
