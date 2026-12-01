"""Listing parsers must read each offer from its own card.

Regressions covered (2026-12):
- STC Bank: the generic parser used the shared grid as the card, so every offer got the
  whole page as its snippet and the first date on the page (2026-12-03) as its end date.
- barq: every card got the first card's heading, and `/offers?page=2` was parsed as an offer.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import monitor  # noqa: E402

CONFIG = json.loads((ROOT / "config.json").read_text(encoding="utf-8"))
FIXTURES = Path(__file__).resolve().parent / "fixtures"


def parse(competitor_id: str, fixture: str, url: str):
    competitor = next(c for c in CONFIG["competitors"] if c["id"] == competitor_id)
    source = dict(competitor["website_sources"][0], url=url)
    markup = (FIXTURES / fixture).read_text(encoding="utf-8")
    rows, _skipped = monitor.extract_website_candidates(markup, competitor, source, CONFIG, f"website:{competitor_id}:offers")
    return {row["link"].rsplit("/", 1)[-1]: row for row in rows}


stc = parse("stc-bank", "stc_offers_grid.html", "https://www.stcbank.com.sa/en/offers")
assert set(stc) == {"macqueen", "carrefour", "2percentcashback", "zahret-al-rawdah"}, sorted(stc)
expected_end = {
    "macqueen": "2026-12-03",
    "carrefour": "2026-12-01",
    "2percentcashback": "2027-02-20",
    "zahret-al-rawdah": "2026-12-31",
}
for slug, end in expected_end.items():
    assert str(stc[slug]["end_date"])[:10] == end, (slug, stc[slug]["end_date"])
for slug, row in stc.items():
    other_titles = [r["title"] for s, r in stc.items() if s != slug]
    assert not any(title in (row.get("snippet") or "") for title in other_titles), f"{slug} snippet contains another card"

barq = parse("barq", "barq_offers_listing.html", "https://www.barq.com/ar/offers")
assert set(barq) == {"discount-at-santini", "crimson-lounge"}, sorted(barq)
assert barq["discount-at-santini"]["title"] == "خصم لدى سانتيني"
assert barq["crimson-lounge"]["title"] == "عرض Crimson Lounge"
assert not monitor.direct_detail("https://www.barq.com/ar/offers?page=2", {"detail_link_patterns": [r"/offers(?:/|\?).+"]})
assert monitor.direct_detail("https://www.barq.com/ar/offers/pure-gym", {"detail_link_patterns": [r"/offers(?:/|\?).+"]})

print("Listing card-scope parser tests passed")
