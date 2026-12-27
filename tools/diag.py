import time,json,requests,sys
from playwright.sync_api import sync_playwright
UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
def p(*a):print(*a,flush=True)
try:
    r=requests.get("https://ipinfo.io/json",timeout=15);j=r.json();p("RUNNER",j.get("ip"),j.get("country"),j.get("org"))
except Exception as e:p("ipinfo fail",e)
urls=["https://stcbank.com.sa/","https://www.stcbank.com.sa/en/offers","https://stcbank.com.sa/sitemap.xml",
"https://www.urpay.com.sa/en/all-offers","https://www.urpay.com.sa/","https://www.alinmapay.com.sa/Offers","https://tiqmo.com/en/offers",
"https://mobilypay.sa/en/offers.html","https://www.google.com/"]
for u in urls:
    for lab,h in(("plainUA",{"User-Agent":UA}),("monitorUA",None)):
        if h is None:
            try:
                import monitor;h={"User-Agent":getattr(monitor,"USER_AGENT",UA)}
            except Exception:h={"User-Agent":UA}
        t=time.time()
        try:
            r=requests.get(u,headers=h,timeout=(15,25));p("REQ",lab,u,r.status_code,len(r.text),round(time.time()-t,1),"server="+r.headers.get("server","-"),"|",r.text[:120].replace("\n"," "))
        except Exception as e:p("REQ",lab,u,"ERR",type(e).__name__,round(time.time()-t,1))
with sync_playwright() as pw:
    b=pw.chromium.launch()
    for u in["https://www.alinmapay.com.sa/Offers","https://tiqmo.com/en/offers","https://www.stcbank.com.sa/en/offers","https://www.urpay.com.sa/en/all-offers"]:
        pg=b.new_page(user_agent=UA);t=time.time()
        try:
            resp=pg.goto(u,wait_until="domcontentloaded",timeout=40000);pg.wait_for_timeout(6000)
            txt=pg.inner_text("body")
            p("PW",u,resp.status if resp else None,round(time.time()-t,1),"title="+pg.title(),"len",len(txt),"|",txt[:400].replace("\n"," / "))
            p("PW buttons",[x.strip() for x in pg.locator("a,button").all_inner_texts()[:0]], "learnmore:",pg.get_by_text("learn more",exact=False).count(),"cards a:",pg.locator("a").count())
        except Exception as e:p("PW",u,"ERR",type(e).__name__,str(e)[:150])
        pg.close()
    b.close()
