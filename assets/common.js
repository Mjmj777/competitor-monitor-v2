/* Competitor Monitor v5.10.0 full review reconciliation and dated report download */
(() => {
  "use strict";
  const LANG_KEY="cm_v54_language", ALERT_KEY="cm_v5_alert_ack", OVERRIDE_KEY="cm_v5_manual_overrides", DELTA_KEY="cm_v5_last_delta_export", REFRESH_KEY="cm_v573_refresh";
  const COLORS=["#0f766e","#2563eb","#7c3aed","#d97706","#dc2626","#475569"];
  const COMPETITOR_COLORS={
    "stc-bank":"#4f008c",
    "barq":"#e59b00",
    "mobily-pay":"#008c95",
    "tiqmo":"#d94676",
    "urpay":"#2563eb",
    "alinma-pay":"#16a34a",
    "d360-bank":"#0ea5e9"
  };
  const I18N={
    ar:{
      appTitle:"لوحة ذكاء المنافسين",appSubtitle:"متابعة الحملات والعروض والنشاط التسويقي للمنافسين",overview:"النظرة العامة",marketAnalysis:"تحليل السوق",competitors:"المنافسون",inventory:"سجل المنافسين",campaigns:"الحملات والعروض",merchantOffers:"عروض الشركاء",posts:"المنشورات",review:"بحاجة إلى مراجعة",all:"الكل",
      activeCampaigns:"الحملات النشطة",activeCampaignsDetail:"الحملات الحالية — عروض الشركاء مستبعدة من مؤشرات الحملات",merchantPortfolio:"محفظة عروض الشركاء",merchantPortfolioDetail:"مرجع مستقل ولا يدخل في Campaign KPIs",remittanceCampaigns:"حملات التحويل الدولي",expiring30d:"تنتهي خلال 30 يومًا",socialPosts7d:"منشورات آخر 7 أيام",reviewRequired:"عناصر تحتاج مراجعة",
      alerts:"التنبيهات",alertsHint:"التغييرات منذ آخر مراجعة",markReviewed:"تحديد الكل كمراجع",noAlerts:"لا توجد تنبيهات جديدة",sourceHealth:"حالة المصادر",sourceHealthHint:"افتح التفاصيل لمعرفة المصدر المتعثر وآخر فحص ونجاح",healthy:"يعمل",localEditsNotice:"تعديلات محلية مفعّلة في هذا المتصفح فقط ولا يراها بقية المستخدمين",clearLocalEdits:"مسح التعديلات المحلية",clearLocalEditsConfirm:"مسح التعديلات المحفوظة في هذا المتصفح فقط؟ لا يؤثر ذلك على البيانات المنشورة.",exportLocalEdits:"تصدير التعديلات",paused:"متوقف مؤقتاً",stale:"قديم",discoverySources:"مصادر الاكتشاف",offerVerification:"التحقق من صفحات العروض",verifOk:"تحقق ناجح",verifFailed:"تعذّر التحقق",notCheckedRecently:"لم تُفحص خلال 24 ساعة",verificationUnavailableNote:"تعذّر فحص الصفحة في آخر محاولة؛ تبقى آخر بيانات سليمة. هذا لا يعني أن العرض انتهى.",pausedRobots:"متوقف: ملف robots.txt للموقع يمنع القراءة الآلية؛ تبقى آخر بيانات سليمة.",pausedBlocked:"متوقف: الموقع يحجب الأنظمة الآلية؛ تبقى آخر بيانات سليمة.",showProblemPages:"عرض الصفحات المتعثرة أو القديمة",checkedAgo:"فُحص قبل",lastGoodAgo:"آخر نجاح قبل",never:"أبداً",zeroItemsFailure:"صفحة القائمة لم تُرجع أي عرض (حجب أو تغيّر في التصميم)؛ تبقى آخر بيانات سليمة.",failed:"متعثر",noItems:"يعمل بدون عناصر",lastCheck:"آخر فحص",lastSuccess:"آخر نجاح",extracted:"العناصر",openSource:"فتح المصدر",zeroItemsMeaning:"الاتصال نجح لكن لم يتم استخراج عناصر؛ راجع رابط RSS أو بنية الصفحة.",sourceVerification:"التحقق من المصدر",verified:"تم التحقق",sourceChanged:"المصدر تغيّر",couldNotVerify:"تعذر التحقق",evidence:"دليل المصدر",sourceConflict:"تعارض المصادر",verificationTiming:"وقت التحقق",networkChecks:"فحوصات الشبكة",
      campaignsByCompetitor:"الحملات الحالية حسب المنافس",categoryMix:"توزيع تصنيفات الحملات",remittanceComparison:"مقارنة التحويل الدولي",merchantComparison:"عروض الشركاء حسب المنافس",expiryRisk:"العروض القريبة من الانتهاء",mechanicsMix:"آليات العروض",channelActivity7d:"نشاط القنوات خلال 7 أيام",competitiveMatrix:"مصفوفة التغطية حسب الفئة",latestMedia:"أحدث محتوى اجتماعي",marketingSignals:"إشارات التسويق",
      exportEdits:"تصدير التعديلات",importEdits:"استيراد التعديلات",excelExport:"تحميل Excel",downloadFullReport:"تحميل التقرير الكامل",adminTools:"أدوات الإدارة",deltaExport:"تصدير التغييرات",addCampaign:"إضافة عرض",analyzeAfterUpload:"يُحفظ العرض في النظام ويُحلَّل رابطه ويُستخرج تاريخه في التحديث (دقائق)، ثم يظهر في قائمة المراجعة.",saveLocal:"حفظ",saveServer:"حفظ للجميع",pendingSavesNotice:"{n} تعديل قيد النشر. يظهر للجميع بعد اكتمال التحديث (دقائق).",legacyLocalEditsNotice:"{n} تعديل قديم محفوظ في هذا المتصفح فقط ولا يظهر في الأرقام. أرسله للنظام ليُحفظ للجميع.",sendLocalEdits:"إرسال للنظام",selectCampaignFirst:"اختر الحملة اللي تبي تربط بها أولاً",adminSavedServer:"تم إرسال التعديل للنظام. يظهر للجميع بعد اكتمال التحديث (دقائق).",resetEdit:"إلغاء تعديلي",edit:"تعديل",editItem:"تعديل السجل",deleteCampaign:"حذف الحملة",deleteConfirm:"هل أنت متأكد من حذف هذه الحملة؟ يُحفظ الحذف في النظام لجميع المستخدمين.",deleteDownloaded:"تم إرسال الحذف للنظام. يختفي للجميع بعد اكتمال التحديث (دقائق).",editsNote:"يُحفظ التعديل في النظام ويظهر للجميع بعد اكتمال التحديث (دقائق).",
      noData:"لا توجد بيانات",search:"بحث",searchPlaceholder:"ابحث باسم العرض أو المحتوى",category:"التصنيف",source:"المصدر",status:"الحالة",clear:"مسح",results:"نتيجة",loading:"جاري تحميل البيانات…",loadError:"تعذر تحميل البيانات",retry:"إعادة المحاولة",back:"رجوع",officialWebsite:"الموقع الرسمي",officialOffers:"العروض الرسمية",openAnalysis:"فتح التفاصيل",openOfficial:"فتح المصدر الرسمي",openPost:"فتح المنشور",inventorySource:"Excel Master",website:"الموقع",instagram:"Instagram",facebook:"Facebook",x:"X",tiktok:"TikTok",
      contentType:"نوع السجل",title:"الاسم",summary:"الملخص",active:"نشط",currentStatus:"الحالة الحالية",officialCampaignUrl:"رابط العرض الرسمي التفصيلي",primarySourceUrl:"المصدر الرسمي الأساسي",instagramUrl:"رابط Instagram",xUrl:"رابط X",facebookUrl:"رابط Facebook",tiktokUrl:"رابط TikTok",published:"تاريخ النشر",startDate:"تاريخ البداية",endDate:"تاريخ النهاية",operationType:"نوع العملية",mechanic:"آلية العرض",eligibility:"الأهلية / المنتج",terms:"الشروط والتوقيت",lastReviewed:"آخر مراجعة",recordId:"Record ID",socialLinks:"روابط السوشيال",sourcesAndLinks:"المصادر والروابط الرسمية",verifiedOfficialWebsite:"تم التحقق — الموقع الرسمي",verifiedOfficialSocial:"تم التحقق — منشور اجتماعي رسمي",needsReview:"بحاجة إلى مراجعة",
      campaign:"حملة أو عرض",merchant_offer:"عرض شريك",social_post:"منشور اجتماعي",awareness:"محتوى توعوي",review_type:"بحاجة إلى مراجعة",remittance:"التحويل الدولي",
      dataBasis:"أساس الحساب",dataBasisText:"المؤشرات تحسب جميع الحملات النشطة الحالية، وليس فقط ما اكتُشف منذ آخر زيارة.",excelAligned:"متوافق مع Excel",excelAlignedText:"التصنيفات والحقول تتبع ملف Excel المعتمد.",
      newCampaign:"حملة جديدة",updatedCampaign:"حملة تم تحديثها",newMerchant:"عرض شريك جديد",newPost:"منشور جديد",reviewAlert:"عنصر يحتاج تصنيفًا",
      offerIntelligence:"بيانات العرض",corridors:"الدول / الممرات",offerValues:"قيمة العرض",socialAnalysis:"تحليل السوشيال",totalPosts:"إجمالي المنشورات",platformsUsed:"المنصات المستخدمة",posts7d:"منشورات 7 أيام",posts30d:"منشورات 30 يومًا",firstPost:"أول منشور",latestPost:"آخر منشور",linkedPosts:"المنشورات المرتبطة",campaignTimeline:"سجل تغييرات العرض",classification:"التصنيف",media:"الوسائط",linkedCampaign:"العرض المرتبط",
      linkToCampaign:"ربط بعرض",createCampaignFromPost:"إنشاء عرض من المنشور",noCampaign:"بدون ربط",bulkReview:"مراجعة جماعية",linkSelected:"ربط المحدد",selectItems:"حدد عناصر أولًا",
      featuredCampaigns:"الحملات الحالية",viewAllCampaigns:"عرض جميع الحملات",noCurrentCampaigns:"لا توجد حملات حالية",aiSummary:"الملخص الإداري",whatChanged:"ما الذي تغير؟",whyMatters:"لماذا يهم؟",managementTakeaway:"الخلاصة للإدارة",categorySnapshot:"ملخص التصنيفات",noMedia:"لا توجد وسائط متاحة",checkNow:"تحديث الآن",checkAllNow:"تحديث جميع المنافسين",refreshRunning:"جاري طلب التحديث…",refreshQueued:"تم إرسال الفحص",refreshWaiting:"جاري فحص المصادر…",refreshComplete:"اكتمل التحديث",refreshFailed:"فشل التحديث",refreshBusy:"يوجد فحص آخر قيد التنفيذ",refreshTimedOut:"استغرق الفحص وقتًا أطول من المتوقع؛ راجع GitHub Actions",newOffersCount:"عروض جديدة",updatedOffersCount:"عروض محدثة",unchangedOffersCount:"عروض بدون تغيير",newPostsCount:"منشورات جديدة",failedSourcesCount:"مصادر متعثرة",zeroSourcesCount:"مصادر لم ترجع عناصر",refreshHistory:"سجل التحديثات",noRefreshHistory:"لا توجد تحديثات مسجلة",retryFailed:"إعادة فحص المنافس",lastNewOffer:"آخر عرض جديد",loadMore:"تحميل المزيد",reviewReason:"سبب المراجعة",signOut:"تسجيل الخروج",language:"English"
    },
    en:{
      appTitle:"Competitor Intelligence Dashboard",appSubtitle:"Competitor campaign, offer and marketing activity monitoring",overview:"Overview",marketAnalysis:"Market analysis",competitors:"Competitors",inventory:"Inventory",campaigns:"Campaigns & offers",merchantOffers:"Merchant offers",posts:"Posts",review:"Needs review",all:"All",
      activeCampaigns:"Active campaigns",activeCampaignsDetail:"Current campaigns — merchant offers excluded from campaign KPIs",merchantPortfolio:"Merchant offers portfolio",merchantPortfolioDetail:"Separate reference portfolio, excluded from Campaign KPIs",remittanceCampaigns:"Remittance campaigns",expiring30d:"Expiring within 30 days",socialPosts7d:"Social posts in 7 days",reviewRequired:"Items needing review",
      alerts:"Alerts",alertsHint:"Changes since last review",markReviewed:"Mark all reviewed",noAlerts:"No new alerts",sourceHealth:"Source health",sourceHealthHint:"Open details to see failed sources, last check and last success",healthy:"Working",localEditsNotice:"Local edits are active in this browser only; other users do not see them",clearLocalEdits:"Clear local edits",clearLocalEditsConfirm:"Clear the edits stored in this browser only? Published data is not affected.",exportLocalEdits:"Export edits",paused:"Paused",stale:"Stale",discoverySources:"Discovery sources",offerVerification:"Offer-page verification",verifOk:"verified",verifFailed:"could not verify",notCheckedRecently:"not checked in 24h",verificationUnavailableNote:"The page could not be checked on the last attempt; last-known-good details are kept. This does not mean the offer ended.",pausedRobots:"Paused: the site's robots.txt disallows automated access; last-known-good records are kept.",pausedBlocked:"Paused: the site blocks automated clients; last-known-good records are kept.",showProblemPages:"Show failing or stale pages",checkedAgo:"checked",lastGoodAgo:"last good",never:"never",zeroItemsFailure:"The listing returned no offers (bot challenge or layout change); last-known-good records are kept.",failed:"Failed",noItems:"Working, no items",lastCheck:"Last check",lastSuccess:"Last success",extracted:"Items",openSource:"Open source",zeroItemsMeaning:"Connection succeeded but no items were extracted; review the RSS URL or page structure.",sourceVerification:"Source verification",verified:"Verified",sourceChanged:"Source changed",couldNotVerify:"Could not verify",evidence:"Source evidence",sourceConflict:"Source conflict",verificationTiming:"Verification time",networkChecks:"network checks",
      campaignsByCompetitor:"Current campaigns by competitor",categoryMix:"Campaign category mix",remittanceComparison:"Remittance comparison",merchantComparison:"Merchant offers by competitor",expiryRisk:"Campaign expiry watch",mechanicsMix:"Offer mechanics",channelActivity7d:"Channel activity over 7 days",competitiveMatrix:"Category coverage matrix",latestMedia:"Latest social content",marketingSignals:"Marketing signals",
      exportEdits:"Export edits",importEdits:"Import edits",excelExport:"Download Excel",downloadFullReport:"Download Full Report",adminTools:"Admin Tools",deltaExport:"Export changes",addCampaign:"Add campaign",analyzeAfterUpload:"The offer is saved to the system; its URL is analyzed and dates extracted in the update (a few minutes), then it appears in Needs review.",saveLocal:"Save",saveServer:"Save for everyone",pendingSavesNotice:"{n} change(s) being published. They appear for everyone once the update finishes (a few minutes).",legacyLocalEditsNotice:"{n} old edit(s) are saved only in this browser and are not in the numbers. Send them to the system to save them for everyone.",sendLocalEdits:"Send to system",selectCampaignFirst:"Choose the campaign to link to first",adminSavedServer:"Saved to the system. It appears for everyone once the update finishes (a few minutes).",resetEdit:"Reset my edit",edit:"Edit",editItem:"Edit record",deleteCampaign:"Delete campaign",deleteConfirm:"Delete this campaign? The deletion is saved to the system for all users.",deleteDownloaded:"Deletion sent to the system. It disappears for everyone once the update finishes (a few minutes).",editsNote:"The edit is saved to the system and appears for everyone once the update finishes (a few minutes).",
      noData:"No data",search:"Search",searchPlaceholder:"Search campaign or content",category:"Category",source:"Source",status:"Status",clear:"Clear",results:"results",loading:"Loading data…",loadError:"Could not load data",retry:"Retry",back:"Back",officialWebsite:"Official website",officialOffers:"Official offers",openAnalysis:"Open details",openOfficial:"Open official source",openPost:"Open post",inventorySource:"Excel Master",website:"Website",instagram:"Instagram",facebook:"Facebook",x:"X",tiktok:"TikTok",
      contentType:"Record type",title:"Title",summary:"Summary",active:"Active",currentStatus:"Current status",officialCampaignUrl:"Specific official campaign URL",primarySourceUrl:"Primary official source",instagramUrl:"Instagram URL",xUrl:"X URL",facebookUrl:"Facebook URL",tiktokUrl:"TikTok URL",published:"Published date",startDate:"Start date",endDate:"End date",operationType:"Operation type",mechanic:"Mechanic / offer",eligibility:"Eligibility / product",terms:"Terms / timing",lastReviewed:"Last reviewed",recordId:"Record ID",socialLinks:"Social links",sourcesAndLinks:"Official & Social Sources",verifiedOfficialWebsite:"Verified — Official Website",verifiedOfficialSocial:"Verified — Official Social Post",needsReview:"Needs Review",
      campaign:"Campaign / offer",merchant_offer:"Merchant offer",social_post:"Social post",awareness:"Awareness",review_type:"Needs review",remittance:"Remittance",
      dataBasis:"Calculation basis",dataBasisText:"KPIs use the full current active campaign inventory, not only items detected since the previous visit.",excelAligned:"Excel aligned",excelAlignedText:"Categories and fields follow the approved Excel master.",
      newCampaign:"New campaign",updatedCampaign:"Campaign updated",newMerchant:"New merchant offer",newPost:"New post",reviewAlert:"Item needs classification",
      offerIntelligence:"Offer intelligence",corridors:"Corridors",offerValues:"Offer value",socialAnalysis:"Social analysis",totalPosts:"Total posts",platformsUsed:"Platforms used",posts7d:"Posts in 7 days",posts30d:"Posts in 30 days",firstPost:"First post",latestPost:"Latest post",linkedPosts:"Linked posts",campaignTimeline:"Campaign change history",classification:"Classification",media:"Media",linkedCampaign:"Linked campaign",
      linkToCampaign:"Link to campaign",createCampaignFromPost:"Create campaign from post",noCampaign:"No link",bulkReview:"Bulk review",linkSelected:"Link selected",selectItems:"Select items first",
      featuredCampaigns:"Current campaigns",viewAllCampaigns:"View all campaigns",noCurrentCampaigns:"No current campaigns",aiSummary:"Management summary",whatChanged:"What changed?",whyMatters:"Why it matters",managementTakeaway:"Management takeaway",categorySnapshot:"Category snapshot",noMedia:"No media available",checkNow:"Check now",checkAllNow:"Check all competitors",refreshRunning:"Requesting refresh…",refreshQueued:"Check queued",refreshWaiting:"Checking sources…",refreshComplete:"Refresh completed",refreshFailed:"Refresh failed",refreshBusy:"Another refresh is already running",refreshTimedOut:"The refresh took longer than expected; review GitHub Actions",newOffersCount:"New offers",updatedOffersCount:"Updated offers",unchangedOffersCount:"Unchanged offers",newPostsCount:"New posts",failedSourcesCount:"Failed sources",zeroSourcesCount:"Sources with no items",refreshHistory:"Refresh history",noRefreshHistory:"No refreshes recorded",retryFailed:"Retry competitor",lastNewOffer:"Latest new offer",loadMore:"Load more",reviewReason:"Review reason",signOut:"Sign out",language:"العربية"
    }
  };
  Object.assign(I18N.ar,{
    marketAnalytics:"تحليلات السوق",
    executiveView:"النظرة التنفيذية",
    keyMarketDevelopments:"أبرز تطورات السوق",
    managementAttention:"نقاط تتطلب انتباه الإدارة",
    recommendedActions:"الإجراءات المقترحة",
    portfolioInsight:"قراءة محفظة الحملات",
    campaignsByCompetitorNote:"الحملات النشطة مقسمة حسب النوع. اضغط على كتلة لتصفية السجل.",
    campaignChanges:"تغيّرات الحملات",
    campaignChanges30d:"تغيّرات الحملات",
    campaignChangesNote:"أحداث سوقية موثقة خلال آخر {days} يومًا؛ لا تشمل المراجعات البشرية أو استكمال البيانات الناقصة.",
    campaignMixByCompetitor:"مزيج الحملات حسب المنافس",
    campaignMixNote:"توزيع نسبي للحملات النشطة على التصنيفات الرئيسية.",
    coverageMatrixNote:"حجم الفقاعة يعكس عدد الحملات. اضغط على الفقاعة لتصفية السجل.",
    offersAndRisk:"العروض ومخاطر الانتهاء",
    remittanceComparisonNote:"عدد حملات التحويل الدولي النشطة لكل منافس.",
    merchantComparisonNote:"عروض الشركاء منفصلة عن مؤشرات الحملات.",
    mechanicsMixNote:"أكثر آليات العروض استخدامًا في الحملات النشطة.",
    expiryRiskNote:"الحملات القريبة من الانتهاء، بدون تاريخ نهاية، والمنتهية حديثًا.",
    socialMediaActivity:"نشاط السوشيال ميديا",
    socialActivityNote:"مقارنة الفترة الحالية بالفترة السابقة المماثلة حسب المنافس والمنصة.",
    last7Days:"آخر 7 أيام",
    last14Days:"آخر 14 يومًا",
    last30Days:"آخر 30 يومًا",
    currentPeriod:"الفترة الحالية",
    previousPeriod:"الفترة السابقة",
    allPlatforms:"جميع المنصات",
    platform:"المنصة",
    newStatus:"حملات جديدة",
    updatedStatus:"محدّث",
    expiredStatus:"منتهي",
    expiring7:"≤7 أيام",
    expiring30:"8–30 يومًا",
    noEndDate:"بدون تاريخ نهاية",
    chartTotal:"الإجمالي",
    chartPeriod:"الفترة",
    comparisonUp:"ارتفاع",
    comparisonDown:"انخفاض",
    comparisonFlat:"بدون تغيير",
    campaignCategoryDistribution:"توزيع فئات الحملات",
    campaignCategoryDistributionNote:"حصة كل فئة من إجمالي الحملات النشطة. اضغط على الفئة لعرض حملاتها.",
    upcomingExpiries7d:"تنتهي خلال 7 أيام",
    recentMarketChanges:"أحدث تغيّرات السوق",
    verifiedChangesOnly:"تغيّرات موثقة فقط",
    noUpcomingExpiries:"لا توجد حملات تنتهي خلال 7 أيام.",
    noRecentMarketChanges:"لا توجد تغيّرات سوقية موثقة خلال آخر 30 يومًا.",
    daysRemaining:"أيام متبقية",
    expiresToday:"تنتهي اليوم",
    dataUpToDate:"البيانات محدثة",
    dataMayBeDelayed:"قد تتأخر بعض بيانات المنافسين",
    lastUpdated:"آخر تحديث",
    shareOfActive:"من الحملات النشطة",
    highestCompetitor:"الأعلى",
    selectToView:"اضغط لعرض السجلات"
  });
  Object.assign(I18N.en,{
    marketAnalytics:"Market analytics",
    executiveView:"Executive view",
    keyMarketDevelopments:"Key market developments",
    managementAttention:"Management attention",
    recommendedActions:"Recommended actions",
    portfolioInsight:"Portfolio insight",
    campaignsByCompetitorNote:"Active campaigns split by category. Select a block to filter the inventory.",
    campaignChanges:"Campaign changes",
    campaignChanges30d:"Campaign changes",
    campaignChangesNote:"Verified market events during the last {days} days; Admin reviews and data backfills are excluded.",
    campaignMixByCompetitor:"Campaign mix by competitor",
    campaignMixNote:"Relative distribution of active campaigns across the main categories.",
    coverageMatrixNote:"Bubble size reflects the number of campaigns. Select a bubble to filter the inventory.",
    offersAndRisk:"Offers and expiry risk",
    remittanceComparisonNote:"Active remittance campaigns by competitor.",
    merchantComparisonNote:"Merchant offers remain separate from campaign KPIs.",
    mechanicsMixNote:"Most-used offer mechanics across active campaigns.",
    expiryRiskNote:"Campaigns nearing expiry, missing an end date, or recently expired.",
    socialMediaActivity:"Social media activity",
    socialActivityNote:"Current period versus the equivalent previous period by competitor and platform.",
    last7Days:"Last 7 days",
    last14Days:"Last 14 days",
    last30Days:"Last 30 days",
    currentPeriod:"Current period",
    previousPeriod:"Previous period",
    allPlatforms:"All platforms",
    platform:"Platform",
    newStatus:"New campaigns",
    updatedStatus:"Updated",
    expiredStatus:"Expired",
    expiring7:"≤7 days",
    expiring30:"8–30 days",
    noEndDate:"No end date",
    chartTotal:"Total",
    chartPeriod:"Period",
    comparisonUp:"Increase",
    comparisonDown:"Decrease",
    comparisonFlat:"No change",
    campaignCategoryDistribution:"Campaign category distribution",
    campaignCategoryDistributionNote:"Share of active campaigns by category. Select a category to view its campaigns.",
    upcomingExpiries7d:"Expiring within 7 days",
    recentMarketChanges:"Recent market changes",
    verifiedChangesOnly:"Verified changes only",
    noUpcomingExpiries:"No campaigns expire within the next 7 days.",
    noRecentMarketChanges:"No verified market changes were recorded in the last 30 days.",
    daysRemaining:"days remaining",
    expiresToday:"Expires today",
    dataUpToDate:"Data up to date",
    dataMayBeDelayed:"Some competitor data may be delayed",
    lastUpdated:"Last updated",
    shareOfActive:"of active campaigns",
    highestCompetitor:"Highest",
    selectToView:"Select to view records"
  });
  Object.assign(I18N.ar,{
    reviewCenter:"مركز مراجعة الحملات وعروض الشركاء",reviewCenterHint:"راجع الحملات وعروض الشركاء المحتملة. يمكن اعتماد كل عرض شريك محدد كسجل مستقل، أو تجميع عدة أدلة في حملة واحدة.",
    selectedCount:"العناصر المحددة",groupAsCampaign:"تجميع المحدد كحملة واحدة",confirmSeparateMerchants:"اعتماد المحدد كعروض شريك منفصلة",linkExisting:"ربط بحملة موجودة",markNotCampaign:"ليست حملة",markExpired:"منتهية",reviewQueuedBg:"تم الإرسال — يُطبَّق خلال دقائق، تقدر تكمل المراجعة",reviewAppliedBg:"تم الحفظ والنشر ✓",markAwareness:"محتوى توعوي",confirmCampaign:"اعتماد كحملة",confirmMerchant:"اعتماد كعرض شريك",clearSelection:"إلغاء التحديد",
    suggestedType:"التصنيف المقترح",reviewReasons:"أسباب المراجعة",officialEvidence:"الدليل الرسمي",selectAllVisible:"تحديد النتائج الظاهرة",sameCompetitorRequired:"لا يمكن تجميع عناصر منافسين مختلفين. اختر عناصر لمنافس واحد.",
    createOneCampaign:"إنشاء سجل حملة واحد",recordType:"نوع السجل",campaignTitle:"اسم الحملة",campaignSummary:"ملخص الحملة",officialSourceRequired:"رابط رسمي تفصيلي",saveDecision:"حفظ القرار",cancel:"إلغاء",chooseCampaign:"اختر الحملة",accessDenied:"هذه الصفحة متاحة للأدمن فقط.",
    reviewSaving:"جاري إرسال القرار…",reviewQueued:"تم إرسال القرار، جاري الحفظ…",reviewSaved:"تم حفظ القرار وتحديث الموقع.",reviewSaveFailed:"تعذر حفظ قرار المراجعة",reviewBusy:"يوجد قرار مراجعة آخر قيد الحفظ",noReviewItems:"لا توجد عناصر تحتاج مراجعة حاليًا.",allReasons:"كل الأسباب",allSources:"كل المصادر",openReviewCenter:"فتح مركز المراجعة",
    merchantCandidates:"عروض شريك محتملة",suggestedCampaign:"حملات محتملة",suggestedUnclassified:"بدون تصنيف مقترح",merchantBulkWebsiteOnly:"الاعتماد الجماعي المنفصل متاح فقط للعناصر المصنفة كعروض شريك محتملة والمكتشفة من صفحات رسمية. استخدم ربط بحملة للمنشورات الاجتماعية.",bulkMerchantConfirm:"سيتم اعتماد {count} عنصر كعروض شريك مستقلة، ولن يتم دمجها في عرض واحد. هل تريد المتابعة؟",
    fullReviewScan:"تشغيل فحص شامل للمراجعة",fullReviewScanConfirm:"سيتم تحديث جميع المنافسين ومقارنة كل عناصر Needs Review بالحملات وعروض الشركاء الموجودة. قد يستغرق ذلك عدة دقائق. هل تريد المتابعة؟",lastFullReviewScan:"آخر فحص شامل",reviewCleaned:"تم تنظيف",autoLinked:"تم الربط تلقائيًا",duplicatesRemoved:"تكرارات أزيلت"
  });
  Object.assign(I18N.en,{
    reviewCenter:"Campaign & Merchant Review Center",reviewCenterHint:"Review potential campaigns and merchant offers. Approve each selected merchant offer as a separate record, or group several evidence items into one campaign.",
    selectedCount:"Selected items",groupAsCampaign:"Group selected as one campaign",confirmSeparateMerchants:"Confirm selected as separate merchant offers",linkExisting:"Link to existing campaign",markNotCampaign:"Not a campaign",markExpired:"Expired",reviewQueuedBg:"Sent — applies in a few minutes, keep reviewing",reviewAppliedBg:"Saved and published ✓",markAwareness:"Awareness",confirmCampaign:"Confirm campaign",confirmMerchant:"Confirm merchant offer",clearSelection:"Clear selection",
    suggestedType:"Suggested type",reviewReasons:"Review reasons",officialEvidence:"Official evidence",selectAllVisible:"Select visible results",sameCompetitorRequired:"Items from different competitors cannot be grouped. Select one competitor only.",
    createOneCampaign:"Create one campaign record",recordType:"Record type",campaignTitle:"Campaign title",campaignSummary:"Campaign summary",officialSourceRequired:"Specific official source URL",saveDecision:"Save decision",cancel:"Cancel",chooseCampaign:"Choose campaign",accessDenied:"This page is available to Admin users only.",
    reviewSaving:"Sending decision…",reviewQueued:"Decision queued; saving…",reviewSaved:"Decision saved and site updated.",reviewSaveFailed:"Could not save review decision",reviewBusy:"Another review decision is being saved",noReviewItems:"No items currently need review.",allReasons:"All reasons",allSources:"All sources",openReviewCenter:"Open review center",
    merchantCandidates:"Potential merchant offers",suggestedCampaign:"Potential campaigns",suggestedUnclassified:"No suggested type",merchantBulkWebsiteOnly:"Separate bulk approval is only available for items classified as potential Merchant Offers and discovered from official offer pages. Use Link to existing campaign for social posts.",bulkMerchantConfirm:"Confirm {count} items as separate Merchant Offer records? They will not be merged into one offer.",
    fullReviewScan:"Run full review scan",fullReviewScanConfirm:"This will refresh all competitors and compare every Needs Review item with existing campaigns and merchant offers. It may take several minutes. Continue?",lastFullReviewScan:"Last full review scan",reviewCleaned:"Cleaned",autoLinked:"Auto-linked",duplicatesRemoved:"Duplicates removed"
  });
  Object.assign(I18N.ar,{
    exploreCompetitors:"استكشف المنافسين",exploreCompetitorsHint:"اختر منافسًا لعرض حملاته وتحليلاته في صفحته المستقلة.",
    customPeriod:"فترة مخصصة",fromDate:"من",toDate:"إلى",applyPeriod:"تطبيق",
    mergeCampaign:"دمج الحملة",mergeCampaignTitle:"دمج حملات متداخلة",mergeCampaignHint:"اختر الحملة الأساسية. سيتم نقل الأدلة والمنشورات إليها وأرشفة الحملة الحالية مع حفظ سجل القرار.",
    mergeInto:"الدمج مع",mergeConfirm:"دمج الحملة الحالية في الحملة المحددة؟ يمكن استعادتها من سجل الدمج.",mergeQueued:"تم إرسال طلب الدمج…",mergeCompleted:"تم دمج الحملتين وتحديث الموقع.",
    mergedCampaign:"حملة مدمجة",undoMerge:"استعادة الدمج",undoMergeConfirm:"استعادة الحملة المدمجة وإعادة الروابط السابقة؟",noMergeTargets:"لا توجد حملة أخرى مناسبة للدمج.",
    overviewNav:"نظرة عامة",competitorsNav:"المنافسون",summaryNav:"ملخص الإدارة",analyticsNav:"التحليلات",inventoryNav:"سجل الحملات",
    viewOriginalPost:"عرض البوست الأصلي",sfLike:"أعجبني",sfComment:"تعليق",sfShare:"مشاركة",imageFromPost:"صورة من بوست مرتبط بالعرض",scHeroTitle:"كل حملات المنافسين في مكان واحد",scHeroText:"حملات موثّقة من المواقع الرسمية للمنافسين، مع الصور وتواريخ الانتهاء، لنعرف وش يتحرك في السوق.",scActiveCampaigns:"الحملات النشطة",scMerchantOffers:"عروض التجار النشطة",scCampaigns:"الحملات",scMerchants:"عروض التجار",scAll:"الكل",scNew:"جديد",scSoon:"تنتهي قريبًا",scCompetitors:"المنافسون",scCompetitorsSub:"النشط الآن · الجديد هذا الأسبوع",scCategory:"فلتر التصنيف",scByCategory:"حسب التصنيف",scLatestPosts:"آخر بوستات السوشيال",scNoEnd:"بدون تاريخ انتهاء",scDaysLeft:"باقي {n} يوم",scEnds:"ينتهي",scFromPost:"من بوست",scNothing:"لا توجد نتائج",scSuggest:"{n} مقترح عرض تاجر من السوشيال بانتظار المراجعة",previewLayout:"معاينة عندي",layoutPublished:"تم نشر تصميم الموقع بنجاح.",layoutQueued:"جاري حفظ تصميم الموقع…",marketOverview:"نظرة عامة على السوق",marketOverviewDetail:"مخزون الحملات الموثقة ونشاط المنافسين."
  });
  Object.assign(I18N.en,{
    exploreCompetitors:"Explore competitors",exploreCompetitorsHint:"Select a competitor to open its dedicated campaigns and analysis page.",
    customPeriod:"Custom period",fromDate:"From",toDate:"To",applyPeriod:"Apply",
    mergeCampaign:"Merge campaign",mergeCampaignTitle:"Merge overlapping campaigns",mergeCampaignHint:"Choose the primary campaign. Evidence and social posts will move to it, while this campaign is safely archived with an audit record.",
    mergeInto:"Merge into",mergeConfirm:"Merge this campaign into the selected primary campaign? It can be restored from the merge history.",mergeQueued:"Merge request queued…",mergeCompleted:"Campaigns merged and the site was updated.",
    mergedCampaign:"Merged campaign",undoMerge:"Undo merge",undoMergeConfirm:"Restore the merged campaign and its previous links?",noMergeTargets:"No other suitable campaign is available for merging.",
    overviewNav:"Overview",competitorsNav:"Competitors",summaryNav:"Management Summary",analyticsNav:"Analytics",inventoryNav:"Inventory",
    viewOriginalPost:"View original post",sfLike:"Like",sfComment:"Comment",sfShare:"Share",imageFromPost:"Image from a post linked to this offer",scHeroTitle:"Every competitor campaign in one place",scHeroText:"Verified from the competitors' official sites, with images and end dates, so you can see what is moving in the market.",scActiveCampaigns:"Active campaigns",scMerchantOffers:"Active merchant offers",scCampaigns:"Campaigns",scMerchants:"Merchant offers",scAll:"All",scNew:"New",scSoon:"Ending soon",scCompetitors:"Competitors",scCompetitorsSub:"Active now · new this week",scCategory:"Category filter",scByCategory:"By category",scLatestPosts:"Latest social posts",scNoEnd:"No end date",scDaysLeft:"{n} days left",scEnds:"Ends",scFromPost:"From post",scNothing:"No results",scSuggest:"{n} merchant-offer suggestions from social awaiting review",previewLayout:"Preview for me",layoutPublished:"The site layout was published successfully.",layoutQueued:"Saving the site layout…",marketOverview:"Market Overview",marketOverviewDetail:"Verified campaign inventory and competitor activity."
  });
  let AUTH={authenticated:false,role:"viewer",user:""};
  async function loadAuth(){try{const r=await fetch("/__session",{cache:"no-store",credentials:"same-origin"});if(r.ok){const v=await r.json();AUTH={authenticated:!!v.authenticated,role:v.role||"viewer",user:v.username||v.user||""};}}catch{}return AUTH;}
  const auth=()=>({...AUTH});
  const isAdmin=()=>AUTH.role==="admin";
  const language=()=>localStorage.getItem(LANG_KEY)||"en"; const t=k=>I18N[language()]?.[k]??I18N.en[k]??k;
  function setLanguage(v){localStorage.setItem(LANG_KEY,v);applyLanguage();window.dispatchEvent(new CustomEvent("cm:language"));}
  function applyLanguage(){const l=language();document.documentElement.lang=l;document.documentElement.dir=l==="ar"?"rtl":"ltr";document.querySelectorAll("[data-i18n]").forEach(n=>n.textContent=t(n.dataset.i18n));document.querySelectorAll("[data-i18n-placeholder]").forEach(n=>n.placeholder=t(n.dataset.i18nPlaceholder));document.querySelectorAll("[data-language-toggle]").forEach(n=>{n.textContent=t("language");n.onclick=()=>setLanguage(l==="ar"?"en":"ar");});}
  const initLanguage=applyLanguage;
  function el(tag,attrs={},...children){const n=document.createElement(tag);Object.entries(attrs||{}).forEach(([k,v])=>{if(v===null||v===undefined||v===false)return;if(k==="class")n.className=v;else if(k.startsWith("on")&&typeof v==="function")n.addEventListener(k.slice(2).toLowerCase(),v);else if(k==="checked")n.checked=!!v;else if(k==="selected")n.selected=!!v;else n.setAttribute(k,String(v));});children.flat(Infinity).filter(v=>v!==null&&v!==undefined&&v!==false).forEach(c=>n.append(c instanceof Node?c:document.createTextNode(String(c))));return n;}
  function clear(n){while(n?.firstChild)n.removeChild(n.firstChild);} const byId=rows=>Object.fromEntries((rows||[]).map(r=>[r.id,r])); const competitorName=r=>r?.name_en||"—"; const taxonomyName=r=>language()==="ar"?r?.name_ar:r?.name_en;
  const competitorLogo=id=>{const safe=String(id||"").replace(/[^a-z0-9-]/gi,"");return document.body.classList.contains("layout-intelligence-os")&&["barq","tiqmo","d360-bank"].includes(safe)?`assets/logos/${safe}-dark.png?v=2`:`assets/logos/${safe}.webp?v=2`;};
  function formatDate(v,time=false){if(!v)return"—";const d=new Date(v);if(Number.isNaN(d.getTime()))return String(v);return new Intl.DateTimeFormat(language()==="ar"?"ar-SA":"en-GB",time?{dateStyle:"medium",timeStyle:"short"}:{dateStyle:"medium"}).format(d);}
  const dateInput=v=>{if(!v)return"";const d=new Date(v);return Number.isNaN(d.getTime())?"":d.toISOString().slice(0,10);}; const toIsoDate=v=>v?`${v}T00:00:00+00:00`:null;
  function timeAgo(v){if(!v)return"—";const ms=Date.now()-new Date(v).getTime();if(ms<60000)return"now";if(ms<3600000)return`${Math.floor(ms/60000)}m`;if(ms<86400000)return`${Math.floor(ms/3600000)}h`;return`${Math.floor(ms/86400000)}d`;}
  const withinDays=(i,d)=>{const x=new Date(i.published_at||i.last_changed||0);return!Number.isNaN(x.getTime())&&x>=new Date(Date.now()-d*86400000);};
  function countBy(items,getter){const m=new Map();items.forEach(i=>{const raw=getter(i);(Array.isArray(raw)?raw:[raw]).filter(Boolean).forEach(k=>m.set(k,(m.get(k)||0)+1));});return m;}
  const blankOverrides=()=>({schema_version:3,items:{},new_items:[],review_history:[]});
  function getOverrides(){try{const v=JSON.parse(localStorage.getItem(OVERRIDE_KEY)||"null")||blankOverrides();v.items||={};v.new_items||=[];v.review_history||=[];return v;}catch{return blankOverrides();}}
  const setOverrides=v=>localStorage.setItem(OVERRIDE_KEY,JSON.stringify(v));
  function dateOnly(v){const m=String(v||"").match(/^(\d{4})-(\d{2})-(\d{2})/);return m?`${m[1]}-${m[2]}-${m[3]}`:"";}
  function todayDateOnly(){const d=new Date(),y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,"0"),day=String(d.getDate()).padStart(2,"0");return `${y}-${m}-${day}`;}
  function setupReportDownloads(){const stamp=todayDateOnly(),nonce=Date.now();document.querySelectorAll("[data-report-download]").forEach(link=>{const url=new URL("competitor_campaigns_latest.xlsx",location.href);url.searchParams.set("download",String(nonce));link.href=url.href;link.download=`Competitor-Analysis-${stamp}.xlsx`;});}
  function dayDiff(a,b){const ad=new Date(`${a}T00:00:00Z`),bd=new Date(`${b}T00:00:00Z`);return Math.round((ad-bd)/86400000);}
  function lifecycleFor(item){const today=todayDateOnly(),start=dateOnly(item?.start_date),end=dateOnly(item?.end_date);if(start&&start>today)return{status:"Upcoming",active:true};if(end){const days=dayDiff(end,today);if(days<0)return{status:"Expired",active:false};if(days<=7)return{status:"Expiring ≤7 Days",active:true};if(days<=30)return{status:"Expiring 8–30 Days",active:true};return{status:"Active",active:true};}return{status:"End Date Not Stated",active:true};}
  function staleNoEndNote(v){const x=String(v||"").trim().toLowerCase();return !!x&&(x.includes("end date is not stated")||x.includes("end date not stated")||x.includes("no end date")||x.includes("تاريخ الانتهاء غير")||x.includes("تاريخ انتهاء غير")||x.includes("لم يتم ذكر تاريخ الانتهاء")||x.includes("لم يذكر تاريخ الانتهاء"));}
  function normalizeLifecycle(item){const r={...item};if(["campaign","merchant_offer"].includes(r.content_type)){const life=lifecycleFor(r);r.current_status=life.status;r.active=life.active;if(r.end_date&&staleNoEndNote(r.terms_note))r.terms_note="";}return r;}
  function applyOverride(i,p){const r={...i,...(p||{}),...(p?{manual_override:true}:{})};if(p?.campaign_category){r.primary_category=p.campaign_category;r.categories=[p.campaign_category];}r.social_links=Object.fromEntries(Object.entries(r.social_links||{}).filter(([,u])=>u));return normalizeLifecycle(r);}
  function localOverrideCount(){try{const o=getOverrides();return Object.values(o.items||{}).filter(p=>!(p&&p.pending_request_id)).length+(o.new_items||[]).filter(r=>!r.pending_request_id).length;}catch{return 0;}}
  function pendingSaveCount(){try{const o=getOverrides();return Object.values(o.items||{}).filter(p=>p&&p.pending_request_id).length+(o.new_items||[]).filter(r=>r.pending_request_id).length;}catch{return 0;}}
  async function sendLocalEditsToServer(){const o=getOverrides();const jobs=[];for(const [id,p] of Object.entries(o.items||{})){if(!p||p.pending_request_id)continue;if(p.deleted)jobs.push([id,{action:"delete_item",item_ids:[id]}]);else{const d=v=>v?String(v).slice(0,10):"";jobs.push([id,{action:"edit_item",item_ids:[id],...(p.title?{title:p.title}:{}),...(p.summary||p.snippet?{summary:p.summary||p.snippet}:{}),...(p.content_type?{record_type:p.content_type}:{}),...(p.campaign_category?{campaign_category:p.campaign_category}:{}),...("start_date" in p?{start_date:d(p.start_date)}:{}),...("end_date" in p?{end_date:d(p.end_date)}:{}),...(p.official_campaign_page_url?{official_source_url:p.official_campaign_page_url}:{}),...(p.primary_official_source_url?{primary_source_url:p.primary_official_source_url}:{}),...(p.mechanic?{mechanic:p.mechanic}:{}),...(p.eligibility?{eligibility:p.eligibility}:{}),...(p.terms_note?{terms_note:p.terms_note}:{}),...(p.social_links&&Object.keys(p.social_links).length?{social_links:p.social_links}:{})}]);}}const failed=[];for(const [id,payload] of jobs){try{const requestId=await queueAdminDecision(payload);saveItemOverride(id,{pending_request_id:requestId});}catch(e){failed.push(`${id}: ${e.message||e}`);}}for(const row of (o.new_items||[]).filter(r=>!r.pending_request_id)){const url=row.official_campaign_page_url||row.primary_official_source_url;if(!url){failed.push(`${row.title||row.id}: no official URL`);continue;}try{await queueAdminDecision({action:"add_item",item_ids:["new:item"],competitor_id:row.competitor_id,campaign_category:row.campaign_category||"other",title:row.title||"",official_source_url:url});const v=getOverrides();v.new_items=(v.new_items||[]).filter(r=>r.id!==row.id);setOverrides(v);}catch(e){failed.push(`${row.title||row.id}: ${e.message||e}`);}}return failed;}
  function showLocalOverrideNotice(){const n=localOverrideCount(),pending=pendingSaveCount();const old=document.getElementById("local-overrides-notice");if(old)old.remove();if(!n&&!pending)return;const host=document.querySelector("main")||document.body;const parts=[];if(pending)parts.push(el("p",{},t("pendingSavesNotice").replace("{n}",pending)));if(n){parts.push(el("p",{},t("legacyLocalEditsNotice").replace("{n}",n)));const actions=el("div",{class:"local-overrides-notice__actions"});if(isAdmin()){const send=el("button",{type:"button",class:"button button--primary",onclick:async()=>{send.disabled=true;send.textContent=t("mergeQueued");const failed=await sendLocalEditsToServer();if(failed.length)alert(`${t("reviewSaveFailed")}:\n${failed.join("\n")}`);location.reload();}},t("sendLocalEdits"));actions.append(send);actions.append(el("button",{type:"button",class:"button button--secondary",onclick:exportOverrides},t("exportEdits")));}actions.append(el("button",{type:"button",class:"button button--secondary",onclick:()=>{if(!confirm(t("clearLocalEditsConfirm")))return;const v=getOverrides();for(const [id,p] of Object.entries(v.items||{}))if(!(p&&p.pending_request_id))delete v.items[id];v.new_items=(v.new_items||[]).filter(r=>r.pending_request_id);setOverrides(v);location.reload();}},t("clearLocalEdits")));parts.push(actions);}host.prepend(el("div",{id:"local-overrides-notice",class:"local-overrides-notice",role:"status"},...parts));}
  function settlePendingOverrides(data){try{const v=getOverrides();const byId=new Map((data.items||[]).map(i=>[i.id,i]));let changed=false;for(const [id,p] of Object.entries(v.items||{})){if(!p||!p.pending_request_id)continue;const row=byId.get(id);if((p.deleted&&!row)||(row&&row.review_request_id===p.pending_request_id)){delete v.items[id];changed=true;}}if(changed){v.updated_at=new Date().toISOString();setOverrides(v);}}catch{}}
  async function queueAdminDecision(payload){if(!isAdmin())throw new Error("Admin access required");const response=await fetch("/__review",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json","X-Requested-With":"competitor-monitor"},body:JSON.stringify(payload)});let result={};try{result=await response.json();}catch{}if(!response.ok)throw new Error(result.message||result.error||`HTTP ${response.status}`);return result.request_id;}
  function applyOverrides(data){settlePendingOverrides(data);return data;}
  function publicTitleKey(v){return String(v||"").normalize("NFKC").toLowerCase().replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed]/gu,"").replace(/ـ/gu,"").replace(/[®™©]/gu," ").replace(/[^\p{L}\p{N}%]+/gu," ").split(/\s+/).filter(Boolean).filter(x=>!["offer","offers","campaign","campaigns","promotion","promotions","promo","deal","deals","عرض","عروض","حملة","حملات"].includes(x)).join(" ");}
  function publicUrlKey(v){if(!v)return"";try{const u=new URL(v,location.href);const host=u.hostname.toLowerCase().replace(/^www\./,"");let path=u.pathname.replace(/\/{2,}/g,"/").replace(/\/$/,"").toLowerCase()||"/";path=path.replace(/^\/(ar|en)(?=\/)/,"");const q=[...u.searchParams.entries()].filter(([k])=>!k.toLowerCase().startsWith("utm_")).sort().map(([k,val])=>`${k.toLowerCase()}=${val}`).join("&");return`${host}${path}${q?`?${q}`:""}`;}catch{return String(v).toLowerCase().replace(/\/$/,"");}}
  function publicCampaignRank(i){if(i.source_type==="inventory"&&i.manual_override)return 70;if(i.source_type==="inventory")return 60;if(i.source_type==="manual")return 50;if(i.manual_override)return 45;if(i.verified&&i.official_campaign_page_url)return 30;if(i.source_type==="website")return 20;return 10;}
  function dedupePublicItems(data){/* The server consolidates duplicates; the browser shows published data and stats as-is. */const all=data.items||[],merged=all.filter(i=>i.merged_into);data.items=[...all.filter(i=>!i.merged_into),...(isAdmin()?merged:[])];return data;}
  async function loadData(){const r=await fetch("data.json",{cache:"no-cache",credentials:"same-origin"});if(!r.ok)throw new Error(`HTTP ${r.status}`);const out=dedupePublicItems(applyOverrides(await r.json()));markGenericMedia(out);try{setTimeout(showLocalOverrideNotice,0);}catch{}return out;}
  const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  function refreshLock(){try{return JSON.parse(localStorage.getItem(REFRESH_KEY)||"null");}catch{return null;}}
  function saveRefreshLock(value){try{value?localStorage.setItem(REFRESH_KEY,JSON.stringify(value)):localStorage.removeItem(REFRESH_KEY);}catch{}}
  function setRefreshControls(disabled,label=""){document.querySelectorAll("[data-refresh-control],#refresh-all,#refresh-competitor").forEach(button=>{if(!button.dataset.refreshLabel)button.dataset.refreshLabel=button.textContent||"";button.disabled=disabled;if(label)button.textContent=label;else button.textContent=button.dataset.refreshLabel;});}
  function refreshSummaryText(summary,scan=null){const lines=[
    t("refreshComplete"),
    `${t("newOffersCount")}: ${Number(summary?.new_offers||0)}`,
    `${t("updatedOffersCount")}: ${Number(summary?.updated_offers||0)}`,
    `${t("unchangedOffersCount")}: ${Number(summary?.unchanged_offers||0)}`,
    `${t("newPostsCount")}: ${Number(summary?.new_posts||0)}`,
    `${t("needsReview")}: ${Number(summary?.needs_review||0)}`,
    `${t("failedSourcesCount")}: ${Number(summary?.failed_sources||0)}`,
    `${t("zeroSourcesCount")}: ${Number(summary?.zero_item_sources||0)}`,
  ];if(scan)lines.push(`${t("reviewCleaned")}: ${Number(scan.cleaned||0)}`,`${t("autoLinked")}: ${Number(scan.linked_social||0)}`,`${t("duplicatesRemoved")}: ${Number(scan.counted_duplicates_removed||0)+Number(scan.review_duplicates_removed||0)}`);return lines.join("\n");}
  async function refreshStatus(requestId){const r=await fetch(`/__refresh-status?request_id=${encodeURIComponent(requestId)}`,{cache:"no-store",credentials:"same-origin"});let payload={};try{payload=await r.json();}catch{}if(!r.ok&&r.status!==202)throw new Error(payload.message||payload.error||`HTTP ${r.status}`);return payload;}
  async function completedRefreshData(requestId){for(let attempt=0;attempt<24;attempt+=1){try{const data=await loadData();if(data.refresh_summary?.request_id===requestId)return data;}catch{}await sleep(5000);}return null;}
  async function waitForRefresh(lock,button=null){if(!lock?.requestId)return false;setRefreshControls(true,t("refreshWaiting"));if(button)button.textContent=t("refreshWaiting");const started=Number(lock.startedAt||Date.now());try{while(Date.now()-started<30*60*1000){const status=await refreshStatus(lock.requestId);if(status.status==="completed"){if(status.conclusion!=="success")throw new Error(status.conclusion||t("refreshFailed"));const data=await completedRefreshData(lock.requestId);saveRefreshLock(null);alert(data?refreshSummaryText(data.refresh_summary,data.full_review_scan):t("refreshComplete"));location.reload();return true;}await sleep(8000);}throw new Error(t("refreshTimedOut"));}catch(error){saveRefreshLock(null);setRefreshControls(false);if(button)button.title=String(error?.message||error);alert(`${t("refreshFailed")}: ${error?.message||error}`);return false;}}
  async function resumeRefresh(){if(!isAdmin())return false;const lock=refreshLock();if(!lock)return false;if(Date.now()-Number(lock.startedAt||0)>35*60*1000){saveRefreshLock(null);return false;}return waitForRefresh(lock);}
  async function triggerRefresh(competitor="all",button=null){if(!isAdmin())return false;const existing=refreshLock();if(existing&&Date.now()-Number(existing.startedAt||0)<35*60*1000)return waitForRefresh(existing,button);setRefreshControls(true,t("refreshRunning"));try{const r=await fetch("/__refresh",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json","X-Requested-With":"competitor-monitor"},body:JSON.stringify({competitor})});let payload={};try{payload=await r.json();}catch{}if(!r.ok){if(r.status===409)throw new Error(t("refreshBusy"));throw new Error(payload.message||payload.error||`HTTP ${r.status}`);}if(!payload.request_id)throw new Error("Refresh request ID missing");const lock={requestId:payload.request_id,competitor,startedAt:Date.now()};saveRefreshLock(lock);if(button)button.textContent=t("refreshQueued");return waitForRefresh(lock,button);}catch(error){saveRefreshLock(null);setRefreshControls(false);if(button)button.title=String(error?.message||error);alert(`${t("refreshFailed")}: ${error?.message||error}`);return false;}}
  async function submitAdminDecision(payload,statusNode=null){
    if(!isAdmin())return false;
    try{
      const layoutAction=payload?.action==="set_site_layout";
      if(statusNode)statusNode.textContent=t(layoutAction?"layoutQueued":"mergeQueued");
      const response=await fetch("/__review",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json","X-Requested-With":"competitor-monitor"},body:JSON.stringify(payload)});
      let result={};try{result=await response.json();}catch{}
      if(!response.ok)throw new Error(result.message||result.error||`HTTP ${response.status}`);
      const requestId=result.request_id,started=Date.now();
      while(Date.now()-started<30*60*1000){
        const check=await fetch(`/__review-status?request_id=${encodeURIComponent(requestId)}`,{cache:"no-store",credentials:"same-origin"});
        let progress={};try{progress=await check.json();}catch{}
        if(check.ok&&progress.status==="completed"){
          if(progress.conclusion!=="success")throw new Error(progress.conclusion||t("reviewSaveFailed"));
          if(layoutAction)localStorage.removeItem("cm_home_layout_preview");
          if(statusNode)statusNode.textContent=t(layoutAction?"layoutPublished":"mergeCompleted");
          await sleep(1000);location.reload();return true;
        }
        if(!check.ok&&check.status!==202)throw new Error(progress.message||progress.error||`HTTP ${check.status}`);
        await sleep(8000);
      }
      throw new Error(t("refreshTimedOut"));
    }catch(error){if(statusNode)statusNode.textContent="";alert(`${t("reviewSaveFailed")}: ${error?.message||error}`);return false;}
  }
  function openMergeDialog(item,data){
    if(!isAdmin()||item.content_type!=="campaign")return;
    if(item.merged_into){if(confirm(t("undoMergeConfirm")))submitAdminDecision({action:"undo_merge",item_ids:[item.id]});return;}
    document.getElementById("cm-merge")?.remove();
    const protectedCategories=new Set(["remittance","musaned","sadad","card","engagement"]),sourceCategory=item.campaign_category||item.primary_category||"other";
    const targets=(data.items||[]).filter(row=>{const targetCategory=row.campaign_category||row.primary_category||"other",compatible=!(protectedCategories.has(sourceCategory)&&protectedCategories.has(targetCategory)&&sourceCategory!==targetCategory);return row.id!==item.id&&row.competitor_id===item.competitor_id&&row.content_type==="campaign"&&row.active!==false&&!row.merged_into&&compatible;});
    if(!targets.length)return alert(t("noMergeTargets"));
    const select=el("select",{},...targets.sort((a,b)=>String(a.title||"").localeCompare(String(b.title||""))).map(row=>el("option",{value:row.id},row.title||row.id)));
    const status=el("span",{class:"review-save-status-inline"});
    const modal=el("div",{id:"cm-merge",class:"modal-backdrop"},el("section",{class:"modal modal--compact"},el("header",{class:"modal__header"},el("h2",{},t("mergeCampaignTitle")),el("button",{class:"icon-button",onclick:()=>modal.remove()},"×")),el("div",{class:"modal__body"},el("p",{class:"editor-note"},t("mergeCampaignHint")),field(t("mergeInto"),select),status),el("footer",{class:"modal__footer"},el("button",{class:"button button--ghost",onclick:()=>modal.remove()},t("cancel")),el("button",{class:"button button--primary",onclick:event=>{if(!confirm(t("mergeConfirm")))return;event.currentTarget.disabled=true;submitAdminDecision({action:"merge_campaigns",item_ids:[item.id],target_campaign_id:select.value},status);}},t("mergeCampaign")))));
    document.body.appendChild(modal);modal.addEventListener("click",event=>{if(event.target===modal)modal.remove();});
  }
  function saveItemOverride(id,patch){if(!isAdmin())return;const v=getOverrides();v.updated_at=new Date().toISOString();v.items[id]={...(v.items[id]||{}),...patch};setOverrides(v);}
  function resetItemOverride(id){if(!isAdmin())return;const v=getOverrides();delete v.items[id];v.updated_at=new Date().toISOString();setOverrides(v);}
  function addNewItem(row){if(!isAdmin())return;const v=getOverrides();v.updated_at=new Date().toISOString();v.new_items.push(row);setOverrides(v);}
  function downloadBlob(name,text,type){const blob=new Blob([text],{type});const a=el("a",{href:URL.createObjectURL(blob),download:name});document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);}
  function exportOverrides(){if(!isAdmin())return;const v=getOverrides();v.updated_at=new Date().toISOString();downloadBlob("manual_overrides.json",JSON.stringify(v,null,2),"application/json");}
  function deleteCampaign(item,options={}){if(!isAdmin()||!item||item.content_type!=="campaign")return false;if(!confirm(t("deleteConfirm")))return false;saveItemOverride(item.id,{deleted:true,active:false,current_status:"Deleted",deleted_at:new Date().toISOString(),deleted_title:item.title||"",deleted_competitor_id:item.competitor_id||"",deleted_url:item.official_campaign_page_url||item.primary_official_source_url||item.link||""});queueAdminDecision({action:"delete_item",item_ids:[item.id]}).then(requestId=>{saveItemOverride(item.id,{pending_request_id:requestId});alert(t("adminSavedServer"));if(options.redirect){location.href=options.redirect;}else{location.reload();}}).catch(error=>{alert(`${t("reviewSaveFailed")}: ${error.message||error}`);resetItemOverride(item.id);location.reload();});return true;}
  function importOverrides(file){if(!isAdmin())return;const reader=new FileReader();reader.onload=()=>{try{const v=JSON.parse(reader.result);setOverrides({...blankOverrides(),...v,items:v.items||{},new_items:v.new_items||[],review_history:v.review_history||[]});location.reload();}catch(e){alert(String(e));}};reader.readAsText(file);}
  const activeCampaigns=items=>items.filter(i=>i.active!==false&&i.content_type==="campaign"); const activeMerchants=items=>items.filter(i=>i.active!==false&&i.content_type==="merchant_offer"); const socialPosts=(items,days=null)=>items.filter(i=>i.active!==false&&i.source_type==="social"&&(!days||withinDays(i,days)));
  function alerts(items){const cutoff=new Date(localStorage.getItem(ALERT_KEY)||"1970-01-01T00:00:00Z");return[...new Map(items.filter(i=>{const d=new Date(i.last_changed||i.first_seen||0);return((!i.baseline_import&&d>cutoff)||(i.review_required&&d>cutoff));}).map(i=>[i.id,i])).values()].sort((a,b)=>new Date(b.last_changed||0)-new Date(a.last_changed||0));}
  const acknowledgeAlerts=()=>localStorage.setItem(ALERT_KEY,new Date().toISOString()); const alertLabel=i=>i.review_required?t("reviewAlert"):i.content_type==="campaign"?(Number(i.version||1)>1?t("updatedCampaign"):t("newCampaign")):i.content_type==="merchant_offer"?t("newMerchant"):t("newPost");
  const pill=(text,kind="neutral")=>el("span",{class:`pill pill--${kind}`},text);
  const competitorColor=id=>COMPETITOR_COLORS[id]||COLORS[0];
  const prefersReducedMotion=()=>window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  let chartObserver=null;
  function countUp(node){
    const target=Number(node.dataset.countTarget||0);
    if(!Number.isFinite(target)||prefersReducedMotion()){node.textContent=String(target);return;}
    const started=performance.now(),duration=650;
    const step=now=>{const progress=Math.min(1,(now-started)/duration),eased=1-Math.pow(1-progress,3);node.textContent=String(Math.round(target*eased));if(progress<1)requestAnimationFrame(step);};
    requestAnimationFrame(step);
  }
  function observeChart(container){
    if(!container)return;
    container.classList.remove("is-chart-visible");
    container.querySelectorAll("[data-count-target]").forEach(n=>n.textContent=prefersReducedMotion()?n.dataset.countTarget:"0");
    if(prefersReducedMotion()){container.classList.add("is-chart-visible");return;}
    if(!("IntersectionObserver" in window)){container.classList.add("is-chart-visible");container.querySelectorAll("[data-count-target]").forEach(countUp);return;}
    chartObserver??=new IntersectionObserver(entries=>entries.forEach(entry=>{if(!entry.isIntersecting)return;const node=entry.target;node.classList.add("is-chart-visible");node.querySelectorAll("[data-count-target]").forEach(countUp);chartObserver.unobserve(node);}),{threshold:.18,rootMargin:"0px 0px -8% 0px"});
    chartObserver.unobserve(container);
    chartObserver.observe(container);
  }
  function chartTarget(tag,row,children){
    const attrs={class:`bar-row${row.onClick||row.href?" bar-row--interactive":""}`,title:row.tooltip||`${row.label}: ${row.value??0}`};
    if(row.href){attrs.href=row.href;return el("a",attrs,...children);}
    if(row.onClick){attrs.type="button";attrs.onclick=row.onClick;return el("button",attrs,...children);}
    return el(tag,attrs,...children);
  }
  function renderBarChart(container,rows,options={}){
    clear(container);
    let vals=options.keepZero?[...rows]:rows.filter(r=>Number(r.value)>0);
    if(options.sort!==false)vals.sort((a,b)=>Number(b.value||0)-Number(a.value||0));
    if(!vals.length){container.appendChild(el("div",{class:"empty-state"},t("noData")));return;}
    const max=Math.max(1,...vals.map(r=>Number(r.value)||0));
    vals.forEach((r,i)=>{
      const value=Number(r.value)||0,pct=value?Math.max(2.5,value/max*100):0,color=r.color||COLORS[i%COLORS.length];
      const label=el("span",{class:"bar-row__label"},r.label);
      const track=el("span",{class:"bar-row__track","aria-hidden":"true"},el("span",{class:"bar-row__fill",style:`width:${pct}%;--bar-color:${color};--chart-delay:${i*70}ms`}));
      const number=el("strong",{class:"bar-row__value","data-count-target":value},String(value));
      container.appendChild(chartTarget("div",r,[label,track,number]));
    });
    observeChart(container);
  }
  function renderStackedBarChart(container,rowDefs,series,options={}){
    clear(container);
    const normalizedRows=rowDefs.map(row=>({...row,values:Object.fromEntries(series.map(s=>[s.id,Number(row.values?.[s.id]||0)]))}));
    const maxTotal=Math.max(1,...normalizedRows.map(row=>series.reduce((sum,s)=>sum+row.values[s.id],0)));
    const legend=el("div",{class:"chart-legend"},series.map(s=>el("span",{},el("i",{style:`--legend-color:${s.color}`}),s.label)));
    container.appendChild(legend);
    normalizedRows.forEach((row,rowIndex)=>{
      const total=series.reduce((sum,s)=>sum+row.values[s.id],0),outerWidth=options.normalize?100:(total?Math.max(3,total/maxTotal*100):0);
      const segments=series.map(s=>{
        const value=row.values[s.id],width=total?value/total*100:0,pct=total?Math.round(value/total*100):0;
        const attrs={class:"stacked-bar__segment",style:`width:${width}%;--segment-color:${s.color}`,title:`${row.label} · ${s.label}: ${value}${options.normalize?` (${pct}%)`:""}`};
        if(options.onSegmentClick&&value){attrs.type="button";attrs.onclick=()=>options.onSegmentClick(row,s,value);return el("button",attrs);}
        return el("span",attrs);
      });
      const rowNode=el("div",{class:"stacked-row"},row.href?el("a",{class:"stacked-row__label",href:row.href},row.label):el("span",{class:"stacked-row__label"},row.label),el("div",{class:"stacked-bar__rail"},el("div",{class:"stacked-bar__track",style:`width:${outerWidth}%;--chart-delay:${rowIndex*75}ms`},segments)),el("strong",{class:"stacked-row__total","data-count-target":total},String(total)));
      container.appendChild(rowNode);
    });
    observeChart(container);
  }
  function renderGroupedBarChart(container,rowDefs,series,options={}){
    clear(container);
    const max=Math.max(1,...rowDefs.flatMap(row=>series.map(s=>Number(row.values?.[s.id]||0))));
    container.appendChild(el("div",{class:"chart-legend"},series.map(s=>el("span",{},el("i",{style:`--legend-color:${s.color}`}),s.label))));
    rowDefs.forEach((row,rowIndex)=>{
      const bars=series.map((s,seriesIndex)=>{const value=Number(row.values?.[s.id]||0),pct=value?Math.max(2.5,value/max*100):0,color=row.colors?.[s.id]||s.color;return el("div",{class:"grouped-bar",title:row.tooltips?.[s.id]||`${row.label} · ${s.label}: ${value}`},el("span",{class:"grouped-bar__track"},el("span",{class:"grouped-bar__fill",style:`width:${pct}%;--bar-color:${color};--chart-delay:${rowIndex*70+seriesIndex*45}ms`})),el("strong",{"data-count-target":value},String(value)));});
      const attrs={class:`grouped-row${row.onClick?" grouped-row--interactive":""}`};
      let node;
      if(row.onClick){attrs.type="button";attrs.onclick=row.onClick;node=el("button",attrs,el("span",{class:"grouped-row__label"},row.label),el("div",{class:"grouped-row__bars"},bars));}
      else node=el("div",attrs,el("span",{class:"grouped-row__label"},row.label),el("div",{class:"grouped-row__bars"},bars));
      container.appendChild(node);
    });
    observeChart(container);
  }
  function renderDonutChart(container,rows,options={}){
    clear(container);
    const values=rows.map(row=>({...row,value:Number(row.value)||0})).filter(row=>row.value>0),total=values.reduce((sum,row)=>sum+row.value,0);
    if(!total){container.appendChild(el("div",{class:"empty-state"},t("noData")));return;}
    const NS="http://www.w3.org/2000/svg",cx=150,cy=150,R=128,r=84,gap=.022;let cursor=Math.PI;
    const svg=document.createElementNS(NS,"svg");svg.setAttribute("viewBox","0 0 300 168");svg.setAttribute("class","half-donut__svg");svg.setAttribute("role","img");
    values.forEach((row,index)=>{
      const span=Math.PI*row.value/total,a1=cursor+gap/2,a2=cursor+span-gap/2;cursor+=span;
      const mid=(R+r)/2,p=(ang,rad)=>[cx+rad*Math.cos(ang),cy+rad*Math.sin(ang)].map(n=>n.toFixed(2)).join(" ");
      const path=document.createElementNS(NS,"path");
      path.setAttribute("d",`M${p(a1,mid)} A${mid} ${mid} 0 0 1 ${p(a2,mid)}`);path.setAttribute("fill","none");path.setAttribute("stroke",row.color||COLORS[index%COLORS.length]);path.setAttribute("stroke-width",String(R-r));path.setAttribute("pathLength","1");
      path.setAttribute("class","half-donut__arc");path.setAttribute("style",`--chart-delay:${index*110}ms`);
      const title=document.createElementNS(NS,"title");title.textContent=row.tooltip||`${row.label}: ${row.value}`;path.appendChild(title);svg.appendChild(path);
    });
    const center=el("div",{class:"half-donut__center"},el("strong",{"data-count-target":total},String(total)),el("span",{},options.centerLabel||t("chartTotal")));
    const donut=el("div",{class:"half-donut"},svg,center);
    const legend=el("div",{class:"donut-legend"},values.map((row,index)=>{const pct=Math.round(row.value/total*100),attrs={class:`donut-legend__row${row.onClick?" donut-legend__row--interactive":""}`,title:row.tooltip||`${row.label}: ${row.value} (${pct}%)`};if(row.onClick){attrs.type="button";attrs.onclick=row.onClick;}return el(row.onClick?"button":"div",attrs,el("i",{style:`--legend-color:${row.color||COLORS[index%COLORS.length]}`}),el("span",{},row.label),el("strong",{},`${row.value} · ${pct}%`));}));
    container.appendChild(el("div",{class:"donut-layout"},donut,legend));observeChart(container);
  }
  function renderColumnChart(container,rows,options={}){
    clear(container);
    const values=options.keepZero?[...rows]:rows.filter(row=>Number(row.value)>0);
    if(!values.length){container.appendChild(el("div",{class:"empty-state"},t("noData")));return;}
    const max=Math.max(1,...values.map(row=>Number(row.value)||0));
    container.appendChild(el("div",{class:"column-chart"},values.map((row,index)=>{const value=Number(row.value)||0,height=value?Math.max(5,value/max*100):0,attrs={class:`column-chart__item${row.onClick?" column-chart__item--interactive":""}`,title:row.tooltip||`${row.label}: ${value}`};if(row.onClick){attrs.type="button";attrs.onclick=row.onClick;}return el(row.onClick?"button":"div",attrs,el("strong",{"data-count-target":value},String(value)),el("span",{class:"column-chart__rail"},el("span",{class:"column-chart__fill",style:`height:${height}%;--bar-color:${row.color||COLORS[index%COLORS.length]};--chart-delay:${index*70}ms`})),el("small",{},row.label));})));observeChart(container);
  }
  function renderMatrix(container,rowDefs,colDefs,valueFn,options={}){
    clear(container);
    const values=rowDefs.flatMap(r=>colDefs.map(c=>Number(valueFn(r,c))||0)),max=Math.max(1,...values);
    const table=el("div",{class:"matrix heatmap-table bubble-matrix",style:`--matrix-columns:${colDefs.length}`});
    table.appendChild(el("div",{class:"matrix__row matrix__row--head"},el("strong",{},""),...colDefs.map(c=>el("strong",{},c.label))));
    rowDefs.forEach((r,rowIndex)=>{
      const cells=colDefs.map((c,colIndex)=>{
        const value=Number(valueFn(r,c))||0,size=value?Math.round(22+Math.sqrt(value/max)*26):0,color=c.color||COLORS[colIndex%COLORS.length];
        const attrs={class:`matrix__cell bubble-cell${options.onCellClick&&value?" bubble-cell--interactive":""}`,style:`--chart-delay:${(rowIndex*colDefs.length+colIndex)*28}ms`,title:`${r.label} · ${c.label}: ${value}`,"aria-label":`${r.label}, ${c.label}: ${value}`};
        const inner=value?el("span",{class:"bubble",style:`width:${size}px;height:${size}px;--bubble-color:${color}`},el("span",{"data-count-target":value},String(value))):el("span",{class:"bubble-empty","aria-hidden":"true"});
        if(options.onCellClick&&value){attrs.type="button";attrs.onclick=()=>options.onCellClick(r,c,value);return el("button",attrs,inner);}
        return el("span",attrs,inner);
      });
      table.appendChild(el("div",{class:"matrix__row"},r.href?el("a",{href:r.href},r.label):el("strong",{},r.label),cells));
    });
    container.appendChild(table);
    observeChart(container);
  }
  function renderRibbonChart(container,rowDefs,series,options={}){
    clear(container);
    const rows=rowDefs.map(row=>({...row,segments:series.map(s=>({...s,value:Number(row.values?.[s.id]||0)})).filter(s=>s.value>0)})).map(row=>({...row,total:row.segments.reduce((a,s)=>a+s.value,0)}));
    const max=Math.max(1,...rows.map(r=>r.total));
    container.appendChild(el("div",{class:"chart-legend"},series.map(s=>el("span",{},el("i",{style:`--legend-color:${s.color}`}),s.label))));
    rows.forEach((row,rowIndex)=>{
      const outer=row.total?Math.max(6,row.total/max*100):0;
      const segs=row.segments.map(s=>{const attrs={class:"ribbon__seg",style:`flex:${s.value} 1 0;--segment-color:${s.color}`,title:`${row.label} · ${s.label}: ${s.value}`};
        if(options.onSegmentClick){attrs.type="button";attrs.onclick=e=>{e.stopPropagation();options.onSegmentClick(row,s,s.value);};return el("button",attrs,String(s.value));}
        return el("span",attrs,String(s.value));});
      const logo=options.logo?el("img",{class:"ribbon__logo",src:options.logo(row.id),alt:"",loading:"lazy"}):null;
      const label=el(row.href?"a":"span",{class:"ribbon__label",...(row.href?{href:row.href}:{})},logo,el("span",{class:"ribbon__name"},row.label));
      container.appendChild(el("div",{class:"ribbon-row"},label,el("div",{class:"ribbon__rail"},el("div",{class:"ribbon__track",style:`width:${outer}%;--chart-delay:${rowIndex*80}ms`},segs)),el("strong",{class:"ribbon__total","data-count-target":row.total},String(row.total))));
    });
    observeChart(container);
  }
  function renderMedia(item,compact=false){const m=item.media;if(!m?.url)return null;if(m.type==="video"){if(/\.(mp4|webm|mov)(\?|$)/i.test(m.url))return el("video",{class:compact?"media media--compact":"media",controls:true,preload:"metadata",poster:m.thumbnail_url||""},el("source",{src:m.url}));if(m.thumbnail_url)return el("div",{class:"media-link"},el("img",{src:m.thumbnail_url,alt:"",loading:"lazy"}),el("span",{class:"media-play"},"▶"));return el("div",{class:"media-placeholder"},"▶");}return el("img",{class:compact?"media media--compact":"media",src:m.thumbnail_url||m.url,alt:item.title||"",loading:"lazy",referrerpolicy:"no-referrer"});}
  const contentLabel=i=>i.content_type==="review"?t("review_type"):t(i.content_type); const categoryLabel=(i,data)=>{const r=byId(data.categories)[i.campaign_category||i.primary_category];return r?taxonomyName(r):"—";};
  function socialIdentity(value){if(!value)return"";try{const u=new URL(value,location.href);let h=u.hostname.toLowerCase().replace(/^www\./,"");if(h==="twitter.com")h="x.com";if(h==="m.facebook.com")h="facebook.com";const p=(u.pathname||"/").replace(/\/{2,}/g,"/").replace(/\/$/,"").toLowerCase()||"/";return`${h}${p}`;}catch{return String(value).trim().toLowerCase().replace(/\/$/,"");}}
  function knownSocialCount(item){const ids=new Set();Object.values(item.social_links||{}).forEach(raw=>(Array.isArray(raw)?raw:[raw]).filter(Boolean).forEach(u=>ids.add(socialIdentity(u))));(item.linked_posts||[]).forEach(p=>p?.link&&ids.add(socialIdentity(p.link)));return ids.size;}
  // Image fallback: when an offer has no verified official image, borrow the image of a social post linked to it.
  function linkedPostImage(item){const posts=(item?.linked_posts||[]).filter(p=>p&&(p.media?.thumbnail_url||(p.media?.type!=="video"&&p.media?.url))).sort((a,b)=>new Date(b.published_at||0)-new Date(a.published_at||0));const post=posts[0];return post?{url:post.media.thumbnail_url||post.media.url,platform:post.platform,link:post.link,post}:null;}
  const GENERIC_MEDIA_RE=/logo|\/icons?\/|favicon|sprite|placeholder|og-default|\.svg(\?|$)/i;let genericMedia=new Set();
function markGenericMedia(data){const n={};(data.items||[]).forEach(i=>{if(i.active===false||!["campaign","merchant_offer"].includes(i.content_type))return;const u=i.media?.url;if(u){const k=i.competitor_id+"|"+u;n[k]=(n[k]||0)+1;}});genericMedia=new Set(Object.entries(n).filter(([,v])=>v>=3).map(([k])=>k.split("|").slice(1).join("|")));}
function isGenericMedia(url){return !url||GENERIC_MEDIA_RE.test(url)||genericMedia.has(url);}
function offerThumbnail(item){const m=item?.media;if(m?.url&&m.source_type==="official_website"&&m.type!=="video"&&!isGenericMedia(m.thumbnail_url||m.url))return{url:m.thumbnail_url||m.url,kind:"official"};const linked=linkedPostImage(item);return linked?{url:linked.url,kind:"post",platform:linked.platform,link:linked.link}:null;}
  function renderItemCard(item,data,options={}){const comp=byId(data.competitors)[item.competitor_id],card=el("article",{class:`item-card item-card--${item.content_type||"review"}`});if(options.selectable&&isAdmin())card.appendChild(el("input",{type:"checkbox",class:"review-select","data-item-id":item.id}));const total=Math.max(Number(item.social_posts_total||0),knownSocialCount(item));const thumb=!options.selectable&&["campaign","merchant_offer"].includes(item.content_type)?offerThumbnail(item):null;if(thumb){card.classList.add("item-card--has-thumb");card.appendChild(el("a",{class:"item-card__thumb",href:`item.html?id=${encodeURIComponent(item.id)}`,title:thumb.kind==="post"?`${t("imageFromPost")}`:""},el("img",{src:thumb.url,alt:"",loading:"lazy",referrerpolicy:"no-referrer",onerror:e=>{const a=e.currentTarget.parentElement;a.closest(".item-card")?.classList.remove("item-card--has-thumb");a.remove();}})));}card.appendChild(el("div",{class:"item-card__body"},el("div",{class:"item-card__top"},el("strong",{},competitorName(comp)),el("span",{},item.source_type==="inventory"?t("inventorySource"):t(item.platform||item.source_type||"website"))),el("div",{class:"pill-row"},pill(contentLabel(item),item.content_type==="merchant_offer"?"gold":item.review_required?"warning":"info"),pill(categoryLabel(item,data),"neutral"),item.merged_into?pill(t("mergedCampaign"),"warning"):null,total?pill(`${total} ${t("posts")}`,"success"):null),el("h3",{},item.title||"—"),item.snippet?el("p",{},item.snippet):null,el("div",{class:"item-card__meta"},item.current_status?el("span",{},expiryLabel(item)):null,item.end_date&&!/^Expiring/i.test(item.current_status||"")?el("span",{},`${t("endDate")}: ${formatDate(item.end_date)}`):null),el("div",{class:"item-card__actions"},el("a",{class:"button button--primary",href:`item.html?id=${encodeURIComponent(item.id)}`},t("openAnalysis")),item.link?el("a",{class:"button button--ghost",href:item.link,target:"_blank",rel:"noopener noreferrer"},item.source_type==="social"?t("openPost"):t("openOfficial")):null,(isAdmin()?el("button",{class:"button button--secondary",onclick:()=>openEditor(item,data)},t("edit")):null),(isAdmin()&&item.content_type==="campaign"?el("button",{class:"button button--merchant",onclick:()=>openMergeDialog(item,data)},item.merged_into?t("undoMerge"):t("mergeCampaign")):null),(isAdmin()&&item.content_type==="campaign"&&!item.merged_into?el("button",{class:"button button--danger",onclick:()=>deleteCampaign(item)},t("deleteCampaign")):null))));return card;}
  const SF_ICON={
    instagram:'<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><defs><linearGradient id="sfig" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#feda75"/><stop offset=".35" stop-color="#fa7e1e"/><stop offset=".6" stop-color="#d62976"/><stop offset="1" stop-color="#4f5bd5"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" rx="6" fill="none" stroke="url(#sfig)" stroke-width="2.2"/><circle cx="12" cy="12" r="4.6" fill="none" stroke="url(#sfig)" stroke-width="2.2"/><circle cx="17.6" cy="6.4" r="1.3" fill="#d62976"/></svg>',
    facebook:'<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#1877f2"/><path d="M13.4 21v-7h2.4l.4-2.8h-2.8V9.5c0-.8.3-1.4 1.4-1.4h1.5V5.6c-.3 0-1.2-.1-2.2-.1-2.2 0-3.6 1.3-3.6 3.7v2H8v2.8h2.5v7z" fill="#fff"/></svg>',
    x:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M17.8 3h3.1l-6.8 7.8L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.3-8.3L2 3h6.3l4.4 5.8zm-1.1 16.2h1.7L7.4 4.7H5.6z" fill="currentColor"/></svg>',
    tiktok:'<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M16.6 3c.3 2.2 1.6 3.6 3.8 3.8v3c-1.4.1-2.7-.3-3.8-1.1v5.9c0 3.1-2.2 5.4-5.2 5.4-3 0-5.3-2.3-5.3-5.2s2.4-5.4 5.8-5v3.1c-1.5-.4-2.8.5-2.8 2 0 1.3 1 2.2 2.2 2.2 1.4 0 2.2-1 2.2-2.4V3z" fill="#25f4ee" transform="translate(-.7 .7)"/><path d="M16.6 3c.3 2.2 1.6 3.6 3.8 3.8v3c-1.4.1-2.7-.3-3.8-1.1v5.9c0 3.1-2.2 5.4-5.2 5.4-3 0-5.3-2.3-5.3-5.2s2.4-5.4 5.8-5v3.1c-1.5-.4-2.8.5-2.8 2 0 1.3 1 2.2 2.2 2.2 1.4 0 2.2-1 2.2-2.4V3z" fill="#fe2c55" transform="translate(.7 -.7)"/><path d="M16.6 3c.3 2.2 1.6 3.6 3.8 3.8v3c-1.4.1-2.7-.3-3.8-1.1v5.9c0 3.1-2.2 5.4-5.2 5.4-3 0-5.3-2.3-5.3-5.2s2.4-5.4 5.8-5v3.1c-1.5-.4-2.8.5-2.8 2 0 1.3 1 2.2 2.2 2.2 1.4 0 2.2-1 2.2-2.4V3z" fill="currentColor"/></svg>'};
  const SF_NAME={instagram:"Instagram",facebook:"Facebook",x:"X",tiktok:"TikTok"};
  const SF_ACTIONS={
    instagram:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a8 8 0 0 1-11.5 7.2L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 3 9.5 14.5M22 3l-7 18-5.5-6.5L3 9z"/></svg>',
    x:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a8 8 0 0 1-11.5 7.2L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/></svg><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12M7 8l5-5 5 5M5 21h14"/></svg>'};
  function socialCaption(item,max=180){let s=String(item.snippet||item.title||"").replace(/\s+/g," ").trim();[" — "," ♬"].forEach(sep=>{const i=s.indexOf(sep);if(i>0)s=s.slice(0,i);});return s.length>max?`${s.slice(0,max).trimEnd()}…`:s;}
  function svgBox(tag,cls,markup){const node=el(tag,{class:cls,"aria-hidden":"true"});node.innerHTML=markup;return node;}
  function renderMediaCard(item,data){
    const media=renderMedia(item);if(!media)return null;
    const comp=byId(data.competitors)[item.competitor_id],platform=SF_NAME[item.platform]?item.platform:"instagram",name=competitorName(comp);
    const visual=el("a",{class:"sf-media",href:item.link||"#",target:"_blank",rel:"noopener noreferrer"},media);
    const avatar=el("span",{class:"sf-avatar"},el("img",{src:competitorLogo(item.competitor_id),alt:"",loading:"lazy"}));
    const head=el("div",{class:"sf-head"},avatar,el("div",{class:"sf-who"},el("strong",{},name),el("small",{},item.published_at?formatDate(item.published_at):"")),svgBox("span","sf-brand",SF_ICON[platform]));
    const caption=el("p",{class:"sf-caption",dir:"auto"},socialCaption(item));
    const links=el("div",{class:"sf-links"},el("a",{href:item.link||"#",target:"_blank",rel:"noopener noreferrer"},`${t("viewOriginalPost")} ↗`),el("a",{href:`item.html?id=${encodeURIComponent(item.id)}`},t("openAnalysis")));
    const bar=el("div",{class:"sf-bar"},svgBox("span","sf-bar__icon",SF_ICON[platform]),el("b",{},SF_NAME[platform]));
    const parts=[bar];
    if(platform==="tiktok"){visual.appendChild(el("div",{class:"sf-tcap",dir:"auto"},el("b",{},name),el("span",{},socialCaption(item,90))));parts.push(visual,el("small",{class:"sf-date"},item.published_at?formatDate(item.published_at):""),links);}
    else if(platform==="facebook"){parts.push(head,caption,visual,svgBox("div","sf-fbact",`<span>👍 ${t("sfLike")}</span><span>💬 ${t("sfComment")}</span><span>↗ ${t("sfShare")}</span>`),links);}
    else if(platform==="x"){parts.push(head,caption,visual,svgBox("div","sf-xact",SF_ACTIONS.x),links);}
    else{parts.push(head,visual,svgBox("div","sf-igact",SF_ACTIONS.instagram),caption,links);}
    return el("article",{class:`media-card social-frame social-frame--${platform}`},parts);
  }
  const field=(label,input)=>el("label",{class:"editor-field"},el("span",{},label),input); const campaignsFor=(item,data)=>(data.items||[]).filter(i=>i.competitor_id===item.competitor_id&&["campaign","merchant_offer"].includes(i.content_type)&&i.id!==item.id);
  function openEditor(item,data){if(!isAdmin())return;document.getElementById("cm-editor")?.remove();const showPublished=item.source_type==="social";const content=el("select",{},["campaign","merchant_offer","social_post","awareness","review"].map(v=>el("option",{value:v,selected:item.content_type===v},t(v==="review"?"review_type":v)))),category=el("select",{},data.categories.map(r=>el("option",{value:r.id,selected:(item.campaign_category||item.primary_category)===r.id},taxonomyName(r)))),title=el("input",{value:item.title||""}),summary=el("textarea",{rows:4},item.snippet||item.summary||""),status=el("input",{value:item.current_status||"",readonly:true,title:"Calculated automatically from campaign dates"}),active=el("input",{type:"checkbox",checked:item.active!==false,disabled:true,title:"Calculated automatically from campaign dates"}),pub=el("input",{type:"date",value:dateInput(item.published_at)}),start=el("input",{type:"date",value:dateInput(item.start_date)}),end=el("input",{type:"date",value:dateInput(item.end_date)}),official=el("input",{value:item.official_campaign_page_url||"",type:"url"}),primary=el("input",{value:item.primary_official_source_url||"",type:"url"}),mechanic=el("textarea",{rows:2},item.mechanic||""),eligibility=el("textarea",{rows:2},item.eligibility||""),terms=el("textarea",{rows:3},item.terms_note||"");const social=Object.fromEntries(["instagram","x","facebook","tiktok"].map(p=>[p,el("input",{value:item.social_links?.[p]||"",type:"url"})]));const linkSelect=el("select",{},el("option",{value:""},t("noCampaign")),...campaignsFor(item,data).map(c=>el("option",{value:c.id,selected:item.campaign_id===c.id||item.suggested_campaign_id===c.id},c.title||c.id)));
    const createFromPost=item.source_type==="social"?el("button",{class:"button button--ghost",onclick:event=>{const button=event.currentTarget;button.disabled=true;queueAdminDecision({action:"group_campaign",item_ids:[item.id],record_type:"campaign",campaign_category:item.campaign_category||"other",title:(item.title||"New campaign").slice(0,280),summary:String(item.snippet||"").slice(0,3000),official_source_url:item.link||""}).then(requestId=>{saveItemOverride(item.id,{pending_request_id:requestId});alert(t("adminSavedServer"));location.reload();}).catch(error=>{button.disabled=false;alert(`${t("reviewSaveFailed")}: ${error.message||error}`);});}},t("createCampaignFromPost")):null;
    const modal=el("div",{id:"cm-editor",class:"modal-backdrop"},el("section",{class:"modal"},el("header",{class:"modal__header"},el("h2",{},t("editItem")),el("button",{class:"icon-button",onclick:()=>modal.remove()},"×")),el("div",{class:"modal__body"},el("p",{class:"editor-note"},t("editsNote")),el("div",{class:"editor-grid"},field(t("contentType"),content),field(t("category"),category),field(t("title"),title),field(t("currentStatus"),status),field(t("summary"),summary),field(t("active"),active),showPublished?field(t("published"),pub):null,field(t("startDate"),start),field(t("endDate"),end),field(t("officialCampaignUrl"),official),field(t("primarySourceUrl"),primary),field(t("mechanic"),mechanic),field(t("eligibility"),eligibility),field(t("terms"),terms),item.source_type==="social"?field(t("linkToCampaign"),linkSelect):null,field(t("instagramUrl"),social.instagram),field(t("xUrl"),social.x),field(t("facebookUrl"),social.facebook),field(t("tiktokUrl"),social.tiktok))),el("footer",{class:"modal__footer"},createFromPost,el("button",{class:"button button--ghost",onclick:()=>{resetItemOverride(item.id);location.reload();}},t("resetEdit")),el("button",{class:"button button--secondary",onclick:exportOverrides},t("exportEdits")),item.content_type==="campaign"?el("button",{class:"button button--danger",onclick:()=>deleteCampaign(item)},t("deleteCampaign")):null,el("button",{class:"button button--primary",onclick:()=>{const cat=category.value,ctype=cat==="merchant"?"merchant_offer":content.value,links=Object.fromEntries(Object.entries(social).map(([k,input])=>[k,input.value.trim()]).filter(([,v])=>v));const nextStart=toIsoDate(start.value),nextEnd=toIsoDate(end.value),life=lifecycleFor({start_date:nextStart,end_date:nextEnd}),nextTerms=(nextEnd&&staleNoEndNote(terms.value))?"":terms.value.trim();saveItemOverride(item.id,{title:title.value.trim(),snippet:summary.value.trim(),summary:summary.value.trim(),content_type:ctype,campaign_category:cat,current_status:life.status,active:life.active,...(showPublished?{published_at:toIsoDate(pub.value)}:{}),start_date:nextStart,end_date:nextEnd,official_campaign_page_url:official.value.trim(),primary_official_source_url:primary.value.trim(),link:official.value.trim()||primary.value.trim()||item.link,mechanic:mechanic.value.trim(),eligibility:eligibility.value.trim(),terms_note:nextTerms,social_links:links,linked_campaign_id:linkSelect.value||null,campaign_id:linkSelect.value||item.campaign_id||null,review_required:ctype==="review"||(item.source_type==="social"&&!linkSelect.value&&item.review_required),review_reasons:ctype==="review"?["manual_review_required"]:[]});const serverPayload={action:"edit_item",item_ids:[item.id],title:title.value.trim(),summary:summary.value.trim(),record_type:ctype,campaign_category:cat||"",start_date:start.value||"",end_date:end.value||"",...(showPublished?{published_at:pub.value||""}:{}),official_source_url:official.value.trim(),primary_source_url:primary.value.trim(),mechanic:mechanic.value.trim(),eligibility:eligibility.value.trim(),terms_note:nextTerms,social_links:links,link_campaign_id:linkSelect.value||""};const saveNote=modal.querySelector(".modal")?.appendChild(el("p",{class:"muted"},t("mergeQueued")));queueAdminDecision(serverPayload).then(requestId=>{saveItemOverride(item.id,{pending_request_id:requestId});if(saveNote)saveNote.textContent=t("adminSavedServer");setTimeout(()=>location.reload(),900);}).catch(error=>{if(saveNote)saveNote.textContent=`${t("reviewSaveFailed")}: ${error.message||error}`;});}},t("saveServer")))));document.body.appendChild(modal);modal.addEventListener("click",e=>{if(e.target===modal)modal.remove();});}
  function openAddCampaign(data,presetComp=""){if(!isAdmin())return;document.getElementById("cm-add")?.remove();const competitor=el("select",{},data.competitors.map(c=>el("option",{value:c.id,selected:c.id===presetComp},competitorName(c)))),category=el("select",{},data.categories.filter(c=>c.id!=="merchant").map(c=>el("option",{value:c.id},taxonomyName(c)))),url=el("input",{type:"url",placeholder:"https://..."}),title=el("input",{});const modal=el("div",{id:"cm-add",class:"modal-backdrop"},el("section",{class:"modal modal--compact"},el("header",{class:"modal__header"},el("h2",{},t("addCampaign")),el("button",{class:"icon-button",onclick:()=>modal.remove()},"×")),el("div",{class:"modal__body"},el("p",{class:"editor-note"},t("analyzeAfterUpload")),el("div",{class:"editor-grid"},field(t("competitors"),competitor),field(t("category"),category),field(t("officialCampaignUrl"),url),field(t("title"),title))),el("footer",{class:"modal__footer"},el("button",{class:"button button--primary",onclick:event=>{if(!url.value.trim())return;const button=event.currentTarget;button.disabled=true;button.textContent=t("mergeQueued");queueAdminDecision({action:"add_item",item_ids:["new:item"],competitor_id:competitor.value,campaign_category:category.value,title:title.value.trim(),official_source_url:url.value.trim()}).then(()=>{alert(t("adminSavedServer"));modal.remove();}).catch(error=>{button.disabled=false;button.textContent=t("saveServer");alert(`${t("reviewSaveFailed")}: ${error.message||error}`);});}},t("saveServer")))));document.body.appendChild(modal);}
  function refreshHistoryRow(row,data){const comp=row.competitor==="all"?t("all"):competitorName(byId(data.competitors)[row.competitor]);return el("article",{class:"refresh-history-row"},el("div",{},el("strong",{},comp),el("span",{},formatDate(row.completed_at,true))),el("div",{class:"refresh-history-metrics"},el("span",{},`${t("newOffersCount")}: ${Number(row.new_offers||0)}`),el("span",{},`${t("updatedOffersCount")}: ${Number(row.updated_offers||0)}`),el("span",{},`${t("newPostsCount")}: ${Number(row.new_posts||0)}`),el("span",{},`${t("failedSourcesCount")}: ${Number(row.failed_sources||0)}`)));}
  function sourceAgeHours(v){if(!v)return null;const ms=Date.now()-new Date(v).getTime();return Number.isNaN(ms)?null:ms/3600000;}
  function sourceState(status){if(status.paused_reason)return"paused";if(!status.success)return"failed";const age=sourceAgeHours(status.checked_at);if(age===null||age>24)return"stale";return status.item_count||status.source_type==="campaign_detail"?"ok":"empty";}
  function sourceRow(status,data){const comp=byId(data.competitors)[status.competitor_id],kind=sourceState(status),labels={ok:t("healthy"),empty:t("noItems"),failed:status.source_type==="campaign_detail"?t("verifFailed"):t("failed"),paused:t("paused"),stale:t("stale")},isDetail=status.source_type==="campaign_detail",retry=isAdmin()&&status.competitor_id&&!isDetail&&!status.paused_reason&&(!status.success||!status.item_count)?el("button",{type:"button",class:"button button--secondary","data-refresh-control":"true",onclick:e=>triggerRefresh(status.competitor_id,e.currentTarget)},t("retryFailed")):null,lastCheck=status.checked_at?`${formatDate(status.checked_at,true)} · ${timeAgo(status.checked_at)}`:"—",lastGood=status.last_success_at?`${formatDate(status.last_success_at,true)} · ${timeAgo(status.last_success_at)}`:t("never"),note=status.paused_reason?el("p",{class:"source-note"},status.paused_reason==="robots_disallow"?t("pausedRobots"):t("pausedBlocked")):status.zero_items?el("p",{class:"source-note"},`${t("zeroItemsFailure")}${status.diagnostic_page_title?` (${status.diagnostic_page_title})`:""}`):isDetail&&!status.success?el("p",{class:"source-note"},t("verificationUnavailableNote")):null;return el("article",{class:`source-card source-card--${kind==="ok"||kind==="empty"?(kind==="ok"?"ok":"failed"):kind}`},el("div",{},el("strong",{},`${competitorName(comp)} · ${isDetail?t("sourceVerification"):status.source_type==="sitemap"?"Sitemap":t(status.platform||"website")}${status.source_type==="website"&&String(status.source_key||"").split(":").pop()!=="offers"?` · ${String(status.source_key).split(":").pop()}`:""}`),el("span",{class:"source-state"},labels[kind])),el("dl",{},el("div",{},el("dt",{},t("lastCheck")),el("dd",{},lastCheck)),el("div",{},el("dt",{},t("lastSuccess")),el("dd",{},lastGood)),el("div",{},el("dt",{},t("extracted")),el("dd",{},String(status.item_count||0)))),note,status.error&&!status.paused_reason&&!status.zero_items?el("code",{},status.error):(!note&&status.success&&!status.item_count&&!isDetail?el("p",{class:"source-note"},t("zeroItemsMeaning")):null),el("div",{class:"source-actions"},el("a",{href:status.url,target:"_blank",rel:"noopener noreferrer"},t("openSource")),retry));}
  function showError(container,error){clear(container);container.appendChild(el("div",{class:"error-state"},el("strong",{},t("loadError")),el("code",{},String(error)),el("button",{class:"button button--primary",onclick:()=>location.reload()},t("retry"))));}
  function csvEscape(v){const s=v==null?"":String(v);return/[",\n]/.test(s)?`"${s.replaceAll('"','""')}"`:s;}
  function exportDelta(data){if(!isAdmin())return;const since=new Date(localStorage.getItem(DELTA_KEY)||data.inventory_source?.review_date||"1970-01-01"),comps=byId(data.competitors),cats=byId(data.categories),rows=(data.items||[]).filter(i=>!i.baseline_import&&new Date(i.last_changed||i.first_seen||0)>since),head=["Competitor","Record Type","Category","Title","Status","Start Date","End Date","Changed At","Official URL"],body=rows.map(i=>[competitorName(comps[i.competitor_id]),i.content_type,taxonomyName(cats[i.campaign_category]),i.title,i.current_status,i.start_date,i.end_date,i.last_changed||i.first_seen,i.official_campaign_page_url||i.link]);downloadBlob(`competitor_delta_${new Date().toISOString().slice(0,10)}.csv`,[head,...body].map(r=>r.map(csvEscape).join(",")).join("\n"),"text/csv;charset=utf-8");localStorage.setItem(DELTA_KEY,new Date().toISOString());}
  setupReportDownloads();
  // Shows the exact end date for "Expiring ..." campaigns instead of the 7-day / 8-30-day bucket name.
  function expiryLabel(item){const status=String(item?.current_status||"");const end=dateOnly(item?.end_date);if(/^Expiring/i.test(status)&&end)return `${language()==="ar"?"ينتهي":"Ends"} ${formatDate(`${end}T12:00:00`)}`;return status;}
  window.CM={isGenericMedia,linkedPostImage,offerThumbnail,expiryLabel,lifecycleFor,normalizeLifecycle,t,language,setLanguage,initLanguage,loadAuth,auth,isAdmin,loadData,triggerRefresh,resumeRefresh,submitAdminDecision,el,clear,byId,competitorName,competitorLogo,taxonomyName,formatDate,timeAgo,withinDays,countBy,getOverrides,exportOverrides,importOverrides,saveItemOverride,addNewItem,deleteCampaign,activeCampaigns,activeMerchants,socialPosts,alerts,acknowledgeAlerts,alertLabel,pill,competitorColor,renderBarChart,renderStackedBarChart,renderGroupedBarChart,renderDonutChart,renderColumnChart,renderRibbonChart,renderMatrix,renderMedia,renderItemCard,renderMediaCard,openEditor,openAddCampaign,openMergeDialog,sourceRow,sourceState,sourceAgeHours,refreshHistoryRow,showError,categoryLabel,contentLabel,exportDelta};
})();
