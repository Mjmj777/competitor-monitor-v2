// Temporary diagnostic Worker: can Cloudflare's network reach barq.com?
// Deployed as a separate Worker ("barq-probe") and deleted by the same job.
const URLS = [
  "https://barq.com/robots.txt",
  "https://barq.com/ar/offers/",
  "https://barq.com/en/offers/",
  "https://barq.com/sitemap.xml",
  "https://barq.com/llms.txt",
];
const BROWSER = {
  "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
  "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "accept-language": "ar,en;q=0.8",
};
async function probe(url, headers) {
  const t = Date.now();
  try {
    const r = await fetch(url, { headers, redirect: "follow" });
    const body = await r.text();
    return {
      url, status: r.status, ms: Date.now() - t, final_url: r.url,
      server: r.headers.get("server"), cf_mitigated: r.headers.get("cf-mitigated"),
      content_type: r.headers.get("content-type"), bytes: body.length,
      title: (body.match(/<title[^>]*>([^<]*)/i) || [, ""])[1].trim().slice(0, 120),
      offer_links: (body.match(/href="[^"]*\/offers?\/[^"]+"/gi) || []).length,
      challenge: /cf-chl|challenge-platform|Just a moment/i.test(body),
      head: body.slice(0, 300),
    };
  } catch (e) { return { url, error: String(e) }; }
}
export default {
  async fetch() {
    const out = { browser_headers: [], default_headers: [] };
    for (const u of URLS) out.browser_headers.push(await probe(u, BROWSER));
    for (const u of URLS.slice(0, 2)) out.default_headers.push(await probe(u, {}));
    return new Response(JSON.stringify(out, null, 2), { headers: { "content-type": "application/json" } });
  },
};
