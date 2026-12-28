const GITHUB_REPOSITORY = "Mjmj777/competitor-monitor-v2";
const GITHUB_WORKFLOW = "monitor.yml";
const GITHUB_REVIEW_WORKFLOW = "review.yml";
const WORKER_BUILD = "5.21.0";
const REFRESH_TARGETS = new Set([
  "all",
  "stc-bank",
  "barq",
  "mobily-pay",
  "tiqmo",
  "urpay",
  "alinma-pay",
  "d360-bank",
]);

const COOKIE_NAME = "cm_session";

// 12 hours
const NORMAL_SESSION_SECONDS = 60 * 60 * 12;

// 30 days
const REMEMBER_SESSION_SECONDS = 60 * 60 * 24 * 30;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    // ---------------------------------------------------------
    // Official-site relay for the monitor (barq blocks GitHub-hosted runners).
    // Token-protected, GET-only, fixed host allow-list; never touches sessions.
    // ---------------------------------------------------------
    if (path === "/__relay") {
      return handleRelay(request, env);
    }

    // ---------------------------------------------------------
    // Logout
    // ---------------------------------------------------------
    if (path === "/__logout") {
      return new Response(null, {
        status: 302,
        headers: {
          Location: "/",
          "Set-Cookie":
            `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
        },
      });
    }

    // ---------------------------------------------------------
    // Login POST
    // ---------------------------------------------------------
    if (path === "/__login" && request.method === "POST") {
      return handleLogin(request, env);
    }

    // ---------------------------------------------------------
    // Read current authenticated session
    // Used by the website to determine Admin / Viewer permissions
    // ---------------------------------------------------------
    if (path === "/__session") {
      const session = await getSession(request, env);

      if (!session) {
        return jsonResponse(
          {
            authenticated: false,
          },
          401
        );
      }

      return jsonResponse({
        authenticated: true,
        username: session.username,
        role: session.role,
        expires_at: session.exp,
        worker_build: WORKER_BUILD,
      });
    }

    // ---------------------------------------------------------
    // Admin-only manual refresh
    // ---------------------------------------------------------
    if (path === "/__refresh") {
      const session = await getSession(request, env);
      return handleRefresh(request, env, session);
    }

    if (path === "/__refresh-status") {
      const session = await getSession(request, env);
      return handleRefreshStatus(request, env, session);
    }

    // Admin review decisions are persisted by a dedicated GitHub workflow.
    if (path === "/__review") {
      const session = await getSession(request, env);
      return handleReview(request, env, session);
    }

    if (path === "/__review-status") {
      const session = await getSession(request, env);
      return handleReviewStatus(request, env, session);
    }

    // ---------------------------------------------------------
    // Protect everything else
    // ---------------------------------------------------------
    const session = await getSession(request, env);

    if (!session) {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return new Response("Unauthorized", { status: 401 });
      }

      return loginPage(url.pathname + url.search);
    }

    // ---------------------------------------------------------
    // Serve authenticated Cloudflare static assets. GitHub Pages remains a
    // temporary fallback only when the ASSETS binding has not been deployed.
    // ---------------------------------------------------------
    if (["/mobile.html","/mobile-sources.json"].includes(path) && session.role !== "admin") return new Response("Admin access required", {status:403});
    return serveProtectedContent(request, env);
  },
};


// =============================================================
// LOGIN
// =============================================================

async function handleLogin(request, env) {
  try {
    const form = await request.formData();

    const username = String(form.get("username") || "").trim();
    const password = String(form.get("password") || "").trim();
    const remember = form.get("remember") === "on";

    // Important:
    // trim both user input AND Cloudflare secrets.
    const adminUser = String(env.ADMIN_USERNAME || "").trim();
    const adminPass = String(env.ADMIN_PASSWORD || "").trim();

    const viewerUser = String(env.VIEWER_USERNAME || "").trim();
    const viewerPass = String(env.VIEWER_PASSWORD || "").trim();

    let role = null;
    let authenticatedUsername = null;

    if (
      secureStringEqual(username, adminUser) &&
      secureStringEqual(password, adminPass) &&
      adminUser &&
      adminPass
    ) {
      role = "admin";
      authenticatedUsername = adminUser;
    } else if (
      secureStringEqual(username, viewerUser) &&
      secureStringEqual(password, viewerPass) &&
      viewerUser &&
      viewerPass
    ) {
      role = "viewer";
      authenticatedUsername = viewerUser;
    }

    if (!role) {
      return loginPage("/", true);
    }

    const maxAge = remember
      ? REMEMBER_SESSION_SECONDS
      : NORMAL_SESSION_SECONDS;

    const token = await createSessionToken(
      authenticatedUsername,
      role,
      maxAge,
      env.SESSION_SECRET
    );

    const target = safeRedirect(String(form.get("next") || "/"));

    return new Response(null, {
      status: 302,
      headers: {
        Location: target,
        "Set-Cookie":
          `${COOKIE_NAME}=${token}; ` +
          `Path=/; ` +
          `HttpOnly; ` +
          `Secure; ` +
          `SameSite=Lax; ` +
          `Max-Age=${maxAge}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return loginPage("/", true);
  }
}


// =============================================================
// SESSION
// =============================================================

async function createSessionToken(username, role, maxAge, secret) {
  const signingSecret = String(secret || "").trim();
  if (!signingSecret) {
    throw new Error("SESSION_SECRET is missing");
  }

  const exp = Math.floor(Date.now() / 1000) + maxAge;

  const payload = {
    username,
    role,
    exp,
  };

  const encodedPayload = textToBase64Url(JSON.stringify(payload));
  const signature = await sign(encodedPayload, signingSecret);

  return `${encodedPayload}.${signature}`;
}


async function getSession(request, env) {
  try {
    const signingSecret = String(env.SESSION_SECRET || "").trim();
    if (!signingSecret) {
      return null;
    }
    const cookieHeader = request.headers.get("Cookie") || "";
    const cookies = parseCookies(cookieHeader);

    const token = cookies[COOKIE_NAME];

    if (!token) {
      return null;
    }

    const parts = token.split(".");

    if (parts.length !== 2) {
      return null;
    }

    const [encodedPayload, receivedSignature] = parts;

    const expectedSignature = await sign(
      encodedPayload,
      signingSecret
    );

    if (!secureStringEqual(receivedSignature, expectedSignature)) {
      return null;
    }

    const payload = JSON.parse(base64UrlToText(encodedPayload));

    if (!payload.exp || Math.floor(Date.now() / 1000) >= payload.exp) {
      return null;
    }

    if (payload.role !== "admin" && payload.role !== "viewer") {
      return null;
    }

    return payload;
  } catch (error) {
    return null;
  }
}


// =============================================================
// HMAC SIGNATURE
// =============================================================

async function sign(value, secret) {
  const encoder = new TextEncoder();

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(String(secret || "")),
    {
      name: "HMAC",
      hash: "SHA-256",
    },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(value)
  );

  return bytesToBase64Url(new Uint8Array(signature));
}


// =============================================================
// PROTECTED STATIC HOSTING
// =============================================================

async function serveProtectedContent(request, env) {
  if (env?.ASSETS && typeof env.ASSETS.fetch === "function") {
    const assetResponse = await env.ASSETS.fetch(request);
    return privateAssetResponse(assetResponse, request);
  }

  // The GitHub Pages fallback was removed: it served the dataset from a public
  // origin. A missing ASSETS binding is a deployment fault, so fail closed.
  return new Response("Site assets are not deployed.", {
    status: 503,
    headers: { "Content-Type": "text/plain; charset=UTF-8", "Cache-Control": "no-store" },
  });
}

function assetCacheControl(request) {
  // Every request still passes through this Worker (run_worker_first), so caching is
  // only ever "private" to the signed-in browser:
  // - versioned scripts/styles (?v=...) and logos: reuse without a request,
  // - data, report and pages: revalidate on every load (ETag -> 304 when unchanged).
  if (!request) return "private, no-store";
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return "private, no-store";
  }
  const path = url.pathname;
  if (path.startsWith("/assets/logos/")) return "private, max-age=86400";
  if (path.startsWith("/assets/") && url.searchParams.has("v") && /\.(?:js|css)$/.test(path)) {
    return "private, max-age=604800, immutable";
  }
  return "private, no-cache";
}

