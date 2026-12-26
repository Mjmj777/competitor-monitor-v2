(() => {
  "use strict";

  const C = window.CM;
  const state = {
    data: null,
    tab: "campaign",
    visible: 40,
    campaignChangePeriod: 30,
    campaignChangeCustom: { from: "", to: "" },
    socialPeriod: 7,
    socialPlatform: "",
    marketEventFilter: "",
    filters: { q: "", competitor: "", category: "", source: "", reviewReason: "" },
  };
  // ---- Scope home: fan hero + campaigns explorer (the only home layout) ----
  const scope = { type: "campaign", comp: "", off: new Set(), tab: "all", page: 1, perPage: 4 };
  const DAY = 86400000;
  const isAr = () => C.language() === "ar";
  const catName = (id) => { const c = (state.data.categories || []).find((x) => x.id === id); return c ? (isAr() ? c.name_ar : c.name_en) || id : id; };
  const scopeBase = () => state.data.items.filter((i) => i.active !== false && i.source_type !== "social" && (i.content_type === "campaign" || i.content_type === "merchant_offer"));
  const daysLeft = (item) => { if (!item.end_date) return null; const end = validDate(item.end_date); return end ? Math.ceil((end.getTime() - Date.now()) / DAY) : null; };
  const isNew = (item) => { const t = Date.parse(item.first_seen || ""); return Number.isFinite(t) && Date.now() - t <= 7 * DAY; };
  const itemCat = (item) => item.primary_category || "other";
  const scopeRows = (ignore = {}) => scopeBase().filter((i) =>
    i.content_type === scope.type
    && (ignore.comp || !scope.comp || i.competitor_id === scope.comp)
    && (ignore.cat || !scope.off.has(itemCat(i)))
    && (ignore.tab || scope.tab === "all" || (scope.tab === "new" && isNew(i)) || (scope.tab === "soon" && daysLeft(i) !== null && daysLeft(i) >= 0 && daysLeft(i) <= 14)));
  const scopeSort = (rows) => rows.slice().sort((a, b) => (daysLeft(a) === null) - (daysLeft(b) === null) || (daysLeft(a) ?? 0) - (daysLeft(b) ?? 0));
  const lightLogo = (id) => `assets/logos/${String(id).replace(/[^a-z0-9-]/gi, "")}.webp?v=2`;
  const logoTile = (item) => C.el("div", { class: "sc-tile", style: `--c:${C.competitorColor(item.competitor_id)}` }, C.el("img", { src: C.competitorLogo(item.competitor_id), alt: "" }));
  function scopeMedia(item, cls) {
    const box = C.el("div", { class: cls }, logoTile(item));
    const thumb = C.offerThumbnail(item);
    if (thumb) {
      const img = C.el("img", { class: "sc-cover", src: thumb.url, alt: "", loading: "lazy", referrerpolicy: "no-referrer" });
      img.onerror = () => img.remove();
      box.appendChild(img);
    }
    return box;
  }
  function scopeCard(item) {
    const comp = C.byId(state.data.competitors)[item.competitor_id];
    const d = daysLeft(item);
    const when = d === null ? C.t("scNoEnd") : d < 0 ? C.formatDate(item.end_date) : d <= 14 ? C.t("scDaysLeft").replace("{n}", String(d)) : `${C.t("scEnds")} ${C.formatDate(item.end_date)}`;
    const thumb = C.offerThumbnail(item);
    const media = scopeMedia(item, "sc-card__media");
    if (isNew(item)) media.appendChild(C.el("span", { class: "sc-badge sc-badge--new" }, C.t("scNew")));
    else if (thumb && thumb.kind === "post") media.appendChild(C.el("span", { class: "sc-badge" }, C.t("scFromPost")));
    return C.el("a", { class: "sc-card", href: `item.html?id=${encodeURIComponent(item.id)}` },
      C.el("header", {}, C.el("span", { class: "sc-lg" }, C.el("img", { src: lightLogo(item.competitor_id), alt: "" })), C.el("strong", {}, C.competitorName(comp))),
      media,
      C.el("h3", {}, item.title || "—"),
      C.el("footer", {}, C.el("span", { class: "sc-chip", style: `--c:${CATEGORY_COLORS[itemCat(item)] || "#a3abb8"}` }, catName(itemCat(item))), C.el("span", { class: `sc-when${d !== null && d >= 0 && d <= 14 ? " is-hot" : ""}` }, when)));
  }
  function renderScopeFan() {
    const box = document.getElementById("sc-fan");
    if (!box) return;
    C.clear(box);
    // One card per competitor: its latest campaign with a working image; else its latest campaign.
    const stamp = (i) => Date.parse(i.first_seen || i.published_at || i.start_date || i.last_changed || "") || 0;
    const probe = (url) => new Promise((resolve) => { const im = new Image(); const timer = setTimeout(() => resolve(false), 5000); im.onload = () => { clearTimeout(timer); resolve(true); }; im.onerror = () => { clearTimeout(timer); resolve(false); }; im.referrerPolicy = "no-referrer"; im.src = url; });
    const token = (renderScopeFan.token = (renderScopeFan.token || 0) + 1);
    Promise.all(state.data.competitors.map(async (comp) => {
      const all = scopeBase().filter((i) => i.competitor_id === comp.id && i.content_type === "campaign").sort((x, y) => stamp(y) - stamp(x));
      for (const item of all.filter((i) => C.offerThumbnail(i)).slice(0, 12)) { if (await probe(C.offerThumbnail(item).url)) return item; }
      return all[0] || null; // no working image at all: show its latest campaign on a logo tile
    })).then((found) => { if (token === renderScopeFan.token) drawFan(found.filter(Boolean).sort((x, y) => stamp(y) - stamp(x))); });
    drawStats();
  }
  function drawFan(picks) {
    const box = document.getElementById("sc-fan");
    C.clear(box);
    const mid = (picks.length - 1) / 2;
    picks.forEach((item, idx) => {
      const k = idx - mid;
      box.appendChild(C.el("a", { class: "sc-fan__card", href: `item.html?id=${encodeURIComponent(item.id)}`, style: `--k:${k};--z:${20 - Math.abs(Math.round(k))}` }, scopeMedia(item, "sc-fan__img"), C.el("div", { class: "sc-fan__body" }, C.el("strong", {}, String(item.title || "").slice(0, 52)), C.el("small", {}, C.competitorName(C.byId(state.data.competitors)[item.competitor_id])))));
    });
  }
  function drawStats() {
    const camps = scopeBase().filter((i) => i.content_type === "campaign");
    const stats = document.getElementById("sc-hero-stats");
    C.clear(stats);
    [[camps.length, C.t("scActiveCampaigns")], [camps.filter((i) => daysLeft(i) !== null && daysLeft(i) >= 0 && daysLeft(i) <= 14).length, C.t("scSoon")], [camps.filter(isNew).length, C.t("scNew")]].forEach(([n, l]) => stats.appendChild(C.el("div", {}, C.el("b", {}, String(n)), C.el("span", {}, l))));
  }
  function renderScope() {
    const box = document.getElementById("scope-home");
    if (!box || !state.data) return;
    const left = document.getElementById("sc-competitors"); C.clear(left);
    const typeRows = scopeBase().filter((i) => i.content_type === scope.type);
    state.data.competitors.map((c) => ({ c, n: typeRows.filter((i) => i.competitor_id === c.id).length, w: typeRows.filter((i) => i.competitor_id === c.id && isNew(i)).length }))
      .sort((a, b) => b.n - a.n).forEach(({ c, n, w }) => {
        const row = C.el("div", { class: `sc-comp${scope.comp === c.id ? " is-on" : ""}`, role: "button", tabindex: "0" },
          C.el("span", { class: "sc-lg sc-lg--l" }, C.el("img", { src: lightLogo(c.id), alt: "" })),
          C.el("span", { class: "sc-comp__n" }, C.competitorName(c)), C.el("b", { class: "sc-num" }, String(n)), C.el("span", { class: `sc-delta${w ? " is-up" : ""}` }, w ? `+${w}` : "—"),
          C.el("a", { class: "sc-go", href: `competitor.html?id=${c.id}`, title: C.competitorName(c), onclick: (e) => e.stopPropagation() }, "↗"));
        if (C.isAdmin()) row.appendChild(C.el("button", { type: "button", class: "sc-refresh", "data-refresh-control": "true", title: C.t("checkNow"), onclick: (e) => { e.stopPropagation(); C.triggerRefresh(c.id, e.currentTarget); } }, "⟳"));
        const pick = () => { scope.comp = scope.comp === c.id ? "" : c.id; scope.page = 1; renderScope(); };
        row.onclick = pick; row.onkeydown = (e) => { if (e.key === "Enter") pick(); };
        left.appendChild(row);
      });
    const cats = document.getElementById("sc-cats"); C.clear(cats);
    const catPool = scopeRows({ cat: true });
    Object.keys(CATEGORY_COLORS).concat(["merchant"]).filter((id, i, a) => a.indexOf(id) === i && catPool.some((r) => itemCat(r) === id)).forEach((id) => {
      const off = scope.off.has(id);
      const input = C.el("input", { type: "checkbox", onchange: () => { off ? scope.off.delete(id) : scope.off.add(id); scope.page = 1; renderScope(); } });
      input.checked = !off;
      cats.appendChild(C.el("label", { class: `sc-check${off ? " is-off" : ""}` }, input, C.el("i", { style: `--c:${CATEGORY_COLORS[id] || "#b79cff"}` }), C.el("span", {}, catName(id)), C.el("em", {}, String(catPool.filter((r) => itemCat(r) === id).length))));
    });
    const rows = scopeSort(scopeRows());
    const pages = Math.max(1, Math.ceil(rows.length / scope.perPage));
    scope.page = Math.min(scope.page, pages);
    document.getElementById("sc-title").textContent = scope.type === "campaign" ? C.t("scActiveCampaigns") : C.t("scMerchantOffers");
    document.getElementById("sc-count").textContent = String(rows.length);
    document.querySelectorAll("[data-sc-type]").forEach((b) => b.classList.toggle("is-on", b.dataset.scType === scope.type));
    document.querySelectorAll("[data-sc-tab]").forEach((b) => b.classList.toggle("is-on", b.dataset.scTab === scope.tab));
    const grid = document.getElementById("sc-grid"); C.clear(grid);
    rows.slice((scope.page - 1) * scope.perPage, scope.page * scope.perPage).forEach((i) => grid.appendChild(scopeCard(i)));
    if (!rows.length) grid.appendChild(C.el("div", { class: "sc-empty" }, C.t("scNothing")));
    const pg = document.getElementById("sc-pages"); C.clear(pg);
    const shown = []; for (let p = 1; p <= pages; p++) if (p <= 3 || p === pages || Math.abs(p - scope.page) <= 1) shown.push(p);
    let last = 0;
    shown.forEach((p) => { if (p - last > 1) pg.appendChild(C.el("span", {}, "…")); last = p; pg.appendChild(C.el("button", { type: "button", class: p === scope.page ? "is-on" : "", onclick: () => { scope.page = p; renderScope(); } }, String(p))); });
    pg.hidden = pages < 2;
    const bars = document.getElementById("sc-bars"); C.clear(bars);
    const byCat = {}; rows.forEach((r) => { byCat[itemCat(r)] = (byCat[itemCat(r)] || 0) + 1; });
    const max = Math.max(1, ...Object.values(byCat));
    Object.entries(byCat).sort((a, b) => b[1] - a[1]).forEach(([id, n]) => bars.appendChild(C.el("div", { class: "sc-bar" }, C.el("span", {}, catName(id)), C.el("i", { style: `width:${Math.max(6, n / max * 100)}%;background:${CATEGORY_COLORS[id] || "#b79cff"}` }), C.el("b", {}, String(n)))));
    const posts = document.getElementById("sc-posts"); C.clear(posts);
    const ICON = { instagram: "IG", x: "X", facebook: "f", tiktok: "TT" };
    state.data.items.filter((i) => i.source_type === "social" && i.published_at && (!scope.comp || i.competitor_id === scope.comp))
      .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at)).slice(0, 4)
      .forEach((p) => posts.appendChild(C.el("a", { class: "sc-post", href: p.link || "#", target: "_blank", rel: "noopener" }, C.el("span", { class: "sc-post__ic" }, ICON[p.platform] || "•"), C.el("div", {}, C.el("strong", {}, C.competitorName(C.byId(state.data.competitors)[p.competitor_id])), C.el("small", {}, ` · ${C.timeAgo(p.published_at)}`), C.el("p", {}, String(p.snippet || p.title || "").slice(0, 140))))));
    const sug = document.getElementById("sc-suggest");
    if (sug) {
      const n = state.data.items.filter((i) => i.active !== false && i.content_type === "review" && (i.review_reasons || []).includes("potential_merchant_offer_unmatched")).length;
      sug.hidden = !(C.isAdmin() && n);
      sug.textContent = C.t("scSuggest").replace("{n}", String(n));
    }
  }
  function bindScope() {
    document.querySelectorAll("[data-sc-type]").forEach((b) => b.onclick = () => { scope.type = b.dataset.scType; scope.page = 1; renderScope(); });
    document.querySelectorAll("[data-sc-tab]").forEach((b) => b.onclick = () => { scope.tab = b.dataset.scTab; scope.page = 1; renderScope(); });
    const hash = () => { if (location.hash === "#merchant-offers") { scope.type = "merchant_offer"; scope.page = 1; renderScope(); document.getElementById("scope-home")?.scrollIntoView(); } };
    window.addEventListener("hashchange", hash); hash();
  }

  const CATEGORY_COLORS = {
    remittance: "#2f55d4",
    card: "#8b6cff",
    musaned: "#f5a524",
    engagement: "#ef5b8b",
    sadad: "#14b8a6",
    other: "#a3abb8",
  };

  const kpi = (label, value, detail, kind = "default") =>
    C.el(
      "article",
      { class: `kpi-card kpi-card--${kind}` },
      C.el("span", { class: "kpi-card__label" }, label),
      C.el("strong", {}, String(value)),
      C.el("small", {}, detail),
    );

  function campaigns() {
    return C.activeCampaigns(state.data.items);
  }

  function merchants() {
    return C.activeMerchants(state.data.items);
  }

  function validDate(value) {
    const parsed = new Date(value || 0);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  function ageInDays(value) {
    const parsed = validDate(value);
    return parsed ? (Date.now() - parsed.getTime()) / 86400000 : Number.POSITIVE_INFINITY;
  }

  function inAgeRange(value, fromDays, toDays) {
    const age = ageInDays(value);
    return age >= fromDays && age < toDays;
  }

  function inCampaignChangePeriod(value) {
    const parsed = validDate(value);
    if (!parsed) return false;
    const { from, to } = state.campaignChangeCustom;
    if (from && to) return parsed >= new Date(`${from}T00:00:00Z`) && parsed <= new Date(`${to}T23:59:59Z`);
    return inAgeRange(value, 0, state.campaignChangePeriod);
  }

  function socialDate(item) {
    return item.published_at || item.first_seen || item.last_changed;
  }

  function renderKpis() {
    const s = state.data.stats || {};
    const grid = document.getElementById("kpi-grid");
    C.clear(grid);
    const expiring7 = campaigns().filter((item) => {
      const end = validDate(item.end_date);
      const days = end ? (end.getTime() - Date.now()) / 86400000 : -1;
      return days >= 0 && days <= 7;
    }).length;
    const rows = [
      [C.t("activeCampaigns"), s.active_campaigns || campaigns().length, C.t("activeCampaignsDetail"), "primary"],
      [C.t("merchantPortfolio"), s.merchant_offers || merchants().length, C.t("merchantPortfolioDetail"), "gold"],
      [C.t("remittanceCampaigns"), s.remittance_campaigns || 0, C.t("remittance"), "blue"],
      [C.t("upcomingExpiries7d"), expiring7, C.t("expiryRisk"), expiring7 ? "danger" : "default"],
      [C.t("socialPosts7d"), s.social_posts_7d || 0, C.t("channelActivity7d"), "purple"],
    ];
    if (C.isAdmin()) {
      rows.push([C.t("reviewRequired"), s.review_required || 0, C.t("review"), s.review_required ? "warning" : "default"]);
    }
    rows.forEach((row) => grid.appendChild(kpi(...row)));
  }

  function summaryCard(title, content, wide = false) {
    const card = C.el("article", { class: `summary-card${wide ? " summary-card--wide" : ""}` }, C.el("h3", {}, title));
    if (Array.isArray(content)) card.appendChild(C.el("ul", {}, content.map((item) => C.el("li", {}, item))));
    else card.appendChild(C.el("p", {}, content || "—"));
    return card;
  }

  function renderSummary() {
    const summary = state.data.ai_summary || {};
    const box = document.getElementById("ai-summary");
    C.clear(box);
    if (summary.executive_view) {
      box.append(
        summaryCard(C.t("executiveView"), summary.executive_view, true),
        summaryCard(C.t("keyMarketDevelopments"), summary.key_developments || []),
        summaryCard(C.t("managementAttention"), summary.management_attention || []),
        summaryCard(C.t("recommendedActions"), summary.recommended_actions || []),
        summaryCard(C.t("portfolioInsight"), summary.portfolio_insight || ""),
      );
      return;
    }
    // Backward compatibility while a newly deployed frontend waits for the next data refresh.
    box.append(
      summaryCard(C.t("whatChanged"), summary.what_changed || []),
      summaryCard(C.t("whyMatters"), summary.why_it_matters || []),
      summaryCard(C.t("managementTakeaway"), summary.management_takeaway || "", true),
    );
    const categories = (summary.category_snapshot || []).map((item) => `${item.category}: ${item.summary}`);
    if (categories.length) box.append(summaryCard(C.t("categorySnapshot"), categories, true));
  }

  function selectTab(tab) {
    state.tab = tab;
    document.querySelectorAll("#content-tabs .tab").forEach((node) => { const selected = node.dataset.type === tab; node.classList.toggle("is-active", selected); node.setAttribute("aria-selected", String(selected)); });
  }

  function applyChartFilters(competitor = "", category = "", tab = "campaign") {
    state.marketEventFilter = "";
    state.filters.competitor = competitor;
    state.filters.category = category;
    const competitorSelect = document.getElementById("competitor-filter");
    const categorySelect = document.getElementById("category-filter");
    if (competitorSelect) competitorSelect.value = competitor;
    if (categorySelect) categorySelect.value = category;
    selectTab(tab);
    resetList();
    document.getElementById("content-tabs")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function applyMarketEventFilter(competitor, eventType) {
    state.marketEventFilter = eventType;
    state.filters.competitor = competitor;
    state.filters.category = "";
    document.getElementById("competitor-filter").value = competitor;
    document.getElementById("category-filter").value = "";
    selectTab("campaign");
    resetList();
    document.getElementById("content-tabs")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function campaignChangeValues(competitorId) {
    const records = state.data.items.filter((item) => item.content_type === "campaign" && item.competitor_id === competitorId);
    return {
      new: records.filter((item) => !item.review_required && inCampaignChangePeriod(item.market_launch_date)).length,
      updated: records.filter((item) => inCampaignChangePeriod(item.market_last_changed)).length,
      expired: records.filter((item) => item.active === false && inCampaignChangePeriod(item.market_expiry_date || item.end_date)).length,
    };
  }

  function renderSocialChart() {
    const period = state.socialPeriod;
    const platform = state.socialPlatform;
    const social = C.socialPosts(state.data.items).filter((item) => !platform || item.platform === platform);
    const rows = state.data.competitors.map((competitor) => {
      const competitorPosts = social.filter((item) => item.competitor_id === competitor.id);
      return {
        id: competitor.id,
        label: C.competitorName(competitor),
        values: {
          current: competitorPosts.filter((item) => inAgeRange(socialDate(item), 0, period)).length,
          previous: competitorPosts.filter((item) => inAgeRange(socialDate(item), period, period * 2)).length,
        },
        colors: { current: C.competitorColor(competitor.id), previous: "#cbd5e1" },
        tooltips: {
          current: `${C.competitorName(competitor)} · ${C.t("currentPeriod")}: ${competitorPosts.filter((item) => inAgeRange(socialDate(item), 0, period)).length} · ${C.t("selectToView")}`,
          previous: `${C.competitorName(competitor)} · ${C.t("previousPeriod")}: ${competitorPosts.filter((item) => inAgeRange(socialDate(item), period, period * 2)).length}`,
        },
        onClick: () => applyChartFilters(competitor.id, "", "posts"),
      };
    });

    rows.sort((a, b) => b.values.current - a.values.current || b.values.previous - a.values.previous);
    C.renderGroupedBarChart(
      document.getElementById("channel-chart"),
      rows,
      [
        { id: "current", label: C.t("currentPeriod"), color: "#2457d6" },
        { id: "previous", label: C.t("previousPeriod"), color: "#cbd5e1" },
      ],
    );

    const current = rows.reduce((sum, row) => sum + row.values.current, 0);
    const previous = rows.reduce((sum, row) => sum + row.values.previous, 0);
    const delta = previous ? Math.round(((current - previous) / previous) * 100) : current ? null : 0;
    const trend = delta === null || delta > 0 ? "is-up" : delta < 0 ? "is-down" : "is-flat";
    const trendLabel = delta === null || delta > 0 ? C.t("comparisonUp") : delta < 0 ? C.t("comparisonDown") : C.t("comparisonFlat");
    const trendValue = delta === null ? `+${current}` : `${delta > 0 ? "+" : ""}${delta}%`;
    const summary = document.getElementById("social-comparison-summary");
    C.clear(summary);
    summary.append(
      C.el("span", {}, `${C.t("currentPeriod")}: ${current}`),
      C.el("span", {}, `${C.t("previousPeriod")}: ${previous}`),
      C.el("span", { class: trend }, `${trendLabel}: ${trendValue}`),
    );
  }

  function renderCharts() {
    const competitors = state.data.competitors;
    const activeCampaigns = campaigns();
    const activeMerchants = merchants();
    const categories = state.data.categories.filter((item) => item.id !== "merchant");
    const campaignCounts = C.countBy(activeCampaigns, (item) => item.competitor_id);
    const changeTitle = document.getElementById("campaign-changes-title");
    const changeNote = document.getElementById("campaign-changes-note");
    if (changeTitle) changeTitle.textContent = C.t("campaignChanges");
    if (changeNote) {
      const custom = state.campaignChangeCustom;
      changeNote.textContent = custom.from && custom.to
        ? `${C.t("verifiedChangesOnly")} · ${C.formatDate(custom.from)} — ${C.formatDate(custom.to)}`
        : C.t("campaignChangesNote").replace("{days}", String(state.campaignChangePeriod));
    }

    C.renderRibbonChart(
      document.getElementById("campaigns-chart"),
      competitors.map((competitor) => {
        const rows = activeCampaigns.filter((item) => item.competitor_id === competitor.id);
        const expiring = rows.filter((item) => { const end = validDate(item.end_date); const days = end ? (end.getTime() - Date.now()) / 86400000 : -1; return days >= 0 && days <= 7; }).length;
        const values = {};
        categories.forEach((category) => { values[category.id] = rows.filter((item) => item.campaign_category === category.id).length; });
        return { id: competitor.id, label: C.competitorName(competitor), values, href: `competitor.html?id=${competitor.id}`, tooltip: `${C.competitorName(competitor)}: ${rows.length}${expiring ? `\n${C.t("upcomingExpiries7d")}: ${expiring}` : ""}` };
      }).sort((a, b) => Object.values(b.values).reduce((x, y) => x + y, 0) - Object.values(a.values).reduce((x, y) => x + y, 0)),
      categories.map((category) => ({ id: category.id, label: C.taxonomyName(category), color: CATEGORY_COLORS[category.id] || "#a3abb8" })),
      { logo: (id) => C.competitorLogo(id), onSegmentClick: (competitor, category) => applyChartFilters(competitor.id, category.id) },
    );

    C.renderStackedBarChart(
      document.getElementById("changes-chart"),
      competitors.map((competitor) => ({
        id: competitor.id,
        label: C.competitorName(competitor),
        href: `competitor.html?id=${competitor.id}`,
        values: campaignChangeValues(competitor.id),
      })),
      [
        { id: "new", label: C.t("newStatus"), color: "#16a34a" },
        { id: "updated", label: C.t("updatedStatus"), color: "#2563eb" },
        { id: "expired", label: C.t("expiredStatus"), color: "#dc2626" },
      ],
      { normalize: false, onSegmentClick: (competitor, eventType) => applyMarketEventFilter(competitor.id, eventType.id) },
    );

    const categorySeries = categories.map((category) => ({
      id: category.id,
      label: C.taxonomyName(category),
      color: CATEGORY_COLORS[category.id] || "#64748b",
    }));
    const categoryCounts = C.countBy(activeCampaigns, (item) => item.campaign_category);
    C.renderDonutChart(
      document.getElementById("category-chart"),
      categories.map((category) => {
        const value = categoryCounts.get(category.id) || 0;
        const leaders = competitors.map((competitor) => ({ name: C.competitorName(competitor), value: activeCampaigns.filter((item) => item.competitor_id === competitor.id && item.campaign_category === category.id).length })).sort((a, b) => b.value - a.value);
        const share = activeCampaigns.length ? Math.round(value / activeCampaigns.length * 100) : 0;
        return { id: category.id, label: C.taxonomyName(category), value, color: CATEGORY_COLORS[category.id] || "#64748b", tooltip: `${C.taxonomyName(category)}: ${value} (${share}% ${C.t("shareOfActive")})${leaders[0]?.value ? `\n${C.t("highestCompetitor")}: ${leaders[0].name} — ${leaders[0].value}` : ""}\n${C.t("selectToView")}`, onClick: () => applyChartFilters("", category.id) };
      }),
      { centerLabel: C.t("activeCampaigns") },
    );

    C.renderMatrix(
      document.getElementById("coverage-matrix"),
      competitors.map((competitor) => ({ id: competitor.id, label: C.competitorName(competitor), href: `competitor.html?id=${competitor.id}` })),
      categorySeries,
      (competitor, category) => activeCampaigns.filter((item) => item.competitor_id === competitor.id && item.campaign_category === category.id).length,
      { onCellClick: (competitor, category) => applyChartFilters(competitor.id, category.id) },
    );

    C.renderColumnChart(
      document.getElementById("remittance-chart"),
      competitors.map((competitor) => { const rows = activeCampaigns.filter((item) => item.competitor_id === competitor.id && item.campaign_category === "remittance"); return { id: competitor.id, label: C.competitorName(competitor), value: rows.length, color: C.competitorColor(competitor.id), tooltip: `${C.competitorName(competitor)} · ${C.t("remittanceCampaigns")}: ${rows.length}\n${C.t("selectToView")}`, onClick: () => applyChartFilters(competitor.id, "remittance") }; }),
      { keepZero: true },
    );

    C.renderBarChart(
      document.getElementById("merchant-chart"),
      competitors.map((competitor) => ({
        id: competitor.id,
        label: C.competitorName(competitor),
        value: activeMerchants.filter((item) => item.competitor_id === competitor.id).length,
        color: C.competitorColor(competitor.id),
        onClick: () => applyChartFilters(competitor.id, "", "merchant_offer"),
      })),
      { keepZero: true },
    );

    const mechanics = C.countBy(activeCampaigns, (item) => item.mechanic_tags || []);
    C.renderBarChart(
      document.getElementById("mechanics-chart"),
      (state.data.mechanic_types || []).map((mechanic, index) => ({
        label: C.taxonomyName(mechanic),
        value: mechanics.get(mechanic.id) || 0,
        color: ["#0f766e", "#2563eb", "#7c3aed", "#d97706", "#d94676", "#64748b"][index % 6],
      })),
      { keepZero: true },
    );

    const allCampaignRecords = state.data.items.filter((item) => item.content_type === "campaign");
    C.renderStackedBarChart(
      document.getElementById("expiry-chart"),
      competitors.map((competitor) => {
        const records = allCampaignRecords.filter((item) => item.competitor_id === competitor.id);
        return {
          id: competitor.id,
          label: C.competitorName(competitor),
          href: `competitor.html?id=${competitor.id}`,
          values: {
            seven: records.filter((item) => item.active !== false && /≤7/.test(item.current_status || "")).length,
            thirty: records.filter((item) => item.active !== false && /8–30/.test(item.current_status || "")).length,
            noend: records.filter((item) => item.active !== false && item.current_status === "End Date Not Stated").length,
            expired: records.filter((item) => (item.current_status === "Expired" || item.active === false) && inAgeRange(item.end_date || item.last_changed, 0, 30)).length,
          },
        };
      }),
      [
        { id: "seven", label: C.t("expiring7"), color: "#dc2626" },
        { id: "thirty", label: C.t("expiring30"), color: "#f59e0b" },
        { id: "noend", label: C.t("noEndDate"), color: "#64748b" },
        { id: "expired", label: C.t("expiredStatus"), color: "#7f1d1d" },
      ],
      { normalize: false },
    );

    renderSocialChart();
  }

  function renderDecisionSignals() {
    const now = Date.now();
    const competitors = C.byId(state.data.competitors);
    const upcoming = campaigns().map((item) => ({ item, end: validDate(item.end_date) })).filter((row) => row.end && row.end.getTime() >= now && row.end.getTime() - now <= 7 * 86400000).sort((a, b) => a.end - b.end);
    const expiryBox = document.getElementById("upcoming-expiries");
    document.getElementById("upcoming-expiry-count").textContent = String(upcoming.length);
    C.clear(expiryBox);
    if (!upcoming.length) expiryBox.appendChild(C.el("div", { class: "empty-state empty-state--compact" }, C.t("noUpcomingExpiries")));
    upcoming.forEach(({ item, end }) => {
      const days = Math.max(0, Math.ceil((end.getTime() - now) / 86400000));
      expiryBox.appendChild(C.el("a", { class: "decision-row", href: `item.html?id=${encodeURIComponent(item.id)}` }, C.el("span", { class: "decision-row__marker decision-row__marker--expiry" }, String(days)), C.el("span", { class: "decision-row__body" }, C.el("strong", {}, item.title || "—"), C.el("small", {}, `${C.competitorName(competitors[item.competitor_id])} · ${C.formatDate(item.end_date)}`)), C.el("span", { class: "decision-row__meta" }, days ? `${days} ${C.t("daysRemaining")}` : C.t("expiresToday"))));
    });

    const events = [];
    state.data.items.filter((item) => item.content_type === "campaign" && !item.review_required).forEach((item) => {
      if (inAgeRange(item.market_launch_date, 0, 30)) events.push({ item, type: "new", at: item.market_launch_date });
      if (inAgeRange(item.market_last_changed, 0, 30)) events.push({ item, type: "updated", at: item.market_last_changed });
      if (item.active === false && inAgeRange(item.market_expiry_date || item.end_date, 0, 30)) events.push({ item, type: "expired", at: item.market_expiry_date || item.end_date });
    });
    events.sort((a, b) => new Date(b.at) - new Date(a.at));
    const changesBox = document.getElementById("recent-market-changes");
    C.clear(changesBox);
    if (!events.length) changesBox.appendChild(C.el("div", { class: "empty-state empty-state--compact" }, C.t("noRecentMarketChanges")));
    events.slice(0, 5).forEach(({ item, type, at }) => changesBox.appendChild(C.el("a", { class: "decision-row", href: `item.html?id=${encodeURIComponent(item.id)}` }, C.el("span", { class: `decision-row__marker decision-row__marker--${type}` }, type === "new" ? "+" : type === "updated" ? "↻" : "−"), C.el("span", { class: "decision-row__body" }, C.el("strong", {}, item.title || "—"), C.el("small", {}, C.competitorName(competitors[item.competitor_id]))), C.el("span", { class: "decision-row__meta" }, `${C.t(`${type}Status`)} · ${C.formatDate(at)}`))));
  }

  function renderFreshness() {
    const relevant = (state.data.source_status || []).filter((status) => ["website", "social", "sitemap"].includes(status.source_type));
    const latestByCompetitor = new Map();
    relevant.filter((status) => status.success && status.last_success_at).forEach((status) => {
      const current = latestByCompetitor.get(status.competitor_id);
      if (!current || new Date(status.last_success_at) > new Date(current)) latestByCompetitor.set(status.competitor_id, status.last_success_at);
    });
    const delayed = state.data.competitors.some((competitor) => { const value = latestByCompetitor.get(competitor.id); return !value || Date.now() - new Date(value).getTime() > 72 * 3600000; });
    const node = document.getElementById("data-freshness");
    node.textContent = `${delayed ? C.t("dataMayBeDelayed") : C.t("dataUpToDate")} · ${C.t("lastUpdated")}: ${C.formatDate(state.data.generated_at, true)}`;
    node.classList.toggle("meta-chip--warning", delayed);
  }

  function renderMedia() {
    const box = document.getElementById("media-grid");
    C.clear(box);
    const rows = C.socialPosts(state.data.items).filter((item) => item.media?.url).sort((a, b) => new Date(b.published_at || 0) - new Date(a.published_at || 0)).slice(0, 12);
    if (!rows.length) return box.appendChild(C.el("div", { class: "empty-state" }, C.t("noMedia")));
    rows.forEach((item) => {
      const card = C.renderMediaCard(item, state.data);
      if (card) box.appendChild(card);
    });
  }

  function renderAlerts() {
    if (!C.isAdmin()) return;
    const rows = C.alerts(state.data.items);
    const box = document.getElementById("alerts-list");
    document.getElementById("alert-count").textContent = rows.length;
    C.clear(box);
    if (!rows.length) return box.appendChild(C.el("div", { class: "empty-state empty-state--compact" }, C.t("noAlerts")));
    rows.slice(0, 30).forEach((item) => box.appendChild(C.el("a", { class: "alert-row", href: `item.html?id=${encodeURIComponent(item.id)}` }, C.el("span", { class: "alert-row__type" }, C.alertLabel(item)), C.el("strong", {}, item.title || "—"), C.el("small", {}, C.timeAgo(item.last_changed || item.first_seen)))));
  }

  function renderSources() {
    if (!C.isAdmin()) return;
    const statuses = state.data.source_status || [];
    // Discovery (listings, sitemaps, social feeds) and offer-page verification are
    // different questions; mixing them hid 244 failed page checks behind "31/31".
    const discovery = statuses.filter((status) => ["website", "social", "sitemap"].includes(status.source_type));
    const details = statuses.filter((status) => status.source_type === "campaign_detail");
    const kinds = discovery.map((status) => C.sourceState(status));
    const count = (kind) => kinds.filter((value) => value === kind).length;
    const verification = state.data.verification_summary || {};
    const summaryParts = [`${count("ok") + count("empty")} ${C.t("healthy")}`, `${count("failed")} ${C.t("failed")}`];
    if (count("paused")) summaryParts.push(`${count("paused")} ${C.t("paused")}`);
    if (count("stale")) summaryParts.push(`${count("stale")} ${C.t("stale")}`);
    if (details.length) summaryParts.push(`${C.t("offerVerification")}: ${verification.last_check_ok ?? details.filter((d) => d.success).length}/${details.length}`);
    document.getElementById("source-health-summary").textContent = summaryParts.join(" · ");
    const performance = state.data.detail_verification_stats || {};
    const timing = document.getElementById("verification-timing");
    if (timing) {
      timing.hidden = false;
      const skipped = Object.values(performance.skipped_by_policy || {}).reduce((total, value) => total + Number(value || 0), 0);
      timing.textContent = performance.completed_at ? `${C.t("verificationTiming")}: ${Number(performance.elapsed_seconds || 0).toFixed(1)}s · ${Number(performance.network_checks || 0)} ${C.t("networkChecks")}${skipped ? ` · ${skipped} ${C.t("paused")}` : ""} · ${C.formatDate(performance.completed_at, true)}` : `${C.t("verificationTiming")}: —`;
    }
    const box = document.getElementById("source-list");
    C.clear(box);
    box.appendChild(C.el("h4", { class: "source-group-title" }, C.t("discoverySources")));
    const order = { failed: 0, paused: 1, stale: 2, empty: 3, ok: 4 };
    [...discovery].sort((a, b) => order[C.sourceState(a)] - order[C.sourceState(b)] || String(a.source_key).localeCompare(String(b.source_key))).forEach((status) => box.appendChild(C.sourceRow(status, state.data)));
    if (!details.length) return;
    box.appendChild(C.el("h4", { class: "source-group-title" }, C.t("offerVerification")));
    const competitors = Object.fromEntries((state.data.competitors || []).map((competitor) => [competitor.id, competitor]));
    const table = C.el("table", { class: "verification-table" }, C.el("thead", {}, C.el("tr", {}, C.el("th", {}, ""), C.el("th", {}, C.t("verifOk")), C.el("th", {}, C.t("verifFailed")), C.el("th", {}, C.t("notCheckedRecently")))));
    const body = C.el("tbody");
    const grouped = {};
    details.forEach((status) => {
      const row = grouped[status.competitor_id] || (grouped[status.competitor_id] = { ok: 0, failed: 0, stale: 0 });
      if (status.success) row.ok += 1; else row.failed += 1;
      const age = C.sourceAgeHours(status.checked_at);
      if (age === null || age > 24) row.stale += 1;
    });
    Object.entries(grouped).sort(([a], [b]) => a.localeCompare(b)).forEach(([id, row]) => body.appendChild(C.el("tr", {}, C.el("th", { scope: "row" }, C.competitorName(competitors[id])), C.el("td", {}, String(row.ok)), C.el("td", { class: row.failed ? "is-warning" : "" }, String(row.failed)), C.el("td", { class: row.stale ? "is-muted" : "" }, String(row.stale)))));
    table.appendChild(body);
    box.appendChild(table);
    const problems = details.filter((status) => !status.success || (C.sourceAgeHours(status.checked_at) ?? 999) > 24).sort((a, b) => new Date(a.checked_at || 0) - new Date(b.checked_at || 0));
    if (problems.length) {
      const list = C.el("div", { class: "source-list source-list--nested" });
      problems.slice(0, 60).forEach((status) => list.appendChild(C.sourceRow(status, state.data)));
      box.appendChild(C.el("details", { class: "verification-problems" }, C.el("summary", {}, `${C.t("showProblemPages")} (${problems.length})`), list));
    }
  }

  function renderRefreshHistory() {
    if (!C.isAdmin()) return;
    const box = document.getElementById("refresh-history-list");
    if (!box) return;
    C.clear(box);
    const rows = [...(state.data.refresh_history || [])].reverse().slice(0, 10);
    if (!rows.length) return box.appendChild(C.el("div", { class: "empty-state empty-state--compact" }, C.t("noRefreshHistory")));
    rows.forEach((row) => box.appendChild(C.refreshHistoryRow(row, state.data)));
  }

  function setupFilters() {
    for (const [id, rows] of [["competitor-filter", state.data.competitors], ["category-filter", state.data.categories]]) {
      const select = document.getElementById(id);
      C.clear(select);
      select.appendChild(C.el("option", { value: "" }, C.t("all")));
      rows.forEach((row) => select.appendChild(C.el("option", { value: row.id }, id === "competitor-filter" ? C.competitorName(row) : C.taxonomyName(row))));
    }
    const source = document.getElementById("source-filter");
    C.clear(source);
    source.appendChild(C.el("option", { value: "" }, C.t("all")));
    ["inventory", "website", "social", "manual"].forEach((value) => source.appendChild(C.el("option", { value }, C.t(value))));
    const reason = document.getElementById("review-reason-filter");
    if (reason) {
      C.clear(reason);
      reason.appendChild(C.el("option", { value: "" }, C.t("all")));
      [...new Set(state.data.items.flatMap((item) => item.review_reasons || []).filter(Boolean))].sort().forEach((value) => reason.appendChild(C.el("option", { value }, value.replaceAll("_", " "))));
    }
  }

  function tabMatch(item) {
    if (state.tab === "all") return true;
    if (state.tab === "campaign") return item.content_type === "campaign";
    if (state.tab === "merchant_offer") return item.content_type === "merchant_offer";
    if (state.tab === "posts") return item.source_type === "social";
    if (state.tab === "review") return item.review_required || item.content_type === "review";
    return true;
  }

  function filtered() {
    const query = state.filters.q.toLowerCase();
    return state.data.items.filter((item) => {
      const eventMatch = !state.marketEventFilter || (state.marketEventFilter === "new" && inCampaignChangePeriod(item.market_launch_date)) || (state.marketEventFilter === "updated" && inCampaignChangePeriod(item.market_last_changed)) || (state.marketEventFilter === "expired" && item.active === false && inCampaignChangePeriod(item.market_expiry_date || item.end_date));
      const lifecycleMatch = state.marketEventFilter ? eventMatch : item.active !== false;
      return lifecycleMatch && (C.isAdmin() || !(item.review_required || item.content_type === "review")) && tabMatch(item) && (!query || `${item.title || ""} ${item.snippet || ""}`.toLowerCase().includes(query)) && (!state.filters.competitor || item.competitor_id === state.filters.competitor) && (!state.filters.category || item.campaign_category === state.filters.category) && (!state.filters.source || item.source_type === state.filters.source) && (!state.filters.reviewReason || (item.review_reasons || []).includes(state.filters.reviewReason));
    });
  }

  function renderBulk() {
    const box = document.getElementById("bulk-review");
    if (!C.isAdmin() || state.tab !== "review") {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    C.clear(box);
    const availableCampaigns = state.data.items.filter((item) => item.content_type === "campaign" && item.active !== false);
    const select = C.el("select", {}, C.el("option", { value: "" }, C.t("noCampaign")), ...availableCampaigns.map((campaign) => C.el("option", { value: campaign.id }, `${C.competitorName(C.byId(state.data.competitors)[campaign.competitor_id])} · ${campaign.title}`)));
    box.append(C.el("strong", {}, C.t("bulkReview")), select, C.el("button", { class: "button button--secondary", onclick: () => {
      const ids = [...document.querySelectorAll(".review-select:checked")].map((node) => node.dataset.itemId);
      if (!ids.length) return alert(C.t("selectItems"));
      if (!select.value) return alert(C.t("selectCampaignFirst"));
      // Saved server-side like every Admin decision; the list updates after publishing.
      C.submitAdminDecision({ action: "link_existing", item_ids: ids.slice(0, 50), target_campaign_id: select.value }, box.querySelector(".bulk-status") || box.appendChild(C.el("span", { class: "bulk-status muted" })));
    } }, C.t("linkSelected")));
  }

  function renderList() {
    const rows = filtered().sort((a, b) => (b.review_priority || 0) - (a.review_priority || 0));
    const box = document.getElementById("item-list");
    const more = document.getElementById("load-more");
    document.getElementById("result-count").textContent = `${rows.length} ${C.t("results")}`;
    C.clear(box);
    if (!rows.length) {
      more.hidden = true;
      return box.appendChild(C.el("div", { class: "empty-state" }, C.t("noData")));
    }
    rows.slice(0, state.visible).forEach((item) => box.appendChild(C.renderItemCard(item, state.data, { selectable: state.tab === "review" })));
    more.hidden = state.visible >= rows.length;
    renderBulk();
  }

  function resetList() {
    state.visible = 40;
    renderList();
  }

  function bind() {
    document.getElementById("content-tabs").onclick = (event) => {
      const button = event.target.closest("button[data-type]");
      if (!button) return;
      state.marketEventFilter = "";
      selectTab(button.dataset.type);
      resetList();
    };
    document.getElementById("search").oninput = (event) => {
      state.filters.q = event.target.value;
      resetList();
    };
    for (const [id, key] of [["competitor-filter", "competitor"], ["category-filter", "category"], ["source-filter", "source"], ["review-reason-filter", "reviewReason"]]) {
      const node = document.getElementById(id);
      if (node) node.onchange = (event) => {
        state.filters[key] = event.target.value;
        resetList();
      };
    }
    document.getElementById("clear-filters").onclick = () => {
      state.marketEventFilter = "";
      state.filters = { q: "", competitor: "", category: "", source: "", reviewReason: "" };
      ["search", "competitor-filter", "category-filter", "source-filter", "review-reason-filter"].forEach((id) => {
        const node = document.getElementById(id);
        if (node) node.value = "";
      });
      resetList();
    };
    document.getElementById("load-more").onclick = () => {
      state.visible += 40;
      renderList();
    };
    document.getElementById("social-period-filter").onchange = (event) => {
      state.socialPeriod = Number(event.target.value) === 30 ? 30 : 7;
      renderSocialChart();
    };
    document.getElementById("campaign-change-period-filter").onchange = (event) => {
      const custom = event.target.value === "custom";
      document.getElementById("campaign-custom-period").hidden = !custom;
      if (custom) return;
      const value = Number(event.target.value);
      state.campaignChangeCustom = { from: "", to: "" };
      state.campaignChangePeriod = [7, 14, 30].includes(value) ? value : 30;
      renderCharts();
    };
    document.getElementById("campaign-period-apply").onclick = () => {
      const from = document.getElementById("campaign-period-from").value;
      const to = document.getElementById("campaign-period-to").value;
      if (!from || !to || from > to) return alert(C.t("customPeriod"));
      state.campaignChangeCustom = { from, to };
      state.marketEventFilter = "";
      renderCharts();
    };
    document.getElementById("social-platform-filter").onchange = (event) => {
      state.socialPlatform = event.target.value;
      renderSocialChart();
    };
    const mark = document.getElementById("mark-reviewed");
    if (mark && C.isAdmin()) mark.onclick = () => {
      C.acknowledgeAlerts();
      renderAlerts();
    };
    const refreshAll = document.getElementById("refresh-all");
    if (refreshAll && C.isAdmin()) refreshAll.onclick = (event) => C.triggerRefresh("all", event.currentTarget);
    document.getElementById("export-edits").onclick = C.exportOverrides;
    document.getElementById("import-edits").onclick = () => document.getElementById("import-file").click();
    document.getElementById("import-file").onchange = (event) => event.target.files[0] && C.importOverrides(event.target.files[0]);
    document.getElementById("add-campaign").onclick = () => C.openAddCampaign(state.data);
    document.getElementById("delta-export").onclick = () => C.exportDelta(state.data);
  }

  function applyPermissions() {
    const admin = C.isAdmin();
    const add = document.getElementById("add-campaign");
    if (add) add.hidden = !admin;
    const tools = document.getElementById("admin-tools");
    if (tools) tools.hidden = !admin;
    const monitoring = document.getElementById("admin-monitoring-tools");
    if (monitoring) monitoring.hidden = !admin;
    document.querySelectorAll("[data-admin-only]").forEach((node) => node.hidden = !admin);
  }

  function renderAll() {
    document.getElementById("last-check").textContent = C.formatDate(state.data.generated_at, true);
    document.getElementById("inventory-meta").textContent = state.data.inventory_source?.review_date ? `Excel · ${C.formatDate(state.data.inventory_source.review_date)}` : "Excel Master";
    renderAlerts();
    renderSources();
    renderRefreshHistory();
    renderKpis();
    renderSummary();
    renderFreshness();
    renderDecisionSignals();
    renderCharts();
    renderScopeFan();
    renderScope();
    renderMedia();
    setupFilters();
    renderList();
  }

  async function init() {
    C.initLanguage();
    try {
      await C.loadAuth();
      applyPermissions();
      state.data = await C.loadData();
      document.getElementById("loading").hidden = true;
      document.getElementById("content").hidden = false;
      renderAll();
      bind();
      bindScope();
      C.resumeRefresh();
      window.addEventListener("cm:language", () => location.reload());
    } catch (error) {
      document.getElementById("loading").hidden = true;
      C.showError(document.getElementById("error"), error);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
