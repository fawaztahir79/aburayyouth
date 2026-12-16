/* abu-ray-assistant.js — مساعد الإجابات الجاهزة لموقع أبو رأي.
   إجابات ثابتة معتمدة فقط؛ لا ذكاء اصطناعي، لا تخزين، لا إرسال بيانات، لا طلبات خارجية.
   الطلب الوحيد: data/initiatives.json من نفس النطاق، عند فتح Q2 أو Q5 فقط. */
(function () {
  "use strict";
  var VERSION = "20261216-1";
  var ROOT_ID = "abu-ray-assistant-root";
  // مفتاح ثابت مقترح، لم يُضف بعد إلى data/initiatives.json (بانتظار اعتماد فواز)
  var INITIATIVE_KEY = "abu-ray-solar";
  var DONATE_URL = "https://abu-ray.com/donations.html#init-1";
  var WA_URL = "https://wa.me/249912469556"; // الرقم الرسمي لاستقبال الإيصالات، كما هو في الموقع
  var IMG_URL = "images/abu-ray-assistant-robot.webp";
  var DATA_URL = "data/initiatives.json";
  var QN = ["1", "2", "3", "4", "5", "6", "7", "8"];

  if (document.getElementById(ROOT_ID)) return; // منع الحقن المكرر
  var C = window.ABURAY_ASSISTANT_CONTENT, F = window.ABURAY_FIGURES;
  if (!C || !F) return;
  var lang = window.ABURAY_LANG === "en" ? "en" : "ar";
  var isRTL = lang === "ar";
  var S = C[lang];

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // ---- بناء الواجهة ----
  var root = el("div", "abu-ray-assistant");
  root.id = ROOT_ID;
  root.setAttribute("data-abu-ray-assistant", "");
  root.setAttribute("lang", lang);
  root.setAttribute("dir", isRTL ? "rtl" : "ltr");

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
  launch.append(icon, el("span", "abu-ray-assistant-label", S.ui.launch));

  var panel = el("div", "abu-ray-assistant-panel");
  panel.id = "abu-ray-assistant-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-labelledby", "abu-ray-assistant-heading");
  panel.hidden = true;

  var head = el("div", "abu-ray-assistant-head");
  var heading = el("h2", "abu-ray-assistant-title", S.ui.heading);
  heading.id = "abu-ray-assistant-heading";
  heading.tabIndex = -1;
  var closeBtn = el("button", "abu-ray-assistant-close", "×");
  closeBtn.type = "button";
  closeBtn.setAttribute("aria-label", S.ui.close);
  head.append(heading, closeBtn);

  var listView = el("div", "abu-ray-assistant-list-view");
  var list = el("ul", "abu-ray-assistant-list");
  var qButtons = {};
  QN.forEach(function (q) {
    var li = el("li");
    var b = el("button", "abu-ray-assistant-q", S.q[q].label);
    b.type = "button";
    b.setAttribute("data-q", q);
    b.addEventListener("click", function () { showAnswer(q, b); });
    qButtons[q] = b;
    li.append(b);
    list.append(li);
  });
  listView.append(list);

  var answerView = el("div", "abu-ray-assistant-answer-view");
  answerView.hidden = true;
  var back = el("button", "abu-ray-assistant-back", (isRTL ? "→ " : "← ") + S.ui.back);
  back.type = "button";
  var qTitle = el("h3", "abu-ray-assistant-qtitle");
  qTitle.tabIndex = -1;
  var answer = el("div", "abu-ray-assistant-answer");
  answer.setAttribute("aria-live", "polite");
  var actions = el("div", "abu-ray-assistant-actions");
  answerView.append(back, qTitle, answer, actions);

  var body = el("div", "abu-ray-assistant-body");
  body.append(listView, answerView);
  panel.append(head, body);
  root.append(panel, launch);

  // ---- الأرقام: قراءة عند فتح Q2 أو Q5 فقط ----
  function loadFigures() {
    return fetch(DATA_URL, { cache: "no-cache", credentials: "same-origin" })
      .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); })
      .then(function (json) {
        var items = json && Array.isArray(json.initiatives) ? json.initiatives : [];
        var item = items.find(function (i) { return i && i.id === INITIATIVE_KEY; });
        if (!item || !item.donations) return null;            // مفتاح غير موجود: غير متاح
        var d = item.donations;
        var goal = F.goalOf(d);
        if (!(goal > 0) || !Array.isArray(d.log)) return null; // هدف أو سجل غير صالح: غير متاح
        var log = F.donationLog(d);                            // صفر تبرعات = قيمة صحيحة
        var raised = F.raisedOf(log);
        return {
          collected: F.billions(raised),
          percentage: F.pctText(F.pctOf(raised, goal)).replace("%", ""),
          target: F.billions(goal),
          remaining: F.billions(Math.max(0, goal - raised)),
          contributors: String(log.length)
        };
      });
  }
  function fill(text, vals) {
    return text.replace(/\[(collected|percentage|target|remaining|contributors)\]/g,
      function (_, k) { return vals[k]; });
  }

  // ---- العرض ----
  function renderAnswer(q, vals) {
    var item = S.q[q];
    var paras = [];
    if (q === "2") {
      paras.push(vals ? fill(item.fig, vals) : S.ui.fallbackFigures);
      paras.push(item.rest);
    } else if (q === "5") {
      paras.push(item.fig);
      paras.push(vals ? fill(item.rest, vals) : S.ui.fallbackTarget);
    } else {
      paras.push(item.body);
    }
    answer.textContent = "";
    answer.setAttribute("aria-busy", "false");
    paras.forEach(function (t) { answer.append(el("p", null, t)); });
    answer.append(el("p", "abu-ray-assistant-closing", item.closing));
    actions.textContent = "";
    if (item.donate) {
      var d = el("a", "abu-ray-assistant-btn abu-ray-assistant-btn-donate", S.ui.donate);
      d.href = DONATE_URL;
      actions.append(d);
    }
    if (item.wa) {
      var w = el("a", "abu-ray-assistant-btn abu-ray-assistant-btn-wa", S.ui.wa);
      w.href = WA_URL;
      w.target = "_blank";
      w.rel = "noopener";
      actions.append(w);
    }
  }

  var lastQ = null;
  function showAnswer(q, fromBtn) {
    lastQ = q;
    listView.hidden = true;
    answerView.hidden = false;
    qTitle.textContent = S.q[q].label;
    answer.textContent = "";
    if (q === "2" || q === "5") {
      answer.setAttribute("aria-busy", "true");
      loadFigures()
        .then(function (vals) { if (lastQ === q) renderAnswer(q, vals); })
        .catch(function () { if (lastQ === q) renderAnswer(q, null); });
    } else {
      renderAnswer(q, null);
    }
    qTitle.focus();
  }
  function showList() {
    answerView.hidden = true;
    listView.hidden = false;
    lastQ = null;
  }

  // ---- فتح وإغلاق ----
  function isOpen() { return !panel.hidden; }
  // اللوحة تبدأ أسفل الترويسة حتى لا تغطي زر الوضع الليلي وروابط الرأس
  function layoutPanel() {
    var hdr = document.querySelector("header") || document.querySelector("nav");
    var top = hdr ? Math.max(0, hdr.getBoundingClientRect().bottom) + 8 : 16;
    root.style.setProperty("--abu-ray-assistant-top", top + "px");
    var lr = launch.getBoundingClientRect();
    panel.style.maxHeight = Math.max(140, lr.top - top - 10) + "px";
  }
  // زر ثابت موجود (مثل زر "تبرّع الآن" المتحرك): يرفع المساعد فوقه بدل تغطيته
  function avoidFixedControls() {
    root.style.bottom = "";
    var ctrl = [document.getElementById("stickyGive"), document.querySelector(".floating-wa")];
    var lr = launch.getBoundingClientRect();
    ctrl.forEach(function (c) {
      if (!c || c.getClientRects().length === 0) return;
      var r = c.getBoundingClientRect();
      var overlaps = !(r.right <= lr.left || lr.right <= r.left || r.bottom <= lr.top || lr.bottom <= r.top);
      if (overlaps) root.style.bottom = (window.innerHeight - r.top + 10) + "px";
    });
  }
  function relayout() { avoidFixedControls(); if (isOpen()) layoutPanel(); }
  window.addEventListener("resize", relayout);
  window.addEventListener("scroll", relayout, { passive: true });
  function open() {
    showList();
    panel.hidden = false;
    launch.setAttribute("aria-expanded", "true");
    layoutPanel();
    heading.focus();
  }
  function close(restoreFocus) {
    if (!isOpen()) return;
    panel.hidden = true;
    launch.setAttribute("aria-expanded", "false");
    if (restoreFocus !== false) launch.focus();
  }

  launch.addEventListener("click", function () { isOpen() ? close() : open(); });
  closeBtn.addEventListener("click", function () { close(); });
  back.addEventListener("click", function () {
    var q = lastQ;
    showList();
    if (q && qButtons[q]) qButtons[q].focus();
  });
  document.addEventListener("keydown", function (e) {
    if (isOpen() && e.key === "Escape") { e.preventDefault(); close(); }
  });
  // الضغط خارج اللوحة يغلقها ويعيد التركيز إلى الزر
  // (click بدلًا من pointerdown: تغيير التركيز بالنقر يحدث بعد pointerdown فيُفقد التركيز)
  document.addEventListener("click", function (e) {
    if (isOpen() && !root.contains(e.target)) close();
  }, true);
  // حبس Tab داخل اللوحة أثناء فتحها
  panel.addEventListener("keydown", function (e) {
    if (e.key !== "Tab") return;
    var items = Array.prototype.filter.call(
      panel.querySelectorAll("button, a[href]"),
      function (n) { return n.getClientRects().length > 0; });
    if (!items.length) return;
    var first = items[0], last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  });

  document.body.append(root);
  relayout();
})();
