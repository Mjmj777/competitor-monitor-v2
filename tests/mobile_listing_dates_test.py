"""Official listing end dates in Arabic / 'Month D, YYYY' form are read; evidence needs a full year."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import mobile_batch as m
cases={"خصم 20% لدى سيار حتى ديسمبر 31, 2026":"2026-12-31","عرض باقيت - خصم يصل حتى 35% حتى أكتوبر 12, 2027":"2027-10-12",
"valid from November 1, 2026 at 12:00 AM, until the end of November 30, 2026, KSA time":"2026-11-30",
"offer is valid from May 1, 2026 until December 31, 2026, at 11:59 PM":"2026-12-31"}
for text,day in cases.items():
    found=m.listing_end(text);assert found and found[0][:10]==day,(text,found)
for text in ("حتى 35% بدون تاريخ","until further notice","حتى ديسمبر 31"):
    assert m.listing_end(text) is None,text
print("Mobile listing end-date parsing passed")
