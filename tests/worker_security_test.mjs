import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const source = await readFile(new URL("../cloudflare-worker.js", import.meta.url), "utf8");
const { default: worker } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);

const baseEnv = {
  ADMIN_USERNAME: "admin",
  ADMIN_PASSWORD: "secret",
  VIEWER_USERNAME: "viewer",
  VIEWER_PASSWORD: "viewer-secret",
  SESSION_SECRET: "session-secret",
};

globalThis.fetch = async (input) => {
  throw new Error(`The Worker must not make outbound requests here: ${input}`);
};

async function loginRedirect(next) {
  const response = await worker.fetch(new Request("https://competitor-monitors.com/__login", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ username: "viewer", password: "viewer-secret", next }),
  }), baseEnv);
  assert.equal(response.status, 302, `login should redirect for next=${JSON.stringify(next)}`);
  return response.headers.get("location");
}

// Open-redirect guard: every off-site form must collapse to "/".
const offSite = [
  "//evil.example",
  "/\\evil.example",
  "/\\/evil.example",
  "/%5Cevil.example",
  "/%5cevil.example",
  "/%2F%2Fevil.example",
  "/%2f/evil.example",
  "/\tevil.example",
  "/%09/evil.example",
  "/%0d%0aSet-Cookie:x=1",
  "https://evil.example/",
  "evil.example",
  "/%E0%A4%A",
];
for (const next of offSite) {
  assert.equal(await loginRedirect(next), "/", `off-site redirect was not blocked: ${JSON.stringify(next)}`);
}

// Legitimate in-site targets are preserved.
for (const next of ["/", "/item.html?id=detected%3Astc-bank%3Aabc", "/competitor.html?id=barq", "/review.html#queue"]) {
  assert.equal(await loginRedirect(next), next, `in-site redirect was altered: ${next}`);
}

// Login/logout loops are still prevented.
assert.equal(await loginRedirect("/__logout"), "/");
assert.equal(await loginRedirect("/__login?next=/"), "/");

// The public GitHub Pages fallback is gone: without an ASSETS binding the
// Worker fails closed instead of proxying the dataset from a public origin.
const login = await worker.fetch(new Request("https://competitor-monitors.com/__login", {
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ username: "viewer", password: "viewer-secret", next: "/" }),
}), baseEnv);
const cookie = login.headers.get("set-cookie").split(";", 1)[0];
const noAssets = await worker.fetch(new Request("https://competitor-monitors.com/data.json", { headers: { Cookie: cookie } }), baseEnv);
assert.equal(noAssets.status, 503);
assert.equal(noAssets.headers.get("cache-control"), "no-store");
assert.doesNotMatch(source, /github\.io/, "Worker source must not reference the public GitHub Pages origin");

// Session endpoint reports the current build.
const session = await worker.fetch(new Request("https://competitor-monitors.com/__session", { headers: { Cookie: cookie } }), baseEnv);
assert.equal((await session.json()).worker_build, "5.18.1");

console.log("Worker security tests passed");
