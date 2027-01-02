/* abu-ray-assistant-content.js — نصوص مساعد «اسأل أبوراي» المعتمدة (برومبت فواز، 30 ديسمبر 2026).
   قاعدة صارمة: لا أرقام ولا حسابات ولا روابط قروبات هنا. ما بين {} يُملأ وقت العرض من data/initiatives.json
   بمعرّف المبادرة الثابت (initiative). يفحص ذلك: node scripts/check-assistant.mjs
   الحقول:
     topics[].initiative  معرّف المبادرة في البيانات (null لموضوع لا يقرأ البيانات)
     topics[].anchor      رابط قسمها في صفحة التبرعات كما هو منشور؛ يتحقق الفحص أنه يطابق موضعها في البيانات
     questions[].accounts يعرض حسابات المبادرة كلها (bankAccounts) بزر نسخ لكل حساب
     questions[].abutamaAccount يعرض حساب أبوتامة (من ABUTAMA_ACCOUNT في abu-ray-assistant.js) بزر نسخ
     questions[].actions  الأزرار: page | wa | group:<مفتاح نص الزر> | donations | share | villages | form | abutama | abutamaShare | abutamaMedia | abutamaGroup | fb
     questions[].goto     ينقل إلى موضوع آخر بدل الإجابة
   في النصوص: نص عادي = ثابت، {fig: "..."} = فيه أرقام من البيانات، {note: "..."} = تنبيه بارز. */
