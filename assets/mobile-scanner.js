(() => {
  "use strict";
  const C=window.CM,$=id=>document.getElementById(id);
  const PREFIX="#mobile-batch=", PENDING="cm_mobile_batch_pending";
  const labels={
    en:{intro:"Import public offers from eligible listings. New, clearly identified offers are saved automatically; duplicates are skipped.",sites:"Competitor sources",setupTitle:"iPhone Safari shortcut",setup:"Replace the JavaScript in your existing shortcut with this code. Keep Shortcut Input and Open JavaScript Result. Run from Safari Share on an eligible public offers page. Refresh this code if source eligibility changes.",copy:"Copy scanner code",copied:"Copied",importTitle:"Import batch",public:"Only public offer information may be sent. Records are stored in the existing public GitHub repository. Clear offers are added automatically, without individual approval.",send:"Start automatic import",statusTitle:"Scan status and history",legacy:"Single offer / legacy capture",eligible:"Eligible",paused:"Unavailable or paused",open:"Open offers",none:"No mobile batch runs yet.",idle:"Waiting for a Safari scan.",queued:"Import queued. Keep this page or return later.",completed:"Import completed.",invalid:"Invalid batch or source not eligible.",noOffers:"No eligible offer cards found or page exceeded the batch limit.",error:"Import failed",discovered:"Detected",added:"Added",duplicates:"Duplicates",expiry:"Expiry dates added",skipped:"Skipped",conflicts:"Date conflicts",source:"Source",date:"Date"},
    ar:{intro:"استيراد العروض العامة من المصادر المؤهلة. تُحفظ العروض الجديدة الواضحة تلقائياً وتُتجاهل التكرارات.",sites:"مصادر المنافسين",setupTitle:"اختصار Safari للآيفون",setup:"استبدل كود JavaScript في الاختصار الحالي بهذا الكود. أبقِ Shortcut Input وOpen JavaScript Result. شغّله من المشاركة في Safari على صفحة عروض عامة مؤهلة. حدّث الكود إذا تغيرت حالة المصادر.",copy:"نسخ كود الالتقاط",copied:"تم النسخ",importTitle:"استيراد الدفعة",public:"تُرسل معلومات العروض العامة فقط. تُحفظ البيانات في مستودع GitHub العام الحالي، وتُضاف العروض الواضحة تلقائياً دون اعتماد كل عرض.",send:"بدء الاستيراد التلقائي",statusTitle:"حالة الفحص والسجل",legacy:"التقاط عرض واحد (الاختصار السابق)",eligible:"مؤهل",paused:"متوقف أو غير متاح",open:"فتح العروض",none:"لا توجد عمليات فحص من الجوال حتى الآن.",idle:"بانتظار الالتقاط من Safari.",queued:"تم إرسال الطلب. يمكنك العودة إلى الصفحة لاحقاً.",completed:"اكتمل الاستيراد.",invalid:"الدفعة غير صالحة أو المصدر غير مؤهل.",noOffers:"لم يتم العثور على بطاقات عروض مؤهلة أو تجاوزت الصفحة الحد المسموح للدفعة.",error:"تعذر الاستيراد",discovered:"المكتشفة",added:"المضافة",duplicates:"التكرارات",expiry:"تواريخ انتهاء مستكملة",skipped:"المتجاهلة",conflicts:"تواريخ متعارضة",source:"المصدر",date:"التاريخ"}
  };
  const T=()=>labels[C.language()]||labels.en;
  let manifest={sites:[],history:[]},batch=null,busy=false;
  const status=v=>{$("scanner-status").textContent=v;};
  const siteFor=(id)=>manifest.sites.find(s=>s.id===id);
  async function load(){const r=await fetch("mobile-sources.json",{credentials:"same-origin",cache:"no-store"});if(!r.ok)throw Error("Source manifest unavailable");manifest=await r.json();}
  const clean=(value)=>String(value||"").replace(/\s+/g," ").trim();
  // Serialized to a user's shortcut. Reads only rendered public card text and
  // explicit same-host detail links. Never clicks, traverses, fetches or reads hidden state.
  function capture(sites) {
    const target="https://competitor-monitors.com/mobile.html#mobile-batch=";
    const finish=value=>completion(target+encodeURIComponent(JSON.stringify(value)));
    try{
    const host=u=>u.hostname.toLowerCase().replace(/^www\./,"");
    const path=u=>u.pathname.replace(/\/$/,"").replace(/^\/(?:ar|en)(?=\/|$)/i,"").toLowerCase();
    const loc=new URL(location.href);
    const site=sites.find(s=>host(new URL(s.url))===host(loc)&&path(new URL(s.url))===path(loc));
    if(!site||loc.protocol!=="https:"){finish({error:"source"});return;}
    const text=e=>String(e?.innerText||"").replace(/\s+/g," ").trim();
    const visible=e=>!!e && e.getClientRects().length>0 && getComputedStyle(e).visibility!=="hidden" && !e.closest("[hidden],[aria-hidden=true],header,footer,nav,form");
    const safe=a=>{
      try{const u=new URL(a.href,loc);if(u.protocol!=="https:"||host(u)!==host(loc)||u.username||u.password||u.port||path(u)===path(loc))return null;
        const ids=u.searchParams.getAll("id");u.hash="";u.search="";
        if(site.id==="mobily-pay" && /\/offer-details\.html$/i.test(u.pathname)){if(ids.length!==1||!/^offer-[a-zA-Z0-9-]{1,45}$/.test(ids[0]))return null;u.searchParams.set("id",ids[0]);}
        if(!site.patterns.some(p=>new RegExp(p,"i").test(u.pathname+u.search)))return null;
        return u.href;
      }catch{return null;}
    };
    const candidates=[...document.querySelectorAll("a[href]")].filter(visible);
    const links=new Map(candidates.map(a=>[a,safe(a)]).filter(([,u])=>u));
    const rows=new Map();
    const generic=/^(?:learn more|read more|view details?|details|view offer(?: details?)?|show offer|show details?|offers?|اعرف المزيد|المزيد|التفاصيل|عرض التفاصيل|العروض)$/i;
    const dateLine=/^(?:valid\s+(?:until|till|through)|until|ends?|expires?|حتى|ينتهي|صالح)\b/i;
    const lines=e=>String(e?.innerText||"").split(/\n+/).map(x=>x.replace(/\s+/g," ").trim()).filter(Boolean);
    for(const [a,url] of links){
      let node=a,card=a;
      for(let n=0;n<5&&node.parentElement;n++){
        const parent=node.parentElement;if(!visible(parent)||/^(?:MAIN|BODY|HTML)$/i.test(parent.tagName))break;
        const distinct=new Set([...parent.querySelectorAll("a[href]")].map(x=>links.get(x)).filter(Boolean));
        if(distinct.size>1 || text(parent).length>1000)break;
        card=parent; node=parent;
        if(parent.matches("article,li,[class*='card'],[class*='Card']"))break;
      }
      const heading=[...card.querySelectorAll("h1,h2,h3,h4,h5,[role=heading]")].find(el=>visible(el)&&text(el)&&!generic.test(text(el)));
      const first=lines(card).find(l=>l.length>=3&&!generic.test(l)&&!dateLine.test(l));
      const title=(text(heading)||first||"").slice(0,280);
      const summary=text(card);
      if(!title||title.length<3||generic.test(title)||!summary||summary.length<3)continue;
      if(!rows.has(url)||rows.get(url).summary.length<summary.length)rows.set(url,{url,title,summary});
    }
    const pack=max=>{const offers=[...rows.values()].map(r=>({url:r.url,title:r.title,summary:r.summary.slice(0,max)}));const result={competitor_id:site.id,url:site.url,offers};return {result,encoded:encodeURIComponent(JSON.stringify(result))};};
    let p=pack(700);
    if(p.encoded.length>60000||JSON.stringify(p.result).length>35000)p=pack(280);
    if(!p.result.offers.length||p.result.offers.length>80||p.encoded.length>60000||JSON.stringify(p.result).length>35000){finish({error:"empty_or_large"});return;}
    finish(p.result);
    }catch(e){finish({error:"exception"});}
  }
  function code(){return "(" + capture.toString() + ")(" + JSON.stringify(manifest.sites.filter(s=>s.allowed).map(({id,url,patterns})=>({id,url,patterns}))) + ");";}
  function render(){
    const t=T();
    for(const [id,key] of Object.entries({"scanner-intro":"intro","scanner-sites-title":"sites","scanner-setup-title":"setupTitle","scanner-setup":"setup","scanner-copy":"copy","scanner-import-title":"importTitle","scanner-public":"public","scanner-send":"send","scanner-status-title":"statusTitle","scanner-legacy-title":"legacy"}))$(id).textContent=t[key];
    $("scanner-code").value=code();
    const list=$("scanner-sites");list.replaceChildren();
    for(const s of manifest.sites){list.append(C.el("div",{class:"source-card"},C.el("strong",{},s.name),C.el("p",{},s.allowed?t.eligible:t.paused),C.el("a",{class:"button button--secondary",href:s.url,target:"_blank",rel:"noopener noreferrer"},t.open)));}
    const history=$("scanner-history");history.replaceChildren();
    if(!manifest.history?.length)history.append(C.el("p",{},t.none));
    else for(const r of [...manifest.history].reverse()){
      const counts=[["discovered","discovered"],["added","added"],["duplicates","duplicates"],["expiry_added","expiry"],["skipped","skipped"],["conflicts","conflicts"]];
      history.append(C.el("article",{class:"source-card"},C.el("strong",{},siteFor(r.competitor_id)?.name||r.competitor_id),
        C.el("p",{},C.formatDate(r.at,true)),C.el("p",{},counts.map(([k,label])=>t[label]+": "+Number(r[k]||0)).join(" · "))));
    }
    if(batch)$("scanner-batch").textContent=(siteFor(batch.competitor_id)?.name||batch.competitor_id)+" · "+t.discovered+": "+batch.offers.length;
  }
  function readBatch(){
    if(!location.hash.startsWith(PREFIX))return;
    const raw=location.hash.slice(PREFIX.length);
    history.replaceState(null,"",location.pathname+location.search);
    try {
      if(raw.length>65000)throw Error();
      const data=JSON.parse(decodeURIComponent(raw));
      if(data.error){status(data.error==="source"?T().invalid:T().noOffers);return;}
      const site=siteFor(data.competitor_id);
      if(!site?.allowed||site.url!==data.url||!Array.isArray(data.offers)||!data.offers.length||data.offers.length>80)throw Error();
      batch=data;$("scanner-import").hidden=false;render();
    }catch{status(T().invalid);}
  }
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  function pending(){try{return JSON.parse(sessionStorage.getItem(PENDING)||"null");}catch{return null;}}
  function setPending(v){try{v?sessionStorage.setItem(PENDING,JSON.stringify(v)):sessionStorage.removeItem(PENDING);}catch{}}
  async function poll(p){
    busy=true;$("scanner-send").disabled=true;status(T().queued);
    try{
      while(Date.now()-p.started<30*60*1000){
        const r=await fetch("/__review-status?request_id="+encodeURIComponent(p.id),{credentials:"same-origin",cache:"no-store"});
        const v=await r.json();
        if(v.status==="completed"){
          if(v.conclusion!=="success"){setPending(null);throw Error(v.conclusion||"failed");}
          // Workflow success means deployed; read the published result, not a guessed count.
          for(let n=0;n<8;n++){await load();render();if(manifest.history.some(x=>x.request_id===p.id)){status(T().completed);setPending(null);return;}await wait(2500);}
          throw Error("Result not yet published");
        }
        if(!r.ok&&r.status!==202)throw Error(v.message||r.status);
        await wait(8000);
      }
      throw Error("Check status later");
    }catch(e){status(T().error+": "+e.message);if(Date.now()-p.started>=30*60*1000)setPending(null);}
    finally{busy=false;$("scanner-send").disabled=!!pending();}
  }
  async function submit(){
    if(!batch||busy||!C.isAdmin()||pending())return;
    busy=true;$("scanner-send").disabled=true;
    try{
      const response=await fetch("/__review",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json","X-Requested-With":"competitor-monitor"},body:JSON.stringify({action:"capture_mobile_batch",item_ids:["new:mobile-batch"],capture_public:true,competitor_id:batch.competitor_id,official_source_url:batch.url,offers:batch.offers})});
      const result=await response.json();if(!response.ok||!result.request_id)throw Error(result.message||response.status);
      const p={id:result.request_id,started:Date.now()};setPending(p);batch=null;$("scanner-import").hidden=true;await poll(p);
    }catch(e){status(T().error+": "+e.message);}
    finally{busy=false;$("scanner-send").disabled=!!pending();}
  }
  async function init(){
    C.initLanguage();await C.loadAuth();
    if(!C.isAdmin()){$("scanner-error").textContent=C.t("accessDenied");return;}
    try{
      await load();render();$("scanner-content").hidden=false;status(T().idle);readBatch();
      $("scanner-copy").onclick=async()=>{try{await navigator.clipboard.writeText(code());$("scanner-copy-status").textContent=T().copied;}catch{$("scanner-code").focus();$("scanner-code").select();}};
      $("scanner-send").onclick=submit;
      window.addEventListener("cm:language",render);
      document.getElementById("mobile-capture")?.closest("details")?.toggleAttribute("open",location.hash.startsWith("#mobile-capture") || !!$("mc-status")?.textContent);
      const old=pending();if(old)poll(old);
    }catch(e){$("scanner-error").textContent=T().error+": "+e.message;}
  }
  document.addEventListener("DOMContentLoaded",init);
})();
