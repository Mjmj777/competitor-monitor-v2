"""Offline regressions for image-led cards and safe multi-pass collection."""
from __future__ import annotations

import copy
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch

import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
os.environ["CM_SKIP_NETWORK"] = "1"
import monitor

config = json.loads((ROOT / "config.json").read_text(encoding="utf-8"))
competitor = next(c for c in config["competitors"] if c["id"] == "stc-bank")
source = dict(competitor["website_sources"][0], url="https://www.stcbank.com.sa/en/offers",
              link_keywords=["offer"], exclude_keywords=[],
              detail_link_patterns=[r"/offers/[^/]+"], browser_fallback=True,
              browser_fallback_below_items=10)
checked = "2026-12-28T07:22:58+00:00"
key = "website:stc-bank:offers"

def card(slug, title):
    return f'<article><a href="/en/offers/{slug}"><h2>{title}</h2></a></article>'

def grid(*cards):
    return "<html><main>" + "".join(cards) + "</main></html>"

def extract(html):
    return monitor.extract_website_candidates(html, competitor, source, config, key)[0]

# The title comes from the accessible image description, not an invented OCR value.
image_card = '<article><a href="/en/offers/12345678"><picture><source srcset="/banner.webp 2x"><img alt="Free transfers to Egypt" data-src="/real-banner.png" src="/placeholder.png"></picture>Learn more</a></article>'
rows = extract(grid(image_card, card("restaurant", "Restaurant discount")))
assert len(rows) == 2, rows
image = next(r for r in rows if r["link"].endswith("12345678"))
assert image["title"] == "Free transfers to Egypt"
assert image["media"]["url"].endswith("/real-banner.png")
assert image["media"]["type"] == "image"
assert image["review_required"] and image["content_type"] == "review"
decorative = '<a href="/en/offers/87654321"><img alt="Company logo" src="/logo.png">Learn more</a>'
assert not extract(grid(decorative)), "Decorative alt text must not create an offer"

picture = BeautifulSoup('<div><picture><source srcset="/landscape.webp 2x"><img alt="Offer"></picture></div>', "html.parser")
assert monitor.media_from_node(picture, source["url"])["type"] == "image"
assert monitor.media_from_node(picture, source["url"])["url"].endswith("/landscape.webp")
video = BeautifulSoup('<div><video poster="/poster.png"><source src="/clip.mp4"></video></div>',"html.parser")
assert monitor.media_from_node(video, source["url"])["type"] == "video"

class FakeSession:
    def __init__(self, html, status=200):
        response = requests.Response()
        response.status_code = status
        response.url = source["url"]
        response.headers["Content-Type"] = "text/html; charset=utf-8"
        response._content = html.encode()
        self.response = response
    def get(self, *args, **kwargs):
        return self.response

http = FakeSession(grid(card("a","Cashback offer"),card("b","Remittance offer")))
browser = grid(card("b","Remittance offer"),card("c","Card discount"))
with patch.object(monitor, "rendered_html", return_value=browser):
    rows, status = monitor.website_items(http, competitor, source, config, checked)
assert status["success"] and status["capture_counts"] == {"requests":2,"browser":2,"unique":3}, status
assert len({r["id"] for r in rows}) == 3
with patch.object(monitor, "rendered_html", return_value=grid()):
    partial, status = monitor.website_items(http, competitor, source, config, checked)
assert len(partial)==2 and not status["success"] and status["partial_capture"]
with patch.object(monitor, "rendered_html", side_effect=RuntimeError("render unavailable")):
    partial, status = monitor.website_items(http, competitor, source, config, checked)
assert len(partial)==2 and not status["success"] and status["partial_capture"]

for code in (401,403,429):
    with patch.object(monitor, "rendered_html") as renderer:
        denied, status = monitor.website_items(FakeSession("",code), competitor, source, config, checked)
    assert not denied and not status["success"] and status["http_status"]==code
    renderer.assert_not_called()

limited = copy.deepcopy(config)
limited["settings"]["max_items_per_source"] = 2
with patch.object(monitor, "rendered_html", return_value=browser):
    capped, status = monitor.website_items(http, competitor, source, limited, checked)
assert len(capped)==2 and status["capture_truncated"] and status["pre_limit_item_count"]==3
old = extract(grid(card("old","Existing offer")))[0]
old.update(active=True, miss_count=2)
state = {"items": {old["id"]: old}}
with patch.object(monitor,"save_json"), patch.object(monitor,"prune_old_social_state"):
    monitor.reconcile_live(state, capped, [status], datetime.now(timezone.utc), limited)
assert state["items"][old["id"]]["active"] and state["items"][old["id"]]["miss_count"]==2
print("Capture integrity tests passed")
