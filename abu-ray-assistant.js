/* abu-ray-assistant.js — مساعد «اسأل أبوراي» والشريط العائم الموحّد.
   إجابات جاهزة معتمدة فقط؛ لا ذكاء اصطناعي، لا خادم، لا تخزين، لا إرسال بيانات.
   الطلب الوحيد: data/initiatives.json من نفس النطاق، عند فتح سؤال في موضوع مبادرة.
   كل رقم وحساب واسم صاحب حساب ورابط قروب وعدد مساهمين يُقرأ وقت العرض من البيانات
   بمعرّف المبادرة الثابت (id)، لا بترتيبها. النصوص في abu-ray-assistant-content.js.
   يفحص المواكبة: node scripts/check-assistant.mjs */
(function () {
  "use strict";
  var VERSION = "20270102-4";
  var ROOT_ID = "abu-ray-assistant-root";
  var IMG_URL = "images/abu-ray-assistant-robot.webp";
  var DATA_URL = "data/initiatives.json";
  // روابط داخلية ثابتة وروابط التواصل الرسمية الحالية في الموقع (الاستثناء المسموح في القاعدة 1)
  var LINKS = {
    donations: "donations.html",
    initList: "donations.html#init-title",
    villages: "index.html#villages",
    form: "form.html",
    abutama: "abutama.html",
    abutamaMedia: "https://wa.me/218935264060", // واتساب لجنة الإعلام لأبوتامة كما في صفحتها
    abutamaGroup: "https://chat.whatsapp.com/KOTJx06oorZGR2vm1HoqQ4?s=sh&p=a&iam=2", // قروب مبادرة أبوتامة كما في صفحتها
    wa: "https://wa.me/249912469556",              // واتساب الموقع العام كما هو في الموقع
    fb: "https://www.facebook.com/share/g/1E6NHGtmCt/" // قروب فيسبوك المعروض في الصفحة الرئيسية
  };
  // حساب مبادرة أبوتامة كما في صفحتها abutama.html (أبوتامة ليست في data/initiatives.json)
  var ABUTAMA_ACCOUNT = {
    ar: { bank: "بنكك", value: "9053327", holder: "إبراهيم آدم الشارف" },
    en: { bank: "Mbok", value: "9053327", holder: "Ibrahim Adam Al-Sharif" }
  };

  if (document.getElementById(ROOT_ID)) return; // منع الحقن المكرر
  var C = window.ABURAY_ASSISTANT_CONTENT, F = window.ABURAY_FIGURES;
  if (!C || !F || !C.topics) return;
  var lang = window.ABURAY_LANG === "en" ? "en" : "ar";
  var isRTL = lang === "ar";
  var S = C[lang], U = S.ui;
  var topicByKey = {};
  C.topics.forEach(function (t) { topicByKey[t.key] = t; });

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function link(cls, text, href, external) {
    var a = el("a", "abu-ray-assistant-btn " + cls, text);
    a.href = href;
    if (external) {
      a.target = "_blank";
      a.rel = "noopener";
      a.append(el("span", "abu-ray-assistant-sr", " " + U.newTab));
    }
    return a;
  }

  // ---- البيانات: قراءة وقت العرض بالمعرّف ----
  function loadData() {
    return fetch(DATA_URL, { cache: "no-cache", credentials: "same-origin" })
      .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); });
  }
  function initiativeView(json, id) {
    var items = json && Array.isArray(json.initiatives) ? json.initiatives : [];
    var idx = -1;
    items.some(function (it, i) { if (it && it.id === id) { idx = i; return true; } return false; });
    if (idx < 0) return null;
    var it = items[idx], d = it.donations || {};
    if (!Array.isArray(d.log)) return null;
    var log = F.donationLog(d), raised = F.raisedOf(log), goal = F.goalOf(d);
    var unit = lang === "en" ? "SDG" : (d.currency || "جنيه سوداني");
    var units = lang === "en" ? { billion: " billion", million: " million" } : { billion: " مليار", million: " مليون" };
    var human = function (n) { return F.human(n, units); };
    var accts = lang === "en" && Array.isArray(it.bankAccounts_en) ? it.bankAccounts_en : it.bankAccounts;
    accts = (Array.isArray(accts) ? accts : []).filter(function (a) { return a && a.value; });
    return {
      anchor: "init-" + (idx + 1), // رابط القسم كما تبنيه صفحة التبرعات (موضع المعرّف)
      raised: d.showExactTotal ? F.exact(raised) + " " + unit + " (" + human(raised) + ")" : human(raised) + " " + unit,
      goal: goal > 0 ? human(goal) + " " + unit : null,
      pct: goal > 0 ? F.pctText(F.pctOf(raised, goal)) : null,
      count: String(log.length),
      accounts: accts,
      group: typeof it.whatsappGroup === "string" && /^https:\/\/chat\.whatsapp\.com\//.test(it.whatsappGroup) ? it.whatsappGroup : null
    };
  }
  function fill(text, v) {
    var a = v.accounts[0] || {};
    var vals = { raised: v.raised, goal: v.goal, pct: v.pct, count: v.count, bank: a.bank, account: a.value, holder: a.holder };
    var missing = false;
    var out = text.replace(/\{(raised|goal|pct|count|bank|account|holder)\}/g, function (_, k) {
      if (vals[k] == null || vals[k] === "") { missing = true; return ""; }
      return vals[k];
    });
    return missing ? null : out;
  }

  // ---- بناء الواجهة ----
  var root = el("div", "abu-ray-assistant");
  root.id = ROOT_ID;
  root.setAttribute("data-abu-ray-assistant", "");
  root.setAttribute("lang", lang);
  root.setAttribute("dir", isRTL ? "rtl" : "ltr");

  // الشريط العائم الموحّد: اسأل أبوراي، تبرّع الآن، واتساب (بهذا الترتيب في اللغتين)
  var dock = el("div", "abu-ray-assistant-dock");
  var launch = el("button", "abu-ray-assistant-launch");
  launch.type = "button";
  launch.setAttribute("aria-expanded", "false");
  launch.setAttribute("aria-controls", "abu-ray-assistant-panel");
  var icon = document.createElement("img");
  icon.src = IMG_URL + "?v=" + VERSION;
  icon.alt = "";
  icon.width = 42;
  icon.height = 41;
  icon.className = "abu-ray-assistant-icon";
  icon.decoding = "async";
  launch.append(icon, el("span", "abu-ray-assistant-label", U.launch));
  var dockDonate = el("a", "abu-ray-assistant-dock-btn abu-ray-assistant-dock-donate", U.dockDonate);
  // صفحة يمكنها أن تحدد وجهة «تبرّع الآن» داخلها: <body data-dock-donate="#معرّف-القسم"> (مثل أبوتامة)
  var pageDonate = document.body.getAttribute("data-dock-donate");
  dockDonate.href = /^#[A-Za-z][\w-]*$/.test(pageDonate || "") ? pageDonate : LINKS.initList;
  dock.append(launch, dockDonate);
  // زر واتساب في الشريط حيث يظهر زر واتساب العائم، وبنفس رابطه؛
  // أو في صفحة تسمّي زر واتساب خاصًا بها: <body data-dock-wa-from="معرّف-الرابط"> (مثل لجنة الإعلام في أبوتامة)
  var origWa = document.querySelector(".floating-wa a[href]");
  var pageWaId = document.body.getAttribute("data-dock-wa-from");
  var pageWa = pageWaId ? document.getElementById(pageWaId) : null;
  var waSrc = pageWa && /^https:\/\/wa\.me\//.test(pageWa.getAttribute("href") || "") ? pageWa : origWa;
  if (waSrc) {
    var dockWa = el("a", "abu-ray-assistant-dock-btn abu-ray-assistant-dock-wa", U.dockWa);
    dockWa.href = waSrc.getAttribute("href");
    dockWa.target = "_blank";
    dockWa.rel = "noopener";
    // وصف الزر لقارئ الشاشة بلغة الصفحة: من data-dock-label / data-dock-label-en على رابط الصفحة
    var pageLabel = waSrc === pageWa ? waSrc.getAttribute(lang === "en" ? "data-dock-label-en" : "data-dock-label") : null;
    dockWa.setAttribute("aria-label", (pageLabel || U.dockWaAria) + " " + U.newTab);
    dock.append(dockWa);
  }

  var panel = el("div", "abu-ray-assistant-panel");
  panel.id = "abu-ray-assistant-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-labelledby", "abu-ray-assistant-heading");
  panel.hidden = true;

  var head = el("div", "abu-ray-assistant-head");
  var heading = el("h2", "abu-ray-assistant-title", U.heading);
  heading.id = "abu-ray-assistant-heading";
  heading.tabIndex = -1;
  var closeBtn = el("button", "abu-ray-assistant-close", "×");
  closeBtn.type = "button";
  closeBtn.setAttribute("aria-label", U.close);
  head.append(heading, closeBtn);

  var back = el("button", "abu-ray-assistant-back", (isRTL ? "→ " : "← ") + U.back);
  back.type = "button";
  back.hidden = true;

  // قائمة المواضيع
  var topicsView = el("div", "abu-ray-assistant-topics-view");
  var topicList = el("ul", "abu-ray-assistant-list");
  var topicButtons = {};
  C.topics.forEach(function (t) {
    var li = el("li");
    var b = el("button", "abu-ray-assistant-q abu-ray-assistant-topic", S.topics[t.key].label);
    b.type = "button";
    b.setAttribute("data-topic", t.key);
    b.addEventListener("click", function () { showTopic(t.key); });
    topicButtons[t.key] = b;
    li.append(b);
    topicList.append(li);
  });
  topicsView.append(topicList);

  // أسئلة موضوع
  var questionsView = el("div", "abu-ray-assistant-questions-view");
  questionsView.hidden = true;
  var topicTitle = el("h3", "abu-ray-assistant-qtitle");
  topicTitle.tabIndex = -1;
  var qList = el("ul", "abu-ray-assistant-list");
  questionsView.append(topicTitle, qList);

  // إجابة
  var answerView = el("div", "abu-ray-assistant-answer-view");
  answerView.hidden = true;
  var qTitle = el("h3", "abu-ray-assistant-qtitle");
  qTitle.tabIndex = -1;
  var answer = el("div", "abu-ray-assistant-answer");
  answer.setAttribute("aria-live", "polite");
  var actions = el("div", "abu-ray-assistant-actions");
  var status = el("p", "abu-ray-assistant-sr");
  status.setAttribute("role", "status");
  answerView.append(qTitle, answer, actions, status);

  var body = el("div", "abu-ray-assistant-body");
  body.append(back, topicsView, questionsView, answerView);
  panel.append(head, body);
  root.append(panel, dock);

  // ---- التنقل ----
  var view = "topics", curTopic = null, curQ = null, token = 0;
  var qButtons = {};
  function setView(v) {
    view = v;
    topicsView.hidden = v !== "topics";
    questionsView.hidden = v !== "questions";
    answerView.hidden = v !== "answer";
    back.hidden = v === "topics";
  }
  function showTopics(focusKey) {
    token++;
    curTopic = null; curQ = null;
    setView("topics");
    if (focusKey && topicButtons[focusKey]) topicButtons[focusKey].focus();
  }
  function showTopic(key, focusQ) {
    token++;
    var t = topicByKey[key], T = S.topics[key];
    curTopic = key; curQ = null;
    topicTitle.textContent = T.label;
    qList.textContent = "";
    qButtons = {};
    t.questions.forEach(function (q) {
      var li = el("li");
      var b = el("button", "abu-ray-assistant-q", T.q[q.id].label);
      b.type = "button";
      b.setAttribute("data-q", q.id);
      b.addEventListener("click", function () {
        if (q.goto) showTopic(q.goto); else showAnswer(key, q.id);
      });
      qButtons[q.id] = b;
      li.append(b);
      qList.append(li);
    });
    setView("questions");
    if (focusQ && qButtons[focusQ]) qButtons[focusQ].focus(); else topicTitle.focus();
  }
  function questionOf(key, id) {
    var found = null;
    topicByKey[key].questions.some(function (q) { if (q.id === id) { found = q; return true; } return false; });
    return found;
  }
  function showAnswer(key, id) {
    var my = ++token;
    var t = topicByKey[key];
    curTopic = key; curQ = id;
    qTitle.textContent = S.topics[key].q[id].label;
    answer.textContent = "";
    actions.textContent = "";
    status.textContent = "";
    setView("answer");
    qTitle.focus();
    if (!t.initiative) { renderAnswer(key, id, undefined); return; }
    answer.setAttribute("aria-busy", "true");
    answer.append(el("p", "abu-ray-assistant-loading", U.loading));
    loadData()
      .then(function (json) { if (my === token) renderAnswer(key, id, initiativeView(json, t.initiative)); })
      .catch(function () { if (my === token) renderAnswer(key, id, null); });
  }

  // ---- العرض ----
  // data: undefined = موضوع لا يقرأ البيانات، null = تعذّرت القراءة، كائن = بيانات المبادرة
  function renderAnswer(key, id, data) {
    var t = topicByKey[key], q = questionOf(key, id), item = S.topics[key].q[id];
    var failed = data === null;
    answer.textContent = "";
    answer.setAttribute("aria-busy", "false");
    actions.textContent = "";
    var fallbackShown = false;
    function showFallback() {
      if (fallbackShown) return;
      fallbackShown = true;
      failed = true;
      answer.append(el("p", "abu-ray-assistant-fallback", U.fallback));
    }
    item.paras.forEach(function (p) {
      if (typeof p === "string") { answer.append(el("p", null, p)); return; }
      if (p.note) { answer.append(el("p", "abu-ray-assistant-note", p.note)); return; }
      if (p.fig) {
        var txt = data ? fill(p.fig, data) : null;
        if (txt) answer.append(el("p", null, txt)); else showFallback();
      }
    });
    // الحسابات: مصفوفة bankAccounts كاملة للمبادرة نفسها، بزر نسخ لكل حساب
    if (q.accounts && data && !failed && data.accounts.length) renderAccounts(data.accounts);
    // حساب أبوتامة: من ABUTAMA_ACCOUNT أعلاه، بزر نسخ
    if (q.abutamaAccount) renderAccounts([ABUTAMA_ACCOUNT[lang]]);
    function renderAccounts(list) {
      var ul = el("ul", "abu-ray-assistant-accounts");
      list.forEach(function (a) {
        var li = el("li", "abu-ray-assistant-account");
        li.append(el("strong", null, a.bank || ""));
        var row = el("div", "abu-ray-assistant-account-row");
        var label = el("span", "abu-ray-assistant-account-label", (a.label ? a.label + ": " : ""));
        var num = el("bdi", "abu-ray-assistant-account-num", a.value);
        label.append(num);
        var copy = el("button", "abu-ray-assistant-btn abu-ray-assistant-btn-copy", U.copy);
        copy.type = "button";
        copy.setAttribute("aria-label", U.copy + " " + a.value);
        copy.addEventListener("click", function () {
          copyText(a.value).then(function () {
            copy.textContent = U.copied;
            status.textContent = U.copied;
            setTimeout(function () { copy.textContent = U.copy; }, 2000);
          });
        });
        row.append(label, copy);
        li.append(row);
        if (a.holder) li.append(el("span", "abu-ray-assistant-account-holder", U.holder + a.holder));
        ul.append(li);
      });
      answer.append(ul);
    }
    if (t.closing && !failed) answer.append(el("p", "abu-ray-assistant-closing", U.closing));
    var hasDonations = false;
    (q.actions || []).forEach(function (act) {
      var kind = act.split(":")[0], labelKey = act.split(":")[1];
      if (kind === "page") {
        if (data && !failed) actions.append(link("abu-ray-assistant-btn-donate", U.page, LINKS.donations + "#" + data.anchor));
      } else if (kind === "group") {
        if (data && !failed && data.group) actions.append(link("abu-ray-assistant-btn-wa", U[labelKey], data.group, true));
      } else if (kind === "share") {
        if (data && !failed) {
          var sb = el("button", "abu-ray-assistant-btn abu-ray-assistant-btn-share", U.share);
          sb.type = "button";
          var url = new URL(LINKS.donations + "#" + data.anchor, location.href).href;
          sb.addEventListener("click", function () {
            if (navigator.share) {
              navigator.share({ title: S.topics[key].label, url: url }).catch(function () {});
            } else {
              copyText(url).then(function () { status.textContent = U.shared; sb.textContent = U.shared; setTimeout(function () { sb.textContent = U.share; }, 2000); });
            }
          });
          actions.append(sb);
        }
      } else if (kind === "wa") {
        actions.append(link("abu-ray-assistant-btn-wa", U.wa, LINKS.wa, true));
      } else if (kind === "fb") {
        actions.append(link("abu-ray-assistant-btn-sec", U.fb, LINKS.fb, true));
      } else if (kind === "donations") {
        hasDonations = true;
        actions.append(link("abu-ray-assistant-btn-donate", U.donations, LINKS.donations));
      } else if (kind === "abutama") {
        // صفحة أبوتامة بلغة المساعد نفسها (النسخة الإنجليزية بمعامل اللغة)
        actions.append(link("abu-ray-assistant-btn-donate", U[kind], LINKS[kind] + (lang === "en" ? "?lang=en" : "")));
      } else if (kind === "abutamaShare") {
        // مشاركة رابط صفحة أبوتامة بلغة المساعد: قائمة المشاركة في الهاتف، وإلا نسخ الرابط
        var ab = el("button", "abu-ray-assistant-btn abu-ray-assistant-btn-share", U.share);
        ab.type = "button";
        var abUrl = new URL(LINKS.abutama + (lang === "en" ? "?lang=en" : ""), location.href).href;
        ab.addEventListener("click", function () {
          if (navigator.share) {
            navigator.share({ title: S.topics.abutama.label, url: abUrl }).catch(function () {});
          } else {
            copyText(abUrl).then(function () { status.textContent = U.shared; ab.textContent = U.shared; setTimeout(function () { ab.textContent = U.share; }, 2000); });
          }
        });
        actions.append(ab);
      } else if (kind === "abutamaMedia") {
        actions.append(link("abu-ray-assistant-btn-wa", U[kind], LINKS[kind], true));
      } else if (kind === "abutamaGroup") {
        actions.append(link("abu-ray-assistant-btn-wa", U[kind], LINKS[kind], true));
      } else if (kind === "villages" || kind === "form") {
        actions.append(link("abu-ray-assistant-btn-donate", U[kind], LINKS[kind]));
      }
    });
    // عند تعذّر البيانات يبقى زر صفحة التبرعات وحده بدل أزرار المبادرة
    if (t.initiative && failed && !hasDonations) {
      actions.append(link("abu-ray-assistant-btn-donate", U.donations, LINKS.donations));
    }
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }
  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      panel.append(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      ta.remove();
      ok ? resolve() : reject(new Error("copy"));
    });
  }

  // ---- فتح وإغلاق ----
  function isOpen() { return !panel.hidden; }
  function dockHeight() { return dock.getBoundingClientRect().height || 0; }
  // اللوحة بين الترويسة والشريط، حتى لا تغطي زر الوضع الليلي وروابط الرأس
  function layoutPanel() {
    var hdr = document.querySelector("header") || document.querySelector("nav");
    var top = hdr ? Math.max(0, hdr.getBoundingClientRect().bottom) + 8 : 12;
    var bottom = dockHeight() + 8;
    root.style.setProperty("--abu-ray-assistant-top", top + "px");
    root.style.setProperty("--abu-ray-assistant-bottom", bottom + "px");
    panel.style.maxHeight = Math.max(160, window.innerHeight - top - bottom) + "px";
  }
  function open() {
    showTopics();
    root.classList.add("is-open");
    root.classList.remove("is-tucked");
    panel.hidden = false;
    launch.setAttribute("aria-expanded", "true");
    layoutPanel();
    heading.focus();
  }
  function close() {
    if (!isOpen()) return;
    token++;
    panel.hidden = true;
    root.classList.remove("is-open");
    launch.setAttribute("aria-expanded", "false");
    launch.focus();
  }

  launch.addEventListener("click", function () { isOpen() ? close() : open(); });
  closeBtn.addEventListener("click", function () { close(); });
  back.addEventListener("click", function () {
    if (view === "answer" && curTopic) showTopic(curTopic, curQ);
    else showTopics(curTopic);
  });
  document.addEventListener("keydown", function (e) {
    if (isOpen() && e.key === "Escape") { e.preventDefault(); close(); }
  });
  // الضغط خارج اللوحة يغلقها ويعيد التركيز إلى زر «اسأل أبوراي»
  document.addEventListener("click", function (e) {
    if (isOpen() && !root.contains(e.target)) close();
  }, true);
  // حبس Tab داخل اللوحة وزر الفتح أثناء الفتح
  root.addEventListener("keydown", function (e) {
    if (e.key !== "Tab" || !isOpen()) return;
    var items = Array.prototype.filter.call(
      root.querySelectorAll(".abu-ray-assistant-panel button, .abu-ray-assistant-panel a[href], .abu-ray-assistant-launch"),
      function (n) { return n.getClientRects().length > 0; });
    if (!items.length) return;
    var first = items[0], last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || !root.contains(document.activeElement))) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  });

  // ---- الشريط: ينكمش عند التمرير لأسفل ويعود عند التوقف أو التمرير لأعلى ----
  var lastY = window.scrollY || 0, idle = null;
  function untuck() { root.classList.remove("is-tucked"); }
  window.addEventListener("scroll", function () {
    var y = window.scrollY || 0;
    if (!isOpen() && !dock.contains(document.activeElement)) {
      if (y > lastY + 4 && y > 80) root.classList.add("is-tucked");
      else if (y < lastY - 4) untuck();
    }
    lastY = y;
    clearTimeout(idle);
    idle = setTimeout(untuck, 700);
  }, { passive: true });
  dock.addEventListener("focusin", untuck);
  window.addEventListener("resize", function () { if (isOpen()) layoutPanel(); });

  document.body.append(root);
  // الأزرار العائمة القديمة تُخفى لأن الشريط يحل محلها (لا تُحذف من الصفحة)
  document.documentElement.classList.add("abu-ray-dock-on");
})();