function privateAssetResponse(response, request) {
  const responseHeaders = new Headers(response.headers);
  responseHeaders.set("Cache-Control", assetCacheControl(request));
  responseHeaders.set("X-Content-Type-Options", "nosniff");
  responseHeaders.set("X-Frame-Options", "DENY");
  responseHeaders.set("Referrer-Policy", "same-origin");

  return new Response(response.status === 304 ? null : response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: responseHeaders,
  });
}



// =============================================================
// ADMIN REFRESH
// =============================================================

function githubHeaders(token) {
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "User-Agent": "competitor-monitor-auth-worker",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

async function workflowRuns(token) {
  const response = await fetch(
    `https://api.github.com/repos/${GITHUB_REPOSITORY}/actions/workflows/${GITHUB_WORKFLOW}/runs?branch=main&per_page=30`,
    { headers: githubHeaders(token) }
  );
  if (!response.ok) {
    throw new Error(`GitHub Actions status request failed (${response.status})`);
  }
  const payload = await response.json();
  return Array.isArray(payload?.workflow_runs) ? payload.workflow_runs : [];
}

async function reviewWorkflowRuns(token) {
  const response = await fetch(
    `https://api.github.com/repos/${GITHUB_REPOSITORY}/actions/workflows/${GITHUB_REVIEW_WORKFLOW}/runs?branch=main&per_page=100`,
    { headers: githubHeaders(token) }
  );
  if (!response.ok) {
    throw new Error(`GitHub review status request failed (${response.status})`);
  }
  const payload = await response.json();
  return Array.isArray(payload?.workflow_runs) ? payload.workflow_runs : [];
}

async function handleRefreshStatus(request, env, session) {
  if (request.method !== "GET") {
    return jsonResponse({ error: "method_not_allowed", message: "GET required" }, 405, { Allow: "GET" });
  }
  if (!session) {
    return jsonResponse({ error: "unauthorized", message: "Authentication required" }, 401);
  }
  if (session.role !== "admin") {
    return jsonResponse({ error: "forbidden", message: "Admin access required" }, 403);
  }
  const token = String(env.GITHUB_ACTIONS_TOKEN || "").trim();
  if (!token) {
    return jsonResponse({ error: "missing_github_token", message: "GITHUB_ACTIONS_TOKEN is not configured" }, 503);
  }
  const requestId = String(new URL(request.url).searchParams.get("request_id") || "").trim();
  if (!/^[A-Za-z0-9_-]{8,120}$/.test(requestId)) {
    return jsonResponse({ error: "invalid_request_id", message: "Invalid refresh request ID" }, 400);
  }
  try {
    const runs = await workflowRuns(token);
    const run = runs.find((item) => String(item?.display_title || "").includes(requestId));
    if (!run) {
      return jsonResponse({ found: false, request_id: requestId, status: "queued" }, 202);
    }
    return jsonResponse({
      found: true,
      request_id: requestId,
      status: run.status,
      conclusion: run.conclusion || null,
      updated_at: run.updated_at || null,
    });
  } catch (error) {
    return jsonResponse({ error: "github_status_failed", message: String(error?.message || error) }, 502);
  }
}

async function handleRefresh(request, env, session) {
  if (request.method !== "POST") {
    return jsonResponse(
      { error: "method_not_allowed", message: "POST required" },
      405,
      { Allow: "POST" }
    );
  }

  if (!session) {
    return jsonResponse(
      { error: "unauthorized", message: "Authentication required" },
      401
    );
  }

  if (session.role !== "admin") {
    return jsonResponse(
      { error: "forbidden", message: "Admin access required" },
      403
    );
  }

  const requestUrl = new URL(request.url);
  const origin = request.headers.get("Origin");
  if (origin && origin !== requestUrl.origin) {
    return jsonResponse(
      { error: "forbidden_origin", message: "Invalid request origin" },
      403
    );
  }

  if (!(request.headers.get("Content-Type") || "").toLowerCase().startsWith("application/json")) {
    return jsonResponse(
      { error: "unsupported_media_type", message: "JSON body required" },
      415
    );
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse(
      { error: "invalid_json", message: "Invalid JSON body" },
      400
    );
  }

  const competitor = String(payload?.competitor || "").trim();
  if (!REFRESH_TARGETS.has(competitor)) {
    return jsonResponse(
      { error: "invalid_competitor", message: "Unknown competitor" },
      400
    );
  }

  const token = String(env.GITHUB_ACTIONS_TOKEN || "").trim();
  if (!token) {
    return jsonResponse(
      { error: "missing_github_token", message: "GITHUB_ACTIONS_TOKEN is not configured" },
      503
    );
  }

  try {
    const runs = await workflowRuns(token);
    const activeRun = runs.find((item) => item && item.status !== "completed");
    if (activeRun) {
      return jsonResponse(
        { error: "refresh_in_progress", message: "A monitoring refresh is already running" },
        409
      );
    }
  } catch (error) {
    return jsonResponse(
      { error: "github_status_failed", message: String(error?.message || error) },
      502
    );
  }

  const requestId = crypto.randomUUID();

  const githubResponse = await fetch(
    `https://api.github.com/repos/${GITHUB_REPOSITORY}/actions/workflows/${GITHUB_WORKFLOW}/dispatches`,
    {
      method: "POST",
      headers: { ...githubHeaders(token), "Content-Type": "application/json" },
      body: JSON.stringify({
        ref: "main",
        inputs: { competitor, request_id: requestId },
      }),
    }
  );

  if (githubResponse.status !== 204) {
    return jsonResponse(
      {
        error: "github_dispatch_failed",
        message: `GitHub rejected the refresh request (${githubResponse.status})`,
      },
      502
    );
  }

  return jsonResponse(
    {
      accepted: true,
      competitor,
      request_id: requestId,
      message: "Refresh queued",
    },
    202
  );
}


// =============================================================
// ADMIN REVIEW
// =============================================================

const REVIEW_ACTIONS = new Set([
  "confirm_campaign",
  "confirm_merchant_offer",
  "confirm_merchant_offers_bulk",
  "group_campaign",
  "link_existing",
  "mark_not_campaign",
  "mark_awareness",
  "mark_expired",
  "merge_campaigns",
  "undo_merge",
  "set_site_layout",
  "edit_item",
  "delete_item",
  "add_item",
  "capture_mobile",
  "capture_mobile_batch",
]);

function validateAdminJsonRequest(request, session) {
  if (!session) return jsonResponse({ error: "unauthorized", message: "Authentication required" }, 401);
  if (session.role !== "admin") return jsonResponse({ error: "forbidden", message: "Admin access required" }, 403);
  const requestUrl = new URL(request.url);
  const origin = request.headers.get("Origin");
  if (origin && origin !== requestUrl.origin) return jsonResponse({ error: "forbidden_origin", message: "Invalid request origin" }, 403);
  if (!(request.headers.get("Content-Type") || "").toLowerCase().startsWith("application/json")) {
    return jsonResponse({ error: "unsupported_media_type", message: "JSON body required" }, 415);
  }
  return null;
}

const MOBILE_CAPTURE_HOSTS = Object.freeze({
  "stc-bank": "stcbank.com.sa", "barq": "barq.com",
  "mobily-pay": "mobilypay.sa", "tiqmo": "tiqmo.com",
  "urpay": "urpay.com.sa", "alinma-pay": "alinmapay.com.sa", "d360-bank": "d360.com",
});
function mobileCaptureSource(competitor, value) {
  if (typeof value !== "string" || !value || value.length > 1800 || /[\\\x00-\x20\x7f]/.test(value)) return null;
  try {
    const url = new URL(value);
    const expected = Object.hasOwn(MOBILE_CAPTURE_HOSTS, competitor) ? MOBILE_CAPTURE_HOSTS[competitor] : null;
    if (!expected || url.protocol !== "https:" || url.username || url.password || url.port ||
        url.hostname.toLowerCase().replace(/^www\./, "") !== expected) return null;
    url.search = ""; url.hash = "";
    return url.toString();
  } catch { return null; }
}

function validReviewPayload(payload) {
  if (!payload || !REVIEW_ACTIONS.has(String(payload.action || ""))) return "Unknown review action";
  const maxItems = payload.action === "confirm_merchant_offers_bulk" ? 200 : 50;
  if (!Array.isArray(payload.item_ids) || payload.item_ids.length < 1 || payload.item_ids.length > maxItems) return `Select between 1 and ${maxItems} items`;
  if (payload.item_ids.some((value) => typeof value !== "string" || !/^[A-Za-z0-9:._-]{4,240}$/.test(value))) return "Invalid item ID";
  if (new Set(["link_existing", "merge_campaigns"]).has(payload.action) && !/^[A-Za-z0-9:._-]{4,240}$/.test(String(payload.target_campaign_id || ""))) return "A target campaign is required";
  if (payload.action === "set_site_layout" && !new Set(["classic", "intelligence-os", "fan"]).has(String(payload.layout || ""))) return "Unknown site layout";
  if (new Set(["edit_item", "delete_item"]).has(payload.action) && payload.item_ids.length !== 1) return "Edit one record at a time";
  if (payload.action === "add_item" && (!/^[a-z0-9-]{2,60}$/.test(String(payload.competitor_id || "")) || !payload.official_source_url)) return "Competitor and official source URL are required";
  if (payload.action === "capture_mobile_batch") {
    if (payload.item_ids.length !== 1 || payload.item_ids[0] !== "new:mobile-batch" || payload.capture_public !== true) return "Invalid public batch request";
    if (!mobileCaptureSource(payload.competitor_id,payload.official_source_url)) return "Invalid batch source";
    if (!Array.isArray(payload.offers) || !payload.offers.length || payload.offers.length > 80) return "Invalid batch size";
    for (const row of payload.offers) {
      if (!row || !mobileCaptureSource(payload.competitor_id,row.url) || typeof row.title !== "string" || !row.title.trim() || row.title.length > 280 ||
          typeof row.summary !== "string" || !row.summary.trim() || row.summary.length > 700) return "Invalid batch offer";
    }
  }
  if (payload.action === "capture_mobile") {
    if (payload.item_ids.length !== 1 || payload.item_ids[0] !== "new:mobile") return "Invalid mobile capture request";
    if (payload.capture_public !== true) return "Confirm public offer information only";
    if (!mobileCaptureSource(payload.competitor_id, payload.official_source_url)) return "Source must match the official competitor HTTPS host";
    if (typeof payload.title !== "string" || !payload.title.trim() || typeof payload.summary !== "string" || !payload.summary.trim()) return "Title and selected public offer text are required";
    if (!new Set(["remittance","musaned","sadad","card","engagement","other","merchant"]).has(payload.campaign_category || "other")) return "Unknown category";
  }
  if (payload.link_campaign_id != null && (typeof payload.link_campaign_id !== "string" || (payload.link_campaign_id && !/^[A-Za-z0-9:._-]{4,240}$/.test(payload.link_campaign_id)))) return "Invalid linked campaign";
  for (const field of ["title", "summary", "campaign_category", "record_type", "start_date", "end_date", "published_at", "official_source_url", "primary_source_url", "mechanic", "eligibility", "terms_note"]) {
    if (payload[field] != null && typeof payload[field] !== "string") return `Invalid ${field}`;
  }
  if (String(payload.title || "").length > 280 || String(payload.summary || "").length > 3000) return "Review text is too long";
  if (["mechanic", "eligibility"].some((field) => String(payload[field] || "").length > 600) || String(payload.terms_note || "").length > 1200) return "Review text is too long";
  for (const field of ["start_date", "end_date", "published_at"]) {
    if (payload[field] && !/^\d{4}-\d{2}-\d{2}/.test(payload[field])) return `Invalid ${field}`;
  }
  if (payload.social_links != null) {
    if (typeof payload.social_links !== "object" || Array.isArray(payload.social_links) || Object.keys(payload.social_links).length > 8) return "Invalid social links";
    for (const value of Object.values(payload.social_links)) {
      try { if (value && !new Set(["http:", "https:"]).has(new URL(String(value)).protocol)) return "Invalid social link"; } catch { return "Invalid social link"; }
    }
  }
  if (payload.primary_source_url) {
    try { if (!new Set(["http:", "https:"]).has(new URL(payload.primary_source_url).protocol)) return "Invalid source URL"; } catch { return "Invalid source URL"; }
  }
  if (payload.official_source_url) {
    try {
      const source = new URL(payload.official_source_url);
      if (!new Set(["http:", "https:"]).has(source.protocol)) return "Invalid official source URL";
    } catch { return "Invalid official source URL"; }
  }
  return null;
}

async function handleReviewStatus(request, env, session) {
  if (request.method !== "GET") return jsonResponse({ error: "method_not_allowed", message: "GET required" }, 405, { Allow: "GET" });
  if (!session) return jsonResponse({ error: "unauthorized", message: "Authentication required" }, 401);
  if (session.role !== "admin") return jsonResponse({ error: "forbidden", message: "Admin access required" }, 403);
  const token = String(env.GITHUB_ACTIONS_TOKEN || "").trim();
  if (!token) return jsonResponse({ error: "missing_github_token", message: "GITHUB_ACTIONS_TOKEN is not configured" }, 503);
  const requestId = String(new URL(request.url).searchParams.get("request_id") || "").trim();
  if (!/^[A-Za-z0-9_-]{8,120}$/.test(requestId)) return jsonResponse({ error: "invalid_request_id", message: "Invalid review request ID" }, 400);
  try {
    const runs = await reviewWorkflowRuns(token);
    const run = runs.find((item) => String(item?.display_title || "").includes(requestId));
    if (!run) return jsonResponse({ found: false, request_id: requestId, status: "queued" }, 202);
    return jsonResponse({ found: true, request_id: requestId, status: run.status, conclusion: run.conclusion || null, updated_at: run.updated_at || null, run_url: run.html_url || null });
  } catch (error) {
    return jsonResponse({ error: "github_status_failed", message: String(error?.message || error) }, 502);
  }
}

async function handleReview(request, env, session) {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed", message: "POST required" }, 405, { Allow: "POST" });
  const rejected = validateAdminJsonRequest(request, session);
  if (rejected) return rejected;
  const length = Number(request.headers.get("Content-Length") || 0);
  if (length > 60_000) return jsonResponse({ error: "payload_too_large", message: "Review payload is too large" }, 413);
  let payload;
  try {
    const raw = await request.text();
    if (raw.length > 60_000) return jsonResponse({ error: "payload_too_large", message: "Review payload is too large" }, 413);
    payload = JSON.parse(raw);
  } catch {
    return jsonResponse({ error: "invalid_json", message: "Invalid JSON body" }, 400);
  }
  const invalid = validReviewPayload(payload);
  if (invalid) return jsonResponse({ error: "invalid_review", message: invalid }, 400);
  if (payload.action === "capture_mobile_batch") {
    // Fail closed using the latest published monitor health. Do not use mobile
    // ingestion as a fallback for a paused or access-denied automated source.
    try {
      const manifest = await env.ASSETS.fetch(new Request(new URL("/mobile-sources.json",request.url)));
      if (!manifest.ok) throw new Error("manifest unavailable");
      const {sites} = await manifest.json();
      const base = value => mobileCaptureSource(payload.competitor_id,value)?.replace("https://www.","https://").replace(/\/$/,"");
      const site = sites.find(s => s.id === payload.competitor_id && s.allowed === true && base(s.url) === base(payload.official_source_url));
      if (!site) return jsonResponse({error:"source_paused",message:"This source is not currently eligible for batch collection."},409);
      const offers = payload.offers.map(row => {
        let url = mobileCaptureSource(payload.competitor_id,row.url);
        let raw = new URL(row.url);
        if (payload.competitor_id === "mobily-pay" && /\/offer-details\.html$/i.test(raw.pathname)) {
          const id = raw.searchParams.getAll("id");
          if (id.length !== 1 || !/^offer-[a-zA-Z0-9-]{1,45}$/.test(id[0])) throw new Error("Invalid offer locator");
          url += "?id=" + encodeURIComponent(id[0]);
        }
        return {url,title:row.title.trim(),summary:row.summary.trim()};
      });
      payload = {action:"capture_mobile_batch",item_ids:["new:mobile-batch"],capture_public:true,
        competitor_id:site.id,official_source_url:site.url,offers};
      // Workflow dispatch input has a bounded size.
      if (textToBase64Url(JSON.stringify(payload)).length > 60000) return jsonResponse({error:"payload_too_large",message:"Batch is too large; use a smaller page."},413);
    } catch { return jsonResponse({error:"batch_unavailable",message:"Batch source manifest or offer locator is invalid."},409); }
  }
  if (payload.action === "capture_mobile") {
    // Only the explicitly shared public fields are sent to the public repository workflow.
    payload = {
      action: "capture_mobile", item_ids: ["new:mobile"], capture_public: true,
      competitor_id: payload.competitor_id, campaign_category: payload.campaign_category || "other",
      official_source_url: mobileCaptureSource(payload.competitor_id, payload.official_source_url),
      title: payload.title.trim(), summary: payload.summary.trim(),
    };
  }
  const token = String(env.GITHUB_ACTIONS_TOKEN || "").trim();
  if (!token) return jsonResponse({ error: "missing_github_token", message: "GITHUB_ACTIONS_TOKEN is not configured" }, 503);
  // GitHub's shared workflow concurrency group safely serializes monitor and review
  // writes. Do not reject a new Admin decision merely because an older run is queued
  // or waiting; that stale lock caused review actions to remain blocked indefinitely.
  const requestId = crypto.randomUUID();
  const encodedPayload = textToBase64Url(JSON.stringify(payload));
  const githubResponse = await fetch(
    `https://api.github.com/repos/${GITHUB_REPOSITORY}/actions/workflows/${GITHUB_REVIEW_WORKFLOW}/dispatches`,
    {
      method: "POST",
      headers: { ...githubHeaders(token), "Content-Type": "application/json" },
      body: JSON.stringify({
        ref: "main",
        inputs: { request_id: requestId, reviewer: String(session.username || "admin").slice(0, 100), payload: encodedPayload },
      }),
    }
  );
  if (githubResponse.status !== 204) {
    return jsonResponse({ error: "github_dispatch_failed", message: `GitHub rejected the review request (${githubResponse.status})` }, 502);
  }
  return jsonResponse({ accepted: true, request_id: requestId, message: "Review queued" }, 202);
}


// =============================================================
// LOGIN PAGE
// =============================================================

function loginPage(next = "/", invalid = false) {
  const safeNext = safeRedirect(next);

  const errorMessage = invalid
    ? `
      <div class="error">
        Incorrect username or password.
      </div>
    `
    : "";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta
    name="viewport"
    content="width=device-width, initial-scale=1.0"
  >

  <title>Competitor Intelligence Monitor</title>
  <link rel="icon" type="image/png" href="data:image/png;base64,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">

  <style>
    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      font-family:
        Inter,
        -apple-system,
        BlinkMacSystemFont,
        "Segoe UI",
        sans-serif;
      background:
        radial-gradient(
          circle at top,
          #1b2738 0%,
          #101722 40%,
          #080c12 100%
        );
      color: #ffffff;
    }

    .card {
      width: 100%;
      max-width: 420px;
      padding: 36px;
      border-radius: 18px;
      background: rgba(18, 25, 36, 0.96);
      border: 1px solid rgba(255,255,255,0.08);
      box-shadow: 0 24px 60px rgba(0,0,0,0.38);
    }

    .eyebrow {
      margin-bottom: 12px;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 1.6px;
      text-transform: uppercase;
      color: #8ea0b7;
    }

    h1 {
      margin: 0 0 8px;
      font-size: 25px;
      line-height: 1.25;
    }

    .subtitle {
      margin: 0 0 28px;
      color: #98a7ba;
      font-size: 14px;
      line-height: 1.6;
    }

    label {
      display: block;
      margin-bottom: 8px;
      font-size: 13px;
      font-weight: 600;
      color: #d6deea;
    }

    input[type="text"],
    input[type="password"] {
      width: 100%;
      height: 46px;
      margin-bottom: 18px;
      padding: 0 14px;
      border-radius: 10px;
      border: 1px solid #303b4c;
      background: #0d131d;
      color: #ffffff;
      outline: none;
      font-size: 14px;
    }

    input[type="text"]:focus,
    input[type="password"]:focus {
      border-color: #7185a1;
    }

    .remember {
      display: flex;
      align-items: center;
      gap: 9px;
      margin: 2px 0 22px;
      font-size: 13px;
      color: #b8c3d1;
    }

    .remember input {
      margin: 0;
    }

    button {
      width: 100%;
      height: 46px;
      border: 0;
      border-radius: 10px;
      background: #ffffff;
      color: #0c1119;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
    }

    button:hover {
      opacity: 0.92;
    }

    .error {
      margin-bottom: 20px;
      padding: 12px 14px;
      border-radius: 9px;
      background: rgba(211, 64, 64, 0.14);
      border: 1px solid rgba(255, 91, 91, 0.3);
      color: #ffb0b0;
      font-size: 13px;
    }

    .footer {
      margin-top: 22px;
      text-align: center;
      font-size: 11px;
      color: #66768a;
    }
  </style>
</head>

<body>
  <div class="card">

    <img src="data:image/png;base64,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" alt="" width="56" height="56" style="display:block;margin:0 0 18px;border-radius:14px">

    <div class="eyebrow">
      Secure Access
    </div>

    <h1>
      Competitor Intelligence Monitor
    </h1>

    <p class="subtitle">
      Sign in to access the monitoring dashboard.
    </p>

    ${errorMessage}

    <form method="POST" action="/__login">

      <input
        type="hidden"
        name="next"
        value="${escapeHtml(safeNext)}"
      >

      <label for="username">
        Username
      </label>

      <input
        id="username"
        name="username"
        type="text"
        autocomplete="username"
        required
      >

      <label for="password">
        Password
      </label>

      <input
        id="password"
        name="password"
        type="password"
        autocomplete="current-password"
        required
      >

      <label class="remember">
        <input
          type="checkbox"
          name="remember"
        >
        Remember me
      </label>

      <button type="submit">
        Sign in
      </button>

    </form>

    <div class="footer">
      Authorized users only
    </div>

  </div>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=UTF-8",
      "Cache-Control": "no-store",
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
    },
  });
}


