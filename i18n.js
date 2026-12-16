/* Abu-Ray site language switch.
   Language comes from ?lang=en|ar, else the visitor's saved choice, else Arabic.
   Switching reloads the page, so content is always rendered in the chosen language.
   English mode does three things:
   1. Static text marked with data-en / data-en-attr is replaced (donations page).
   2. Every remaining Arabic text node and attribute is translated through window.ABURAY_DICT
      (whole-segment matches, then window.ABURAY_PATTERNS). A text is changed only if all its parts are known.
   3. The *_en fields in data/villages.json are added to the same map, so data-driven text is translated too.
   Arabic mode is never changed: nothing is translated unless the language is English. */
(function () {
  var KEY = "aburay-lang";
  var lang = null;
  var fromUrl = new URLSearchParams(location.search).get("lang");
  if (fromUrl === "en" || fromUrl === "ar") lang = fromUrl;
  if (!lang) {
    try { lang = localStorage.getItem(KEY); } catch (e) {}
  }
  if (lang !== "en") lang = "ar";
  try { localStorage.setItem(KEY, lang); } catch (e) {}

  window.ABURAY_LANG = lang;
  window.t = function (ar, en) { return window.ABURAY_LANG === "en" ? en : ar; };

  var AR_LETTER = "\\u0600-\\u06FF";
  var MAP = {};        // Arabic text -> English (dictionary + data pairs)
  var PATS = [];

  function norm(s) { return s.replace(/\s+/g, " ").trim(); }
  function hasArabic(s) { return /[؀-ۿ]/.test(s); }

  function loadDict() {
    var d = window.ABURAY_DICT || {};
    Object.keys(d).forEach(function (k) { MAP[norm(k)] = d[k]; });
    PATS = (window.ABURAY_PATTERNS || []).map(function (p) { return { re: new RegExp(p[0]), tpl: p[1] }; });
  }

  /* Pairs from data: every "<key>_en" next to a "<key>" string, and the same for list items. */
  function addPairs(node) {
    if (Array.isArray(node)) { node.forEach(addPairs); return; }
    if (!node || typeof node !== "object") return;
    Object.keys(node).forEach(function (k) {
      var v = node[k];
      if (k.slice(-3) === "_en") {
        var base = node[k.slice(0, -3)];
        if (typeof base === "string" && typeof v === "string" && base.trim() && v.trim()) {
          MAP[norm(base)] = v;
        } else if (Array.isArray(base) && Array.isArray(v)) {
          base.forEach(function (b, i) { if (typeof b === "string" && typeof v[i] === "string") MAP[norm(b)] = v[i]; });
        }
      } else if (v && typeof v === "object") {
        addPairs(v);
      }
    });
  }

  function exact(s) {
    var k = norm(s);
    var alt = [k, k.replace(/\.$/, ""), k + "."];
    for (var i = 0; i < alt.length; i++) {
      if (Object.prototype.hasOwnProperty.call(MAP, alt[i])) {
        var v = MAP[alt[i]];
        return alt[i] === k || v.slice(-1) !== "." ? v : v.replace(/\.$/, "");
      }
    }
    return null;
  }

  /* Pattern templates: {n} raw capture, {Tn} phrase lookup, {Ln} comma list of phrases,
     [[ ... ]] is kept only when every capture it uses is present (for optional parts). */
  function fillTemplate(tpl, m) {
    var failed = false;
    tpl = tpl.replace(/\[\[(.*?)\]\]/g, function (_, inner) {
      var refs = inner.match(/\{[TL]?\d\}/g) || [];
      var ok = refs.every(function (r) { return m[+r.replace(/\D/g, "")] !== undefined; });
      return ok ? inner : "";
    });
    var out = tpl.replace(/\{(T|L)?(\d)\}/g, function (_, kind, n) {
      var cap = m[+n] || "";
      var r;
      if (kind === "T") r = resolve(cap);
      else if (kind === "L") {
        var items = cap.split("،").map(function (p) { return resolve(p.trim()); });
        r = items.indexOf(null) === -1 ? items.join(", ") : null;
      } else r = cap;
      if (r === null) { failed = true; return ""; }
      return r;
    });
    return failed ? null : out;
  }

  /* One segment: exact entry, else a pattern. Returns null when nothing applies. */
  function phrase(s) {
    var k = norm(s);
    if (!k) return "";
    var hit = exact(k);
    if (hit !== null) return hit;
    for (var i = 0; i < PATS.length; i++) {
      var m = PATS[i].re.exec(k);
      if (!m) continue;
      var filled = fillTemplate(PATS[i].tpl, m);
      if (filled !== null) return filled;
    }
    return null;
  }

  /* Whole text. Tries the whole string, then splits at the largest separator first and recurses.
     A text is changed only if every part is known, so a line is never half English. */
  var SEPS = [" · ", " — ", " | ", "؛ ", ". "];
  function resolve(k) {
    var direct = phrase(k);
    if (direct !== null) return direct;
    for (var s = 0; s < SEPS.length; s++) {
      if (k.indexOf(SEPS[s]) === -1) continue;
      var parts = k.split(SEPS[s]), outs = [], ok = true;
      for (var i = 0; i < parts.length && ok; i++) {
        var p = parts[i].trim();
        if (!p || !hasArabic(p)) { outs.push(p); continue; }
        var r = resolve(p);
        if (r === null) ok = false; else outs.push(r);
      }
      if (ok) return outs.join(SEPS[s].replace(/؛/, ";"));
    }
    return null;
  }

  function translate(s) {
    var k = norm(s);
    if (!k || !hasArabic(k)) return s;
    var out = resolve(k);
    return out === null ? s : out;
  }

  function translateText(s) {
    var lead = (s.match(/^\s*/) || [""])[0], trail = (s.match(/\s*$/) || [""])[0];
    var core = s.slice(lead.length, s.length - trail.length);
    if (!core) return s;
    var out = translate(core);
    return out === core ? s : lead + out + trail;
  }

  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, CODE: 1 };
  var ATTRS = ["aria-label", "title", "alt", "placeholder"];

  function translateTree(root) {
    if (!root || root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) {
      if (root && root.nodeType === 3) { fixNode(root); }
      return;
    }
    var walker = document.createTreeWalker(root.nodeType === 9 ? root.body || root : root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    var n, list = [];
    while ((n = walker.nextNode())) list.push(n);
    list.forEach(function (node) {
      if (node.nodeType === 3) fixNode(node);
      else fixElement(node);
    });
  }

  function skipped(el) {
    for (var p = el; p && p.nodeType === 1; p = p.parentElement) {
      if (SKIP_TAGS[p.tagName] || p.id === "langToggle" || p.hasAttribute("data-en") || p.hasAttribute("data-abu-ray-assistant")) return true;
    }
    return false;
  }

  function fixNode(node) {
    var p = node.parentElement;
    if (!p || skipped(p)) return;
    var before = node.nodeValue;
    if (!hasArabic(before)) return;
    var after = translateText(before);
    if (after !== before) node.nodeValue = after;
  }

  function fixElement(el) {
    if (el.nodeType !== 1 || skipped(el)) return;
    ATTRS.forEach(function (a) {
      if (!el.hasAttribute(a)) return;
      var v = el.getAttribute(a);
      if (!hasArabic(v)) return;
      var out = translate(v);
      if (out !== v) el.setAttribute(a, out);
    });
  }

  function translateTitle() {
    if (!document.title || !hasArabic(document.title)) return;
    var out = translate(document.title);
    if (out !== document.title) document.title = out;
  }

  function observe() {
    if (!window.MutationObserver) return;
    var mo = new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        if (m.type === "characterData") { fixNode(m.target); return; }
        if (m.type === "attributes") { fixElement(m.target); return; }
        m.addedNodes.forEach(function (n) {
          if (n.nodeType === 3) fixNode(n);
          else if (n.nodeType === 1) { fixElement(n); translateTree(n); }
        });
      });
      translateTitle();
    });
    mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    var titleEl = document.querySelector("title");
    if (titleEl) new MutationObserver(translateTitle).observe(titleEl, { childList: true, characterData: true, subtree: true });
  }

  function applyStatic() {
    var root = document.documentElement;
    root.lang = lang;
    root.dir = lang === "en" ? "ltr" : "rtl";

    if (!root.dataset.titleAr) root.dataset.titleAr = document.title;
    if (lang === "en" && root.dataset.titleEn) document.title = root.dataset.titleEn;

    document.querySelectorAll('meta[property="og:title"], meta[property="og:description"]').forEach(function (m) {
      if (!m.dataset.ar) m.dataset.ar = m.getAttribute("content") || "";
    });

    var desc = document.querySelector('meta[name="description"]');
    if (desc) {
      if (!desc.dataset.ar) desc.dataset.ar = desc.getAttribute("content") || "";
      if (lang === "en" && desc.dataset.en) desc.setAttribute("content", desc.dataset.en);
    }

    if (lang === "en") {
      document.querySelectorAll("[data-en]").forEach(function (el) {
        el.innerHTML = el.getAttribute("data-en");
      });
      document.querySelectorAll("[data-en-attr]").forEach(function (el) {
        var map = JSON.parse(el.getAttribute("data-en-attr"));
        Object.keys(map).forEach(function (a) { el.setAttribute(a, map[a]); });
      });
    }

    var toggle = document.getElementById("langToggle");
    if (toggle) {
      toggle.textContent = lang === "en" ? "العربية" : "English";
      toggle.setAttribute("lang", lang === "en" ? "ar" : "en");
      toggle.setAttribute("hreflang", lang === "en" ? "ar" : "en");
      toggle.addEventListener("click", function (e) {
        e.preventDefault();
        var next = lang === "en" ? "ar" : "en";
        try { localStorage.setItem(KEY, next); } catch (err) {}
        var url = location.pathname + (next === "en" ? "?lang=en" : "") + location.hash;
        location.href = url;
      });
    }

    if (lang !== "en") return;
    loadDict();
    document.querySelectorAll('meta[property="og:title"], meta[property="og:description"]').forEach(function (m) {
      if (m.dataset.ar) m.setAttribute("content", translate(m.dataset.ar));
    });
    if (desc && !desc.dataset.en) desc.setAttribute("content", translate(desc.dataset.ar));
    observe();
    translateTree(document);
    translateTitle();
    /* Data strings: load the *_en pairs, then translate again so text already on the page is covered. */
    fetch("data/villages.json", { cache: "no-cache" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (db) {
        if (!db) return;
        addPairs(db);
        translateTree(document);
        translateTitle();
      })
      .catch(function () {});
  }

  window.ABURAY_TRANSLATE = translate;

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", applyStatic);
  else applyStatic();
})();
