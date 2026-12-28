import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const source = await readFile(new URL("../cloudflare-worker.js", import.meta.url), "utf8");
const { default: worker } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
const env = { ADMIN_USERNAME: "admin", ADMIN_PASSWORD: "secret", VIEWER_USERNAME: "viewer", VIEWER_PASSWORD: "viewer-secret", SESSION_SECRET: "session-secret", GITHUB_ACTIONS_TOKEN: "github-token" };
let requestId = "";
let dispatchedPayload = null;
globalThis.fetch = async (input, init = {}) => {
  const request = input instanceof Request ? input : new Request(input, init);
  if (request.url.includes("/actions/workflows/review.yml/runs")) {
    return Response.json({ workflow_runs: requestId ? [{ status: "completed", conclusion: "success", display_title: `Admin review · ${requestId}`, updated_at: new Date().toISOString() }] : [] });
  }
  if (request.url.endsWith("/actions/workflows/review.yml/dispatches")) {
    const body = JSON.parse(await request.clone().text()); requestId = body.inputs.request_id;
    assert.equal(body.inputs.reviewer, "admin");
    const encoded = body.inputs.payload.replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(Buffer.from(encoded, "base64").toString("utf8"));
    dispatchedPayload = payload;
    return new Response(null, { status: 204 });
  }
  return new Response("origin", { status: 200 });
};

async function login(username, password) {
  const response = await worker.fetch(new Request("https://competitor-monitors.com/__login", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ username, password, next: "/" }) }), env);
  assert.equal(response.status, 302); return response.headers.get("set-cookie").split(";", 1)[0];
}

const admin = await login("admin", "secret"), viewer = await login("viewer", "viewer-secret");
const reviewPayload = { action: "group_campaign", item_ids: ["post:barq:x:one", "post:barq:x:two"], record_type: "campaign", title: "One campaign", official_source_url: "https://x.com/barq/status/1" };
const queuedResponse = await worker.fetch(new Request("https://competitor-monitors.com/__review", { method: "POST", headers: { Cookie: admin, "Content-Type": "application/json" }, body: JSON.stringify(reviewPayload) }), env);
assert.equal(queuedResponse.status, 202); const queued = await queuedResponse.json(); assert.match(queued.request_id, /^[0-9a-f-]{36}$/i);
const status = await worker.fetch(new Request(`https://competitor-monitors.com/__review-status?request_id=${queued.request_id}`, { headers: { Cookie: admin } }), env);
assert.equal(status.status, 200); assert.equal((await status.json()).conclusion, "success");
assert.equal(dispatchedPayload.action, "group_campaign"); assert.equal(dispatchedPayload.item_ids.length, 2);
const mergePayload = { action: "merge_campaigns", item_ids: ["campaign:alinma:duplicate"], target_campaign_id: "campaign:alinma:primary" };
const mergeResponse = await worker.fetch(new Request("https://competitor-monitors.com/__review", { method: "POST", headers: { Cookie: admin, "Content-Type": "application/json" }, body: JSON.stringify(mergePayload) }), env);
assert.equal(mergeResponse.status, 202); assert.equal(dispatchedPayload.action, "merge_campaigns"); assert.equal(dispatchedPayload.target_campaign_id, "campaign:alinma:primary");
const layoutPayload = { action: "set_site_layout", item_ids: ["site:home-layout"], layout: "intelligence-os" };
const layoutResponse = await worker.fetch(new Request("https://competitor-monitors.com/__review", { method: "POST", headers: { Cookie: admin, "Content-Type": "application/json" }, body: JSON.stringify(layoutPayload) }), env);
assert.equal(layoutResponse.status, 202); assert.equal(dispatchedPayload.action, "set_site_layout"); assert.equal(dispatchedPayload.layout, "intelligence-os");
const denied = await worker.fetch(new Request("https://competitor-monitors.com/__review", { method: "POST", headers: { Cookie: viewer, "Content-Type": "application/json" }, body: JSON.stringify(reviewPayload) }), env);
assert.equal(denied.status, 403);
const invalid = await worker.fetch(new Request("https://competitor-monitors.com/__review", { method: "POST", headers: { Cookie: admin, "Content-Type": "application/json" }, body: JSON.stringify({ action: "group_campaign", item_ids: ["bad id"] }) }), env);
assert.equal(invalid.status, 400);

