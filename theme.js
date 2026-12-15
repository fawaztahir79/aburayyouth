/* Dark mode: follows the system setting until the visitor chooses; then remembers the choice. */
(function () {
  var KEY = "aburay-theme";
  var root = document.documentElement;
  var MOON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  var SUN = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4" fill="currentColor"/><path stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none" d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>';
  var LABELS = {
    ar: { dark: "الوضع الليلي", light: "الوضع النهاري" },
    en: { dark: "Dark mode", light: "Light mode" }
  };
  var lang = window.ABURAY_LANG || (root.lang === "en" ? "en" : "ar");
  var L = LABELS[lang] || LABELS.ar;

  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function isDark() { return root.getAttribute("data-theme") === "dark"; }

  function paint(btn) {
    var dark = isDark();
    // The label names the mode the button switches to; aria-pressed shows whether dark mode is on.
    btn.setAttribute("aria-label", dark ? L.light : L.dark);
    btn.setAttribute("aria-pressed", dark ? "true" : "false");
    btn.title = dark ? L.light : L.dark;
    btn.innerHTML = dark ? SUN : MOON;
  }

  function apply(theme) { root.setAttribute("data-theme", theme); }

  function build() {
    // Placed in the header bar so it stays visible on phones (the nav row scrolls sideways).
    var bar = document.querySelector(".brand-bar");
    if (!bar || document.getElementById("themeToggle")) return;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.id = "themeToggle";
    btn.className = "theme-toggle";
    paint(btn);
    var join = bar.querySelector(".header-join");
    if (join) bar.insertBefore(btn, join); else bar.appendChild(btn);
    btn.addEventListener("click", function () {
      root.classList.add("theme-anim");
      apply(isDark() ? "light" : "dark");
      try { localStorage.setItem(KEY, isDark() ? "dark" : "light"); } catch (e) {}
      paint(btn);
      setTimeout(function () { root.classList.remove("theme-anim"); }, 300);
    });
  }

  // Follow the system only while the visitor has not chosen.
  var mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  if (mq && mq.addEventListener) {
    mq.addEventListener("change", function (e) {
      if (!saved()) { apply(e.matches ? "dark" : "light"); var b = document.getElementById("themeToggle"); if (b) paint(b); }
    });
  }
  // Some pages re-render their header (for example the English switch), which can remove the button; put it back.
  function ensure() { if (!document.getElementById("themeToggle")) build(); }
  if (window.MutationObserver) new MutationObserver(ensure).observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ensure); else ensure();
})();