// =============================================================
// HELPERS
// =============================================================

function parseCookies(cookieHeader) {
  const result = {};

  for (const part of cookieHeader.split(";")) {
    const index = part.indexOf("=");

    if (index === -1) continue;

    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();

    if (key) {
      result[key] = value;
    }
  }

  return result;
}


function safeRedirect(value) {
  const target = String(value || "/");

  // Only allow redirects inside our own site. Browsers treat "\" like "/",
  // so "/\evil.com" would become the protocol-relative "//evil.com".
  // Reject backslashes, control characters and any encoded form of either.
  let decoded = target;
  try {
    decoded = decodeURIComponent(target);
  } catch {
    return "/";
  }
  if (
    !target.startsWith("/") ||
    target.startsWith("//") ||
    /[\\\u0000-\u001f\u007f]/.test(target) ||
    /[\\\u0000-\u001f\u007f]/.test(decoded) ||
    decoded.startsWith("//")
  ) {
    return "/";
  }

  if (
    target.startsWith("/__login") ||
    target.startsWith("/__logout")
  ) {
    return "/";
  }

  return target;
}


function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=UTF-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}


function textToBase64Url(text) {
  return bytesToBase64Url(
    new TextEncoder().encode(text)
  );
}


function bytesToBase64Url(bytes) {
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}


