"""relay.py: only allow-listed hosts are rewritten, URLs/evidence stay official, off by default."""
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import requests  # noqa: E402

import relay  # noqa: E402

TOKEN = "k" * 48
seen = []


class FakeTransport(requests.adapters.HTTPAdapter):
    def send(self, request, **kwargs):  # noqa: D401
        seen.append((request.url, dict(request.headers)))
        response = requests.Response()
        response.status_code = 200
        response._content = b"<title>ok</title>"
        response.headers["Content-Type"] = "text/html"
        if "/__relay?" in request.url:
            response.headers["X-Relay-Final-Url"] = "https://barq.com/offers"
        response.url = request.url
        response.request = request
        return response


# Patch the base class send so RelayAdapter's super().send() lands in the fake transport.
relay.HTTPAdapter.send = FakeTransport.send

for key in ("CM_RELAY_URL", "CM_RELAY_TOKEN", "CM_SKIP_NETWORK"):
    os.environ.pop(key, None)

# 1) Disabled by default: nothing mounted.
s = relay.install(requests.Session())
assert not any(isinstance(a, relay.RelayAdapter) for a in s.adapters.values())
assert relay.status() == {"enabled": False, "hosts": []}

# 2) Short token or http base keeps it disabled.
os.environ.update(CM_RELAY_URL="https://competitor-monitors.com", CM_RELAY_TOKEN="short")
assert not relay.enabled()
os.environ.update(CM_RELAY_URL="http://competitor-monitors.com", CM_RELAY_TOKEN=TOKEN)
assert not relay.enabled()

# 3) Enabled: barq goes through the relay, URL restored to the official page.
os.environ.update(CM_RELAY_URL="https://competitor-monitors.com/", CM_RELAY_TOKEN=TOKEN)
s = relay.install(requests.Session())
r = s.get("https://barq.com/en/offers/", headers={"Cookie": "a=b"})
url, headers = seen[-1]
assert url == "https://competitor-monitors.com/__relay?url=https%3A%2F%2Fbarq.com%2Fen%2Foffers%2F", url
assert headers["X-Relay-Token"] == TOKEN
assert "Cookie" not in headers
assert r.url == "https://barq.com/offers"
assert r.request.url == "https://barq.com/en/offers/"
assert "X-Relay-Token" not in r.request.headers, "token must not linger on the request object"

s.get("https://www.barq.com/ar/offers/")
assert seen[-1][0].startswith("https://competitor-monitors.com/__relay?url=https%3A%2F%2Fwww.barq.com")

# 3b) A response without the relay's final-URL header (e.g. a login page) is a failure.
def login_page(self, request, **kwargs):
    seen.append((request.url, dict(request.headers)))
    response = requests.Response()
    response.status_code = 200
    response._content = b'<html><input type="password"></html>'
    response.headers["Content-Type"] = "text/html"
    response.url = request.url
    response.request = request
    return response


relay.HTTPAdapter.send = login_page
r = s.get("https://barq.com/ar/offers/")
assert r.status_code == 502 and r.content == b"" and r.url == "https://barq.com/ar/offers/", (r.status_code, r.content)
relay.HTTPAdapter.send = FakeTransport.send

s.get("https://tiqmo.com/localapi/api/pages/6?locale=en")
assert seen[-1][0].startswith("https://competitor-monitors.com/__relay?url=https%3A%2F%2Ftiqmo.com%2Flocalapi"), seen[-1][0]

# 4) Other competitors and look-alike hosts go direct.
for direct in ("https://stcbank.com.sa/en/w/x", "https://barq.com.evil.example/", "https://notbarq.com/"):
    s.get(direct)
    assert seen[-1][0] == direct, seen[-1][0]
    assert "X-Relay-Token" not in seen[-1][1]

# 5) Offline mode disables the relay.
os.environ["CM_SKIP_NETWORK"] = "1"
assert not relay.enabled()

print("Official-site relay tests passed")

# 6) robots.txt for relay hosts is fetched through the relay (barq answered 403 to runners).
import robots_policy  # noqa: E402

os.environ.pop("CM_SKIP_NETWORK", None)
robots_policy.reset_cache()


def robots_transport(self, request, **kwargs):
    seen.append((request.url, dict(request.headers)))
    response = requests.Response()
    response.status_code = 200
    # Python < 3.13 robotparser applies the first matching rule, so list Disallow first.
    response._content = b"User-Agent: *\nDisallow: /api/\nAllow: /\n"
    response.headers["Content-Type"] = "text/plain"
    response.headers["X-Relay-Final-Url"] = "https://barq.com/robots.txt"
    response.url = request.url
    response.request = request
    return response


relay.HTTPAdapter.send = robots_transport
assert robots_policy.check("https://barq.com/ar/offers/") == (True, robots_policy.ALLOWED)
assert seen[-1][0].startswith("https://competitor-monitors.com/__relay?url=https%3A%2F%2Fbarq.com%2Frobots.txt")
assert robots_policy.check("https://barq.com/api/x") == (False, robots_policy.DISALLOWED)
print("Relay robots.txt routing passed")
