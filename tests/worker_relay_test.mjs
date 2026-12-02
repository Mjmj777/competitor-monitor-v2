import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const source = await readFile(new URL("../cloudflare-worker.js", import.meta.url), "utf8");
const { default: worker } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);

const TOKEN = "t".repeat(48);
const env = { RELAY_TOKEN: TOKEN, SESSION_SECRET: "s", ADMIN_USERNAME: "a", ADMIN_PASSWORD: "b" };
const calls = [];
let script = {};
globalThis.fetch = async (input, init = {}) => {
  const url = String(input);
  calls.push({ url, init });
  const step = script[url];
  if (!step) throw new Error(`unexpected outbound fetch ${url}`);
  return new Response(step.body ?? "", { status: step.status ?? 200, headers: step.headers ?? { "Content-Type": "text/html" } });
};
const relay = (target, headers = { "X-Relay-Token": TOKEN }, method = "GET") =>
  worker.fetch(new Request(`https://competitor-monitors.com/__relay?url=${encodeURIComponent(target)}`, { method, headers }), env);

// Missing, wrong or short token and missing secret all look like a missing page, with no outbound call.
for (const headers of [{}, { "X-Relay-Token": "wrong" }, { "X-Relay-Token": TOKEN + "x" }]) {
  const r = await relay("https://barq.com/ar/offers/", headers);
  assert.equal(r.status, 404);
}
assert.equal((await worker.fetch(new Request("https://competitor-monitors.com/__relay?url=https%3A%2F%2Fbarq.com%2F", { headers: { "X-Relay-Token": "x".repeat(10) } }), { RELAY_TOKEN: "x".repeat(10) })).status, 404, "short secrets are rejected");
assert.equal((await worker.fetch(new Request("https://competitor-monitors.com/__relay?url=https%3A%2F%2Fbarq.com%2F"), {})).status, 404);
assert.equal(calls.length, 0);

// Only GET.
assert.equal((await relay("https://barq.com/", { "X-Relay-Token": TOKEN }, "POST")).status, 405);

// Host and path allow-list (robots.txt disallows /api/ and /_next/).
for (const bad of ["https://evil.example/", "http://barq.com/", "https://barq.com.evil.example/", "https://user:pw@barq.com/",
  "https://barq.com:8443/", "https://barq.com/api/offers", "https://barq.com/_next/data/x.json", "not a url",
  "https://competitor-monitors.com/data.json"]) {
  assert.equal((await relay(bad)).status, 400, bad);
}
assert.equal(calls.length, 0);

// tiqmo: only robots.txt, the offers page and the CMS JSON.
for (const bad of ["https://tiqmo.com/", "https://tiqmo.com/en/cards", "https://tiqmo.com/localapi/api/users/1",
  "https://tiqmo.com/localapi/api/pages/6/../../users", "https://www.tiqmo.com/en/offers", "https://tiqmo.com/admin"]) {
  assert.equal((await relay(bad)).status, 400, bad);
}
assert.equal(calls.length, 0);
script = { "https://tiqmo.com/localapi/api/pages/6?locale=en": { body: '{"layout":[]}', headers: { "Content-Type": "application/json" } },
  "https://tiqmo.com/en/offers": { body: "<html></html>" }, "https://tiqmo.com/robots.txt": { body: "User-agent: *" } };
for (const ok of Object.keys(script)) {
  const r = await relay(ok);
  assert.equal(r.status, 200, ok);
  assert.equal(r.headers.get("X-Relay-Final-Url"), ok);
}
calls.length = 0;

// Normal page: body passes through, final URL reported, never cached, our token is not forwarded.
script = { "https://barq.com/ar/offers/": { body: "<title>العروض</title>", headers: { "Content-Type": "text/html; charset=utf-8" } } };
let r = await relay("https://barq.com/ar/offers/");
assert.equal(r.status, 200);
assert.equal(await r.text(), "<title>العروض</title>");
assert.equal(r.headers.get("X-Relay-Final-Url"), "https://barq.com/ar/offers/");
assert.equal(r.headers.get("Cache-Control"), "no-store");
assert.equal(r.headers.get("Set-Cookie"), null);
const sent = calls.at(-1).init;
assert.equal(sent.redirect, "manual");
assert.ok(!Object.keys(sent.headers).some((k) => k.toLowerCase() === "x-relay-token"), "token must not leave the Worker");
assert.ok(!Object.keys(sent.headers).some((k) => k.toLowerCase() === "cookie"));

// Allowed robots exceptions still pass.
script["https://barq.com/api/media/a.png"] = { body: "img", headers: { "Content-Type": "image/png" } };
assert.equal((await relay("https://barq.com/api/media/a.png")).status, 200);

// Same-site redirect is followed; the final URL is reported.
script = {
  "https://barq.com/en/offers/": { status: 308, headers: { Location: "/offers" } },
  "https://barq.com/offers": { body: "ok" },
};
r = await relay("https://barq.com/en/offers/");
assert.equal(r.status, 200);
assert.equal(r.headers.get("X-Relay-Final-Url"), "https://barq.com/offers");

// Off-site redirect is refused and never fetched.
script = { "https://barq.com/go": { status: 302, headers: { Location: "https://evil.example/" } } };
calls.length = 0;
r = await relay("https://barq.com/go");
assert.equal(r.status, 502);
assert.deepEqual(calls.map((c) => c.url), ["https://barq.com/go"]);

// Upstream errors are reported with the upstream status (not hidden as success).
script = { "https://barq.com/missing": { status: 404, body: "nope" } };
r = await relay("https://barq.com/missing");
assert.equal(r.status, 404);
assert.equal(r.headers.get("X-Relay-Upstream-Status"), "404");

// The relay path never reaches login/session handling or static assets.
const noAssets = { ...env, ASSETS: { fetch() { throw new Error("assets must not be used"); } } };
assert.equal((await worker.fetch(new Request("https://competitor-monitors.com/__relay"), noAssets)).status, 404);

console.log("Worker relay tests passed");
