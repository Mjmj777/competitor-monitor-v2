(() => {
  "use strict";
  const C = window.CM, $ = id => document.getElementById(id);
  const sites = [
    ["stc-bank", "STC Bank", "stcbank.com.sa", "https://www.stcbank.com.sa/en/offers"],
    ["barq", "barq", "barq.com", "https://barq.com/ar/offers/"],
    ["mobily-pay", "Mobily Pay", "mobilypay.sa", "https://mobilypay.sa/en/offers.html"],
    ["tiqmo", "tiqmo", "tiqmo.com", "https://tiqmo.com/en/offers"],
    ["urpay", "urpay", "urpay.com.sa", "https://www.urpay.com.sa/en/all-offers"],
    ["alinma-pay", "Alinma Pay", "alinmapay.com.sa", "https://www.alinmapay.com.sa/Offers"],
    ["d360-bank", "D360 Bank", "d360.com", "https://d360.com/en/offers"],
  ];
  const categories = ["other", "remittance", "musaned", "sadad", "card", "engagement", "merchant"];
  const label = {
    en: {
      heading: "Mobile Capture", intro: "Open a competitor's public offer, select the relevant text, and share it for review. Submission does not verify or count the offer automatically.",
      competitor: "Competitor", open: "Open offers", category: "Category", url: "Public official URL", title: "Offer title",
      text: "Selected offer text", public: "I confirm this is public offer information only. No credentials, personal data, or private screenshots. Submissions and review history are stored in a public repository.",
      submit: "Send for review", shortcutTitle: "iPhone Safari shortcut — one-time setup", copy: "Copy shortcut script", copied: "Copied",
      invalid: "Enter an HTTPS URL from the selected competitor's official website.", imported: "Prefilled from Safari. Check the source, edit the title and selected text, then submit.",
      steps: ["Sign in to Competitor Monitors as Admin in Safari first.", "In Shortcuts, create a new shortcut named Competitor Mobile Capture. Enable Show in Share Sheet and accept Safari webpages.", "Add Run JavaScript on Web Page. Replace its default script with the code below and use Shortcut Input as the webpage.", "Add Open URLs using the JavaScript result. Save the shortcut.", "Open a public offer in Safari, select only the public offer text, tap Share, then select Competitor Mobile Capture. Review the prefilled form and submit."],
    },
    ar: {
      heading: "الالتقاط من الجوال", intro: "افتح عرضاً منشوراً للعموم، وحدد النص المطلوب وأرسله للمراجعة. لا يعتبر الإرسال اعتماداً للعرض أو تحققاً منه.",
      competitor: "المنافس", open: "فتح العروض", category: "التصنيف", url: "الرابط الرسمي العام", title: "عنوان العرض", text: "نص العرض المحدد",
      public: "أؤكد أن المحتوى يخص عرضاً منشوراً للعموم فقط، ولا يحتوي على بيانات شخصية أو بيانات دخول أو صور خاصة. تُحفظ المشاركات وسجل المراجعة في مستودع عام.",
      submit: "إرسال للمراجعة", shortcutTitle: "اختصار Safari للآيفون — إعداد لمرة واحدة", copy: "نسخ كود الاختصار", copied: "تم النسخ",
      invalid: "أدخل رابط HTTPS من الموقع الرسمي للمنافس المحدد.", imported: "تم تعبئة المحتوى من Safari. تحقق من الرابط والعنوان والنص قبل الإرسال.",
      steps: ["سجّل دخولك إلى Competitor Monitors كأدمن في Safari أولاً.", "افتح الاختصارات وأنشئ اختصاراً باسم Competitor Mobile Capture. فعّل الظهور في قائمة المشاركة واختر Safari Web Pages.", "أضف إجراء Run JavaScript on Web Page. الصق الكود أدناه بدلاً من الكود الافتراضي واستخدم Shortcut Input كمدخل الصفحة.", "أضف إجراء Open URLs باستخدام نتيجة JavaScript ثم احفظ الاختصار.", "افتح عرضاً عاماً في Safari وحدد نص العرض فقط، ثم اضغط مشاركة واختر Competitor Mobile Capture. راجع الحقول وأرسل للمراجعة."],
    },
  };
  const t = () => label[C.language()] || label.en;
  // Runs only on the user's actively opened Safari page. No page-wide collection,
  // cookies, login fields, automated navigation, or direct network requests.
  const script = 'const u = new URL(location.href); u.search = ""; u.hash = "";\n'
    + 'const text = String(window.getSelection() || "").trim().slice(0, 1000);\n'
    + 'const data = {url:u.href, title:document.title.slice(0, 280), text:text};\n'
    + 'completion("https://competitor-monitors.com/review.html#mobile-capture=" + encodeURIComponent(JSON.stringify(data)));';
  function siteForUrl(value) {
    try {
      const url = new URL(value);
      if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
      return sites.find(s => s[2] === url.hostname.toLowerCase().replace(/^www\./, "")) || null;
    } catch { return null; }
  }
  function displayLanguage() {
    const strings = t();
    const labels = {heading:"mc-heading",intro:"mc-intro",competitor:"mc-competitor-label",open:"mc-open",category:"mc-category-label",url:"mc-url-label",title:"mc-title-label",text:"mc-text-label",public:"mc-public-label",submit:"mc-submit",shortcutTitle:"mc-shortcut-title",copy:"mc-copy"};
    for (const [key,id] of Object.entries(labels)) $(id).textContent = strings[key];
    const steps = $("mc-shortcut-steps"); steps.replaceChildren();
    for (const step of strings.steps) { const li = document.createElement("li"); li.textContent = step; steps.append(li); }
    const cat = $("mc-category"), current = cat.value || "other";
    cat.replaceChildren(...categories.map(v => {const o=document.createElement("option");o.value=v;o.textContent=C.t(v);return o;}));cat.value=current;
  }
  function importShare() {
    const prefix = "#mobile-capture=";
    if (!location.hash.startsWith(prefix)) return;
    try {
      const raw = location.hash.slice(prefix.length);
      if (raw.length > 32000) throw new Error("Oversized input");
      const data = JSON.parse(decodeURIComponent(raw));
      const site = siteForUrl(data.url);
      if (!site) throw new Error("Invalid source");
      const url = new URL(data.url); url.search=""; url.hash="";
      $("mc-competitor").value=site[0];
      $("mc-url").value=url.href.slice(0,1800);
      $("mc-title").value=String(data.title||"").slice(0,280);
      $("mc-text").value=String(data.text||"").slice(0,3000);
      $("mc-status").textContent=t().imported;
    } catch { $("mc-status").textContent=t().invalid; }
    // Fragment is never submitted to the server, and it does not survive a refresh.
    history.replaceState(null,"",location.pathname + location.search + "#mobile-capture");
  }
  function init() {
    if (!$("mc-form")) return;
    const select = $("mc-competitor");
    select.replaceChildren(...sites.map(site => { const o=document.createElement("option");o.value=site[0];o.textContent=site[1];return o; }));
    $("mc-shortcut-code").value = script;
    select.addEventListener("change", () => { if ($("mc-url").value && siteForUrl($("mc-url").value)?.[0] !== select.value) $("mc-url").value=""; });
    $("mc-open").addEventListener("click", () => {
      const site=sites.find(s=>s[0]===select.value);
      if(site) window.open(site[3], "_blank", "noopener,noreferrer");
    });
    $("mc-url").addEventListener("change", () => { const site=siteForUrl($("mc-url").value.trim()); if(site) select.value=site[0]; });
    $("mc-copy").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(script); $("mc-copy-status").textContent=t().copied; }
      catch { $("mc-shortcut-code").focus(); $("mc-shortcut-code").select(); }
    });
    $("mc-form").addEventListener("submit", async e => {
      e.preventDefault();
      if (!C.isAdmin() || !$("mc-public").checked) return;
      const source=siteForUrl($("mc-url").value.trim());
      if(!source || source[0]!==select.value) { $("mc-status").textContent=t().invalid; return; }
      const url=new URL($("mc-url").value.trim()); url.search=""; url.hash="";
      const submit=$("mc-submit"); submit.disabled=true;
      try {
        await C.submitAdminDecision({action:"capture_mobile",item_ids:["new:mobile"],capture_public:true,
          competitor_id:select.value,campaign_category:$("mc-category").value,official_source_url:url.href,
          title:$("mc-title").value.trim(),summary:$("mc-text").value.trim()},$("mc-status"));
      } finally { submit.disabled=false; }
    });
    window.addEventListener("cm:language", displayLanguage);
    displayLanguage(); importShare();
  }
  document.addEventListener("DOMContentLoaded", init);
})();
