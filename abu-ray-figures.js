/* abu-ray-figures.js — الحساب المشترك لأرقام الحملات.
   تستخدمه صفحة التبرعات (donations.html) والمساعد (abu-ray-assistant.js) معًا.
   الصيغ هنا هي نفس الصيغ التي كانت داخل donations.html حرفيًا؛ لا تُغيَّر إلا مع اختبار تطابق.
   لا طلبات شبكة ولا تخزين في هذا الملف. */
(function () {
  "use strict";
  function trim2(x) { return String(Math.round(x * 100) / 100); }
  // المبلغ بالمليار كنص، بالصيغة نفسها التي تعرضها صفحة التبرعات
  function billions(n) { return trim2((Number(n) || 0) / 1e9); }
  // صيغة مقروءة للمبالغ الكبيرة: 4650000000 ← "4.65" + unit words
  function human(n, units) {
    var v = Number(n) || 0;
    var u = units || {};
    if (v >= 1e9) return trim2(v / 1e9) + (u.billion || "");
    if (v >= 1e6) return trim2(v / 1e6) + (u.million || "");
    return v.toLocaleString("en-US");
  }
  // سجل التبرعات: العناصر الصالحة فقط (amount رقم)
  function donationLog(d) {
    return (d && Array.isArray(d.log) ? d.log : []).filter(function (x) { return x && typeof x.amount === "number"; });
  }
  function raisedOf(log) { return log.reduce(function (s, x) { return s + x.amount; }, 0); }
  function goalOf(d) { return Number(d && d.goal) || 0; }
  function pctOf(raised, goal) { return goal > 0 ? Math.min(100, (raised / goal) * 100) : 0; }
  // الإجمالي كاملًا بفواصل الآلاف، كما في صفحة التبرعات: 2580000 ← "2,580,000"
  function exact(n) { return Number(n).toLocaleString("en-US"); }
  function pctText(pct) { return pct >= 10 ? Math.round(pct) + "%" : (Math.round(pct * 10) / 10) + "%"; }
  window.ABURAY_FIGURES = { human: human, donationLog: donationLog, raisedOf: raisedOf, goalOf: goalOf, pctOf: pctOf, pctText: pctText, billions: billions, exact: exact };
})();
