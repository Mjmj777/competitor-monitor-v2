import json,re,subprocess,sys,urllib.request,tempfile,os
AR_M={"يناير":1,"فبراير":2,"مارس":3,"أبريل":4,"ابريل":4,"مايو":5,"يونيو":6,"يوليو":7,"أغسطس":8,"اغسطس":8,"سبتمبر":9,"أكتوبر":10,"اكتوبر":10,"نوفمبر":11,"ديسمبر":12}
EN_M={m:i+1 for i,m in enumerate(["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"])}
def find_dates(t):
    out=[]
    tt=t.translate(str.maketrans("٠١٢٣٤٥٦٧٨٩","0123456789"))
    for m in re.finditer(r"(\d{1,2})\s*[/\-.]\s*(\d{1,2})\s*[/\-.]\s*(\d{2,4})",tt):out.append(m.group(0))
    for m in re.finditer(r"(\d{1,2})\s*(%s)\w*\s*(\d{4})?"%"|".join(AR_M),tt):out.append(m.group(0))
    for m in re.finditer(r"(\d{1,2})(?:st|nd|rd|th)?\s*(%s)[a-z]*\.?,?\s*(\d{4})?"%"|".join(EN_M),tt,re.I):out.append(m.group(0))
    for m in re.finditer(r"(%s)[a-z]*\.?\s*(\d{1,2})(?:st|nd|rd|th)?,?\s*(\d{4})?"%"|".join(EN_M),tt,re.I):out.append(m.group(0))
    return out
rows=json.load(open("tools/ocr_sample.json",encoding="utf-8"))
for r in rows:
    print("="*70);print(r["kind"],r["c"],r["src"],"| known end:",r["end"],"|",r["title"])
    try:
        req=urllib.request.Request(r["url"],headers={"User-Agent":"Mozilla/5.0"})
        data=urllib.request.urlopen(req,timeout=25).read()
    except Exception as e:
        print("  FETCH FAILED:",str(e)[:100]);continue
    p=tempfile.mktemp(suffix=".img");open(p,"wb").write(data)
    try:
        txt=subprocess.run(["tesseract",p,"-","-l","ara+eng","--psm","11"],capture_output=True,text=True,timeout=90).stdout
    except Exception as e:
        print("  OCR FAILED:",e);continue
    flat=re.sub(r"\s+"," ",txt).strip()
    print("  bytes:",len(data),"chars:",len(flat));print("  TEXT:",flat[:300]);print("  DATES FOUND:",find_dates(flat))
    os.remove(p)
