/* Abu-Ray site language switch.
   Language comes from ?lang=en|ar, else the visitor's saved choice, else Arabic.
   Static text uses data-en / data-en-attr attributes; scripts use t(arabic, english).
   Switching reloads the page, so dynamically rendered content is always rendered in the chosen language. */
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

  function applyStatic() {
    var root = document.documentElement;
    root.lang = lang;
    root.dir = lang === "en" ? "ltr" : "rtl";

    if (!root.dataset.titleAr) root.dataset.titleAr = document.title;
    if (lang === "en" && root.dataset.titleEn) document.title = root.dataset.titleEn;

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
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", applyStatic);
  else applyStatic();
})();