function base64UrlToText(value) {
  let base64 = value
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  while (base64.length % 4) {
    base64 += "=";
  }

  const binary = atob(base64);

  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return new TextDecoder().decode(bytes);
}


function secureStringEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") {
    return false;
  }

  if (a.length !== b.length) {
    return false;
  }

  let result = 0;

  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return result === 0;
}


function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}


// -------------------------------------------------------------
// Official-site relay
// -------------------------------------------------------------
// barq.com rejects requests from GitHub-hosted runners at its edge but answers
// Cloudflare Workers normally. The monitor sends `GET /__relay?url=<official URL>`
// with the RELAY_TOKEN secret; anything else gets a plain 404 so the endpoint is
// indistinguishable from a missing page. Only hosts in RELAY_HOSTS are reachable,
// paths that robots.txt disallows are refused, and redirects are followed only
// while they stay on an allowed host.
const RELAY_HOSTS = new Set(["barq.com", "www.barq.com"]);
// barq: everything robots.txt allows. (tiqmo was tried on 2026-12-02 and does not answer Workers.)
const RELAY_PATH_RULES = {
  "barq.com": barqRelayPath,
  "www.barq.com": barqRelayPath,
};
const RELAY_BLOCKED_PATHS = [/^\/api\//i, /^\/_next\//i];
const RELAY_ALLOWED_PATHS = [/^\/api\/media\//i, /^\/_next\/static\//i, /^\/_next\/image/i];
function barqRelayPath(path) {
  return !(RELAY_BLOCKED_PATHS.some((rule) => rule.test(path)) && !RELAY_ALLOWED_PATHS.some((rule) => rule.test(path)));
}
const RELAY_MAX_REDIRECTS = 5;
const RELAY_TIMEOUT_MS = 20000;
const RELAY_USER_AGENT = "Mozilla/5.0 (compatible; CompetitorMonitor/5.18; +https://competitor-monitors.com)";

function relayNotFound() {
  return new Response("Not found", {
    status: 404,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function relayTarget(value) {
  let target;
  try {
    target = new URL(String(value || ""));
  } catch {
    return null;
  }
  if (target.protocol !== "https:" || target.username || target.password || target.port) {
    return null;
  }
  const host = target.hostname.toLowerCase();
  if (!RELAY_HOSTS.has(host) || typeof RELAY_PATH_RULES[host] !== "function") {
    return null;
  }
  return RELAY_PATH_RULES[host](target.pathname) ? target : null;
}

async function handleRelay(request, env) {
  const expected = String(env?.RELAY_TOKEN || "").trim();
  const supplied = String(request.headers.get("X-Relay-Token") || "").trim();
  if (!expected || expected.length < 32 || !secureStringEqual(supplied, expected)) {
    return relayNotFound();
  }
  if (request.method !== "GET") {
    return new Response("Method not allowed", { status: 405, headers: { Allow: "GET", "Cache-Control": "no-store" } });
  }
  let target = relayTarget(new URL(request.url).searchParams.get("url"));
  if (!target) {
    return jsonResponse({ error: "relay_target_not_allowed" }, 400, { "Cache-Control": "no-store" });
  }
  const headers = {
    "User-Agent": RELAY_USER_AGENT,
    Accept: request.headers.get("Accept") || "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": request.headers.get("Accept-Language") || "ar,en;q=0.9",
  };
  let upstream;
  for (let hop = 0; hop <= RELAY_MAX_REDIRECTS; hop++) {
    try {
      upstream = await fetch(target.toString(), { method: "GET", headers, redirect: "manual", signal: AbortSignal.timeout(RELAY_TIMEOUT_MS) });
    } catch {
      return jsonResponse({ error: "relay_upstream_unreachable" }, 502, { "Cache-Control": "no-store" });
    }
    const location = upstream.headers.get("Location");
    if (upstream.status < 300 || upstream.status > 399 || !location) {
      break;
    }
    const next = relayTarget(new URL(location, target).toString());
    if (!next || hop === RELAY_MAX_REDIRECTS) {
      return jsonResponse({ error: "relay_redirect_not_allowed" }, 502, { "Cache-Control": "no-store" });
    }
    target = next;
  }
  const responseHeaders = new Headers({
    "Content-Type": upstream.headers.get("Content-Type") || "application/octet-stream",
    "Cache-Control": "no-store",
    "X-Relay-Final-Url": target.toString(),
    "X-Relay-Upstream-Status": String(upstream.status),
    "X-Content-Type-Options": "nosniff",
  });
  const lastModified = upstream.headers.get("Last-Modified");
  if (lastModified) {
    responseHeaders.set("Last-Modified", lastModified);
  }
  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}