window.ABURAY_ASSISTANT_CONTENT = {
 "topics": [
  {
   "key": "solar",
   "initiative": "abu-ray-solar",
   "anchor": "init-1",
   "closing": true,
   "questions": [
    { "id": "raised", "actions": ["page"] },
    { "id": "donate", "accounts": true, "actions": ["wa", "group:groupSolar", "page"] },
    { "id": "goal", "actions": ["page"] },
    { "id": "sadaqa", "actions": ["wa", "page"] },
    { "id": "receipt", "actions": ["wa"] },
    { "id": "share", "actions": ["share", "page"] },
    { "id": "other", "goto": "contact" }
   ]
  },
  {
   "key": "medical",
   "initiative": "medical-two-cases",
   "anchor": "init-2",
   "closing": false,
   "questions": [
    { "id": "cases", "actions": ["page"] },
    { "id": "raised", "actions": ["page"] },
    { "id": "donate", "accounts": true, "actions": ["group:groupMedical", "page"] },
    { "id": "group", "actions": ["group:joinGroup"] }
   ]
  },
  {
   "key": "abutama",
   "initiative": null,
   "anchor": null,
   "closing": false,
   "questions": [
    { "id": "about", "actions": ["abutama", "abutamaShare", "abutamaMedia", "abutamaGroup"] },
    { "id": "donate", "abutamaAccount": true, "actions": ["abutama"] },
    { "id": "share", "actions": ["abutamaShare", "abutama"] },
    { "id": "group", "actions": ["abutamaMedia", "abutamaGroup"] }
   ]
  },
  {
   "key": "villages",
   "initiative": null,
   "anchor": null,
   "closing": false,
   "questions": [
    { "id": "find", "actions": ["villages"] },
    { "id": "form", "actions": ["form"] }
   ]
  },
  {
   "key": "contact",
   "initiative": null,
   "anchor": null,
   "closing": false,
   "questions": [
    { "id": "verify", "actions": ["donations"] },
    { "id": "reach", "actions": ["wa", "fb"] }
   ]
  }
 ],
 "ar": {
  "ui": {
   "launch": "اسأل أبوراي",
   "heading": "كيف نستطيع مساعدتك؟",
   "back": "رجوع",
   "close": "إغلاق",
   "loading": "جارٍ التحميل…",
   "fallback": "الأرقام غير متاحة الآن، راجع صفحة التبرعات",
   "closing": "خلي أهلنا يودعوا العطش للأبد.",
   "page": "صفحة المبادرة",
   "wa": "راسلنا في واتساب",
   "groupSolar": "قروب الطاقة الشمسية",
   "groupMedical": "قروب المبادرة",
   "joinGroup": "الانضمام إلى القروب",
   "donations": "صفحة التبرعات",
   "share": "مشاركة رابط المبادرة",
   "shared": "تم نسخ الرابط",
   "villages": "قسم القرى",
   "form": "استمارة الحصر",
   "abutama": "صفحة المبادرة",
   "abutamaMedia": "واتساب اللجنة الإعلامية ↗",
   "abutamaGroup": "قروب مبادرة دعم المحتاجين لمنطقة أبوتامة على واتساب",
   "fb": "قروب شباب إدارية أبوراي على فيسبوك",
   "copy": "نسخ الحساب",
   "copied": "تم النسخ",
   "holder": "باسم: ",
   "dockDonate": "تبرّع الآن",
   "dockWa": "واتساب",
   "dockWaAria": "واتساب الموقع العام",
   "newTab": "(يفتح في نافذة جديدة)"
  },
  "topics": {
   "solar": {
    "label": "مبادرة الطاقة الشمسية",
    "q": {
     "raised": { "label": "كم جُمع حتى الآن؟", "paras": [ { "fig": "جُمع حتى الآن {raised} من هدف {goal} ({pct})، من {count} مساهمًا ومساهمة." } ] },
     "donate": { "label": "كيف أتبرع؟", "paras": [ { "fig": "التبرع عبر {bank} إلى الحساب {account} باسم {holder}. تحقق من اسم صاحب الحساب قبل التحويل، ثم أرسل الإيصال عبر واتساب المبادرة." } ] },
     "goal": { "label": "ما هدف المبادرة؟", "paras": [
      "هدف مبادرة أبو رأي هو توفير منظومة طاقة شمسية لمحطة المياه، حتى يستمر ضخ الماء لأهلنا بصورة أكثر استقرارًا واستدامة.",
      { "fig": "الهدف المعلن للحملة {goal}، ويمكنك متابعة آخر الأرقام والتفاصيل في الصفحة الرسمية." } ] },
     "sadaqa": { "label": "هل يمكن أن تكون صدقة جارية؟", "paras": [ "نعم، يمكنك المساهمة صدقةً جارية عن نفسك أو عن من تحب، أحياءً كانوا أو أمواتًا، في منظومة الطاقة الشمسية لمحطة مياه أبو رأي. بعد التحويل أرسل صورة الإيصال واسم من تريد أن تكون الصدقة عنه كما تحب أن يُكتب، وذلك عبر واتساب." ] },
     "receipt": { "label": "أرسلت إيصالًا، ماذا أفعل؟", "paras": [ "جزاك الله خيرًا. أرسل صورة الإيصال إلينا في واتساب مع الاسم كما تحب أن يُسجّل وتاريخ التحويل، وسنراجعه ونؤكد لك تسجيل المساهمة بعد التحقق منه بإذن الله. لا ترسل أي كلمة مرور أو رمز تحقق أو بيانات بنكية سرية." ] },
     "share": { "label": "كيف أشارك المبادرة؟", "paras": [ "جزاك الله خيرًا. مشاركتك للمبادرة مع أهلك وأصدقائك ومجموعاتك قد توصلها إلى من يستطيع المساهمة، والدال على الخير كفاعله بإذن الله." ] },
     "other": { "label": "سؤال آخر", "paras": [] }
    }
   },
   "medical": {
    "label": "المبادرة العلاجية لحالتين",
    "q": {
     "cases": { "label": "ما الحالتان؟", "paras": [ "الوالدة زهرة علوان تحتاج عملية مياه بيضاء في العين، والطفلة عفراء محمد حامد محمد أحمد لازم تعاني تيبّسًا في يدها وتحتاج مقابلة طبيب مختص. طُرحت لهما مبادرة واحدة يُقسَّم مبلغها بين الحالتين." ] },
     "raised": { "label": "كم جُمع حتى الآن؟", "paras": [ { "fig": "جُمع حتى الآن {raised} من {count} مساهمًا ومساهمة، ويُقسَّم المبلغ بين الحالتين." } ] },
     "donate": { "label": "كيف أتبرع؟", "paras": [ { "fig": "التبرع عبر {bank} إلى الحساب {account} باسم {holder}. تحقق من اسم صاحبة الحساب قبل التحويل." } ] },
     "group": { "label": "كيف أنضم إلى القروب؟", "paras": [ "قروب المبادرة هو «مبادرة الطفلة عفراء و الحاجة زهرة علوان» على واتساب." ] }
    }
   },
   "abutama": {
    "label": "مبادرة أبوتامة",
    "q": {
     "about": { "label": "ما مبادرة أبوتامة؟", "paras": [
      { "note": "مبادرة أبوتامة جارية، ومساهمات الأعضاء الشهرية منشورة في صفحتها." },
      "مبادرة دعم المحتاجين – قرية أبوتامة: المبادرة جارية، وهي لدعم المحتاجين بقرية أبوتامة ذراعاً للتكافل وإغاثة من يحتاج العون في المنطقة. فالمجتمعات الأصيلة كالجسد الواحد، يشد بعضها أزر بعض." ] },
     "donate": { "label": "كيف أتبرع لمبادرة أبوتامة؟", "paras": [ "التبرع عبر بنكك إلى حساب إبراهيم آدم الشارف، ورقم الحساب أدناه مع زر النسخ. تحقق من اسم صاحب الحساب قبل التحويل." ] },
     "share": { "label": "كيف أشارك المبادرة؟", "paras": [ "جزاك الله خيرًا. مشاركتك للمبادرة مع أهلك وأصدقائك ومجموعاتك قد توصلها إلى من يستطيع المساهمة، والدال على الخير كفاعله بإذن الله." ] },
     "group": { "label": "كيف أنضم إلى قروب المبادرة؟", "paras": [ "قروب مبادرة دعم المحتاجين لمنطقة أبوتامة هو «المكتب التنفيذي لي دعم المحتاجين بي قرية ابوتامه» على واتساب." ] }
    }
   },
   "villages": {
    "label": "القرى والاستمارة",
    "q": {
     "find": { "label": "كيف أجد قريتي؟", "paras": [ "في الموقع صفحات لقرى إدارية أبوراي." ] },
     "form": { "label": "ما استمارة الحصر؟", "paras": [ "استمارة حصر وتوثيق بيانات قرى إدارية أبوراي، تُملأ من الموقع." ] }
    }
   },
   "contact": {
    "label": "التواصل والتحقق",
    "q": {
     "verify": { "label": "كيف أتحقق قبل التبرع؟", "paras": [ "تبرّع فقط إلى الحساب المعلن في صفحة المبادرة نفسها، وتحقق أن اسم صاحب الحساب يطابق الاسم المعلن قبل التحويل. لا تثق بأي حساب يصلك من مصدر آخر." ] },
     "reach": { "label": "كيف أتواصل معكم؟", "paras": [ "تواصل معنا عبر واتساب الموقع العام، ويمكنك أيضًا الانضمام إلى قروب شباب إدارية أبوراي على فيسبوك." ] }
    }
   }
  }
 },
 "en": {
  "ui": {
   "launch": "Ask Abu Ray",
   "heading": "How can we help?",
   "back": "Back",
   "close": "Close",
   "loading": "Loading…",
   "fallback": "Figures are unavailable right now; please check the donations page.",
   "closing": "Let our people say goodbye to thirst forever.",
   "page": "Initiative page",
   "wa": "Message us on WhatsApp",
   "groupSolar": "Solar initiative group",
   "groupMedical": "Initiative group",
   "joinGroup": "Join the group",
   "donations": "Donations page",
   "share": "Share the initiative link",
   "shared": "Link copied",
   "villages": "Villages section",
   "form": "Census form",
   "abutama": "Initiative page",
   "abutamaMedia": "Media committee WhatsApp ↗",
   "abutamaGroup": "Abu Tama area Support for People in Need initiative WhatsApp group",
   "fb": "Abu Ray Administrative Unit Youth group on Facebook",
   "copy": "Copy account",
   "copied": "Copied",
   "holder": "Account name: ",
   "dockDonate": "Donate now",
   "dockWa": "WhatsApp",
   "dockWaAria": "Site WhatsApp (general contact)",
   "newTab": "(opens in a new tab)"
  },
  "topics": {
   "solar": {
    "label": "Solar initiative",
    "q": {
     "raised": { "label": "How much has been raised so far?", "paras": [ { "fig": "So far {raised} has been raised of the {goal} goal ({pct}), from {count} contributors." } ] },
     "donate": { "label": "How can I donate?", "paras": [ { "fig": "Donate via {bank} to account {account} in the name of {holder}. Verify the account holder's name before transferring, then send the receipt via the initiative's WhatsApp." } ] },
     "goal": { "label": "What is the initiative's goal?", "paras": [
      "The Abu Ray initiative aims to provide a solar power system for the water station, so water can keep being pumped to our people more reliably and sustainably.",
      { "fig": "The announced campaign target is {goal}, and you can follow the latest figures and details on the official page." } ] },
     "sadaqa": { "label": "Can it be sadaqah jariyah?", "paras": [ "Yes. You can contribute as sadaqah jariyah (ongoing charity) for yourself or for someone you love, living or deceased, towards the solar power system for the Abu Ray water station. After transferring, send us a photo of the receipt and the name of the person the sadaqah is for, exactly as you would like it written, via WhatsApp." ] },
     "receipt": { "label": "I sent a receipt. What should I do?", "paras": [ "Thank you. Send us a photo of the receipt on WhatsApp, with your name exactly as you would like it recorded and the transfer date. We will review it and confirm your contribution once verified, God willing. Never send any password, verification code or confidential banking details." ] },
     "share": { "label": "How can I share the initiative?", "paras": [ "Thank you. Sharing the initiative with your family, friends and groups may help it reach someone who can contribute. Whoever guides others towards doing good will receive a similar reward, God willing." ] },
     "other": { "label": "Another question", "paras": [] }
    }
   },
   "medical": {
    "label": "Medical initiative",
    "q": {
     "cases": { "label": "Who are the two cases?", "paras": [ "Mother Zahra Alwan needs cataract surgery on her eye, and the child Afraa Mohamed Hamid Mohamed Ahmed Lazim suffers from stiffness in her hand and needs to see a specialist doctor. One initiative was launched for both of them, and its funds are divided between the two cases." ] },
     "raised": { "label": "How much has been raised so far?", "paras": [ { "fig": "So far {raised} has been raised from {count} contributors, and the amount is divided between the two cases." } ] },
     "donate": { "label": "How can I donate?", "paras": [ { "fig": "Donate via {bank} to account {account} in the name of {holder}. Verify the account holder's name before transferring." } ] },
     "group": { "label": "How do I join the group?", "paras": [ "The initiative's group is the \"Child Afraa and Hajja Zahra Alwan Initiative\" WhatsApp group." ] }
    }
   },
   "abutama": {
    "label": "Abu Tama initiative",
    "q": {
     "about": { "label": "What is the Abu Tama initiative?", "paras": [
      { "note": "The Abu Tama initiative is ongoing, and members' monthly contributions are listed on its page." },
      "Support for People in Need – Abu Tama village: it supports people in need in Abu Tama village, as an arm of solidarity and relief for anyone in the area who needs help. Genuine communities are like one body, each part supporting the other." ] },
     "donate": { "label": "How can I donate to the Abu Tama initiative?", "paras": [ "Donate via Mbok to the account of Ibrahim Adam Al-Sharif. The account number is below with a copy button. Verify the account holder's name before transferring." ] },
     "share": { "label": "How can I share the initiative?", "paras": [ "Thank you. Sharing the initiative with your family, friends and groups may help it reach someone who can contribute. Whoever guides others towards doing good will receive a similar reward, God willing." ] },
     "group": { "label": "How do I join the initiative's group?", "paras": [ "The Abu Tama area Support for People in Need initiative's WhatsApp group is the Abu Tama village executive office for supporting people in need." ] }
    }
   },
   "villages": {
    "label": "Villages and census form",
    "q": {
     "find": { "label": "How do I find my village?", "paras": [ "The site has pages for the villages of the Abu Ray administrative unit." ] },
     "form": { "label": "What is the census form?", "paras": [ "A census form to record and document data on the villages of the Abu Ray administrative unit, filled in on the site." ] }
    }
   },
   "contact": {
    "label": "Contact and verification",
    "q": {
     "verify": { "label": "How do I verify before donating?", "paras": [ "Donate only to the account announced on the initiative's own page, and check that the account holder's name matches the announced name before transferring. Do not trust any account that reaches you from another source." ] },
     "reach": { "label": "How do I contact you?", "paras": [ "Contact us on the site's general WhatsApp. You can also join the Abu Ray Administrative Unit Youth group on Facebook." ] }
    }
   }
  }
 }
};