// Edit / delete are server-side Admin decisions (v5.21.0).
const post = (payload, cookie = admin) => worker.fetch(new Request("https://competitor-monitors.com/__review", { method: "POST", headers: { Cookie: cookie, "Content-Type": "application/json" }, body: JSON.stringify(payload) }), env);
const edit = { action: "edit_item", item_ids: ["campaign:barq:2"], title: "Prediction Game", end_date: "2026-07-19", start_date: "", social_links: { facebook: "https://www.facebook.com/usebarq/posts/1" }, link_campaign_id: "" };
assert.equal((await post(edit)).status, 202); assert.equal(dispatchedPayload.action, "edit_item"); assert.equal(dispatchedPayload.end_date, "2026-07-19");
assert.equal((await post({ action: "delete_item", item_ids: ["campaign:tiqmo:1"] })).status, 202); assert.equal(dispatchedPayload.action, "delete_item");
assert.equal((await post(edit, viewer)).status, 403, "viewers cannot edit");
for (const bad of [
  { ...edit, item_ids: ["campaign:barq:2", "campaign:barq:3"] },
  { ...edit, end_date: "31/12/2026" },
  { ...edit, social_links: { facebook: "javascript:alert(1)" } },
  { ...edit, social_links: ["https://x"] },
  { ...edit, link_campaign_id: "bad id" },
  { ...edit, terms_note: "x".repeat(1201) },
  { ...edit, primary_source_url: "ftp://x" },
]) assert.equal((await post(bad)).status, 400, JSON.stringify(bad).slice(0, 80));

assert.equal((await post({ action: "add_item", item_ids: ["new:item"], competitor_id: "barq", official_source_url: "https://barq.com/ar/offers/x/", title: "x" })).status, 202);
assert.equal((await post({ action: "add_item", item_ids: ["new:item"], competitor_id: "barq" })).status, 400, "add needs a source URL");
assert.equal((await post({ action: "add_item", item_ids: ["new:item"], competitor_id: "Bad Comp", official_source_url: "https://x.y/" })).status, 400);

console.log("Worker Admin review tests passed");

const mobile = { action:"capture_mobile", item_ids:["new:mobile"], capture_public:true,
  competitor_id:"stc-bank", title:"Public sample offer", summary:"Public selected offer description",
  campaign_category:"remittance", official_source_url:"https://www.stcbank.com.sa/en/offers/sample?token=test#private",
  irrelevant:"must not be forwarded" };
assert.equal((await post(mobile)).status,202);
assert.equal(dispatchedPayload.action,"capture_mobile");
assert.equal(dispatchedPayload.official_source_url,"https://www.stcbank.com.sa/en/offers/sample");
assert.equal(dispatchedPayload.irrelevant,undefined);
assert.equal((await post(mobile,viewer)).status,403);
for (const bad of [
  {...mobile,capture_public:false}, {...mobile,summary:""}, {...mobile,title:""},
  {...mobile,official_source_url:"https://evil.example/x"},
  {...mobile,official_source_url:"https://stcbank.com.sa.evil.example/"},
  {...mobile,official_source_url:"https://stcbank.com.sa@evil.example/"},
  {...mobile,official_source_url:"http://stcbank.com.sa/"},
  {...mobile,official_source_url:"https://stcbank.com.sa:444/"},
  {...mobile,competitor_id:"barq"},
  {...mobile,item_ids:["new:item"]},
]) assert.equal((await post(bad)).status,400);
const crossOrigin = await worker.fetch(new Request("https://competitor-monitors.com/__review", {
  method:"POST", headers:{Cookie:admin,"Content-Type":"application/json",Origin:"https://other.example"},
  body:JSON.stringify(mobile)
}),env);
assert.equal(crossOrigin.status,403);
console.log("Mobile capture Admin and public source checks passed");

const batchSite = {id:"d360-bank",url:"https://d360.com/en/offers",allowed:true};
env.ASSETS = {fetch:async req => new URL(req.url).pathname==="/mobile-sources.json"?Response.json({sites:[batchSite]}):new Response("asset")};
const batch={action:"capture_mobile_batch",item_ids:["new:mobile-batch"],capture_public:true,competitor_id:"d360-bank",official_source_url:batchSite.url,offers:[{url:batchSite.url+"/cashback?token=secret#private",title:"Cashback offer",summary:"Earn 10% cashback.",privateField:"not forwarded"}]};
assert.equal((await post(batch)).status,202);
assert.equal(dispatchedPayload.offers[0].url,batchSite.url+"/cashback");
assert.equal(dispatchedPayload.offers[0].privateField,undefined);
assert.equal((await post(batch,viewer)).status,403);
assert.equal((await post({...batch,capture_public:false})).status,400);
assert.equal((await post({...batch,offers:[{...batch.offers[0],url:"https://evil.example/offer"}]})).status,400);
batchSite.allowed=false;
assert.equal((await post(batch)).status,409,"Paused source cannot be imported from mobile");
assert.equal((await worker.fetch(new Request("https://competitor-monitors.com/mobile.html",{headers:{Cookie:viewer}}),env)).status,403);
assert.equal((await worker.fetch(new Request("https://competitor-monitors.com/mobile-sources.json",{headers:{Cookie:viewer}}),env)).status,403);
console.log("Mobile batch Admin, host validation, and blocked-source protections passed");
