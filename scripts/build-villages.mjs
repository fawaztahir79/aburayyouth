// يولّد صفحة ثابتة لكل قرية (village-<slug>.html) ويحدّث كتلة القرى في sitemap.xml.
// المصدر الوحيد: data/villages.json (+ data/village-photos.json للصور) والقالب templates/village.html.
// الاستخدام: node scripts/build-villages.mjs          يكتب الملفات
//            node scripts/build-villages.mjs --check  لا يكتب شيئاً، ويفشل إن كانت الملفات المنشورة لا تطابق البيانات
// لا يعتمد على أي مكتبة خارجية.
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://abu-ray.com";
const require = createRequire(import.meta.url);
const AbuRay = require(join(ROOT, "vdata.js"));

const read = p => readFileSync(join(ROOT, p), "utf8");
const db = JSON.parse(read("data/villages.json"));
const PHOTOS = JSON.parse(read("data/village-photos.json"));
// القالب نفسه يحمل noindex وعنواناً داخلياً حتى لا يُفهرس إن فُتح على الموقع؛ يُحذف السطران من الصفحات المولّدة.
const TEMPLATE_RAW = read("templates/village.html");
const TEMPLATE = TEMPLATE_RAW.replace(/^<!--[\s\S]*?-->\n/, "").replace(/^ *<meta name="robots" content="noindex, nofollow" data-template-only \/>\n/m, "").replace(/^ *<title>قالب داخلي[^<]*<\/title>\n/m, "");
if (TEMPLATE.includes("data-template-only") || TEMPLATE.includes("قالب داخلي")) { console.error("لم تُحذف علامات القالب"); process.exit(1); }

/* ---------- قائمة الحقول العامة المسموح بنشرها (whitelist) ----------
   أي حقل غير مذكور هنا لا يظهر في الصفحات أبداً، مهما أُضيف إلى ملف البيانات.
   مستبعد عمداً: record.fieldNotes و record.reviewNotes و record.reviewStatus و guide.review (ملاحظات مراجعة داخلية)،
   وأي اسم لمقدم استمارة أو رقم هاتف. */
const PUBLIC = {
  guide: ["history", "sheikh", "population", "families", "water", "education", "health", "market", "note"],
  record: ["sheikh", "population", "families", "numbersType", "water", "education", "health", "police", "market", "reliability", "updated"],
  needs: ["water", "education", "health", "other"]
};
const pick = (obj, keys) => {
  if (!obj || typeof obj !== "object") return null;
  const out = {};
  keys.forEach(k => { const v = obj[k]; if (v != null && String(typeof v === "object" ? (v.text ?? "") : v).trim() !== "") out[k] = v; });
  return Object.keys(out).length ? out : null;
};

const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const SLUG_RE = /^[a-z]+(-[a-z]+)*$/;

/* ---------- البيانات ---------- */
const villages = (db.villages || []).filter(v => v && v.name);
const centers = (db.centers || []).filter(c => c && c.name);
const errors = [];
const entries = [...villages.map(v => ({ v, isCenter: false })), ...centers.map(v => ({ v, isCenter: true }))].map(({ v, isCenter }) => {
  if (!v.slug || !SLUG_RE.test(v.slug)) errors.push(`slug غير صالح أو مفقود: ${v.name}`);
  const guide = pick(v.guide, PUBLIC.guide);
  const record = pick(v.record, PUBLIC.record);
  const needsRaw = pick(v.needs, PUBLIC.needs);
  const needs = needsRaw ? AbuRay.needsOf({ needs: needsRaw }) : null;
  // قرية موثقة = لها دليل أو سجل فيه بيانات خدمات فعلية (لا اسم وحقل وحيد)
  const svc = ["water", "education", "health", "market"].filter(k => (guide && guide[k]) || (record && record[k])).length;
  const documented = svc >= 2;
  return { name: v.name, name_en: v.name_en || "", slug: v.slug, isCenter, guide, record, needs, documented, photos: PHOTOS[v.name] || [] };
});
const slugs = new Set();
entries.forEach(e => { if (slugs.has(e.slug)) errors.push(`slug مكرر: ${e.slug}`); slugs.add(e.slug); });
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }

const fileOf = e => `village-${e.slug}.html`;
const urlOf = e => `${SITE}/${fileOf(e)}`;

/* ---------- نصوص الرأس ---------- */
const labelOf = e => e.isCenter ? e.name : `قرية ${e.name}`;
function titleOf(e) {
  if (e.isCenter) return `${e.name}، مركز إدارية أبوراي بغرب كردفان | الخدمات والمرافق`;
  return e.documented ? `قرية ${e.name}، إدارية أبوراي، غرب كردفان | الخدمات والمرافق` : `قرية ${e.name}، إدارية أبوراي، غرب كردفان`;
}
function descOf(e) {
  if (!e.documented) return `قرية ${e.name} من قرى إدارية أبوراي بمحلية غبيش، غرب كردفان. لا توجد بيانات موثقة عنها بعد، ويمكن لأهلها المساهمة في توثيقها.`;
  const g = e.guide || {}, r = e.record || {};
  const parts = [["water", "المياه"], ["education", "التعليم"], ["health", "الصحة"], ["market", "السوق"]].filter(([k]) => g[k] || r[k]).map(([, l]) => l);
  if (g.population || r.population) parts.push("عدد السكان");
  if (e.needs) parts.push("الاحتياجات");
  const list = parts.length > 1 ? parts.slice(0, -1).join("، ") + " و" + parts[parts.length - 1] : parts[0];
  const lead = e.isCenter ? `${e.name}، مركز إدارية أبوراي بمحلية غبيش، غرب كردفان` : `قرية ${e.name} من قرى إدارية أبوراي بمحلية غبيش، غرب كردفان`;
  return `${lead}: ${list}${e.photos.length ? "، وصور من " + (e.isCenter ? "المنطقة" : "القرية") : ""}. بيانات أولية قيد المراجعة.`;
}

function seoHead(e) {
  const title = titleOf(e), desc = descOf(e), url = urlOf(e);
  const img = e.photos[0] ? `${SITE}/${e.photos[0].og || e.photos[0].src}` : `${SITE}/brand-banner.jpg`;
  const imgAlt = e.photos[0] ? e.photos[0].cap : "هوية أبوراي: أرض الخير وناسها الطيبين";
  const place = {
    "@type": "Place",
    "@id": `${url}#place`,
    name: e.name,
    ...(e.name_en ? { alternateName: e.name_en } : {}),
    description: desc,
    url,
    containedInPlace: { "@id": `${SITE}/#place` },
    ...(e.photos[0] ? { image: img } : {})
  };
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebPage", "@id": url, url, name: title, description: desc, inLanguage: "ar", isPartOf: { "@id": `${SITE}/#website` }, about: { "@id": `${url}#place` } },
      place,
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "الرئيسية", item: `${SITE}/` },
        { "@type": "ListItem", position: 2, name: "القرى", item: `${SITE}/#villages` },
        { "@type": "ListItem", position: 3, name: e.name, item: url }
      ] }
    ]
  };
  return [
    `  <meta name="description" content="${esc(desc)}" />`,
    `  <link rel="canonical" href="${url}" />`,
    ...(e.documented ? [] : [`  <meta name="robots" content="noindex" />`]),
    `  <meta property="og:type" content="website" />`,
    `  <meta property="og:locale" content="ar_AR" />`,
    `  <meta property="og:locale:alternate" content="en_US" />`,
    `  <meta property="og:site_name" content="شباب إدارية أبوراي" />`,
    `  <meta property="og:url" content="${url}" />`,
    `  <meta property="og:title" content="${esc(title)}" />`,
    `  <meta property="og:description" content="${esc(desc)}" />`,
    `  <meta property="og:image" content="${img}" />`,
    `  <meta property="og:image:alt" content="${esc(imgAlt)}" />`,
    `  <meta name="twitter:card" content="summary_large_image" />`,
    `  <meta name="twitter:title" content="${esc(title)}" />`,
    `  <meta name="twitter:description" content="${esc(desc)}" />`,
    `  <meta name="twitter:image" content="${img}" />`,
    `  <title>${esc(title)}</title>`,
    `  <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`
  ].join("\n");
}

/* ---------- محتوى الصفحة (نفس منطق village.html الحالي، مكتوب في HTML) ---------- */
const statusOf = text => {
  const t = String(text || "");
  if (!t || /^غير (معروف|مذكور)/.test(t)) return { k: "mid", l: "غير مذكور" };
  if (/لا يوجد|غير متوفر|لا توجد|انعدام|متوقف/.test(t)) return { k: "no", l: "غير متوفر" };
  if (/تحتاج|شحيح|جزئي|سيئ|تقدير|متقطع/.test(t)) return { k: "mid", l: "يحتاج متابعة" };
  return { k: "ok", l: "متوفر" };
};
const reliabilityClass = text => /عالية/.test(String(text || "")) ? "ok" : /ضعيفة/.test(String(text || "")) ? "no" : "mid";
const asBadge = st => ({ k: st.k === "good" ? "ok" : st.k === "bad" ? "no" : "mid", l: st.label });

function crumbsAndHead(e) {
  const kicker = e.isCenter ? "غرب كردفان · مركز إدارية أبوراي" : "غرب كردفان · إدارية أبوراي";
  const badge = e.record?.reliability ? `<span class="badge ${reliabilityClass(e.record.reliability)}">موثوقية: ${esc(e.record.reliability)}</span>` : "";
  return `      <nav class="crumbs" aria-label="مسار التنقل"><a href="index.html">الرئيسية</a> › <a href="index.html#villages">القرى</a> › <b>${esc(e.name)}</b></nav>
      <div class="vp-head"><div><p class="section-kicker">${kicker}</p><h1>${esc(e.name)}</h1></div>${badge}</div>`;
}

function ctaBlock(e) {
  return `      <div class="vp-cta">
        <h2>من أهل ${esc(e.name)}؟</h2>
        <p>صحّح معلومة أو أضف صورة، فمعلومتك تبني ذاكرة القرية.</p>
        <div class="row"><a class="gold" href="form.html">صحّح معلومة ↗</a><a class="line" href="https://wa.me/249912469556" target="_blank" rel="noopener">أرسل صورة عبر واتساب ↗</a></div>
      </div>`;
}

function navBlock(e) {
  if (e.isCenter) return "";
  const list = entries.filter(x => !x.isCenter);
  const i = list.findIndex(x => x.slug === e.slug);
  const prev = list[i - 1], next = list[i + 1];
  return `      <div class="vp-nav">${prev ? `<a href="${fileOf(prev)}">→ ${esc(prev.name)}</a>` : `<span>→ أول القائمة</span>`}${next ? `<a href="${fileOf(next)}">${esc(next.name)} ←</a>` : `<span>آخر القائمة ←</span>`}</div>`;
}

function mainDocumented(e) {
  const g = e.guide, r = e.record;
  const popOf = g?.population || (r?.population && !/^غير/.test(r.population) ? r.population : "غير مذكور");
  const pop = (g && (g.population || g.families)) ? [popOf, g.families].filter(Boolean).join(" — ") : (r?.population || "غير مذكور");
  const numType = r?.numbersType ? ` (${r.numbersType})` : "";
  const facts = [
    ["السكان" + numType, pop],
    ["يوم السوق", r?.market || g?.market || "غير مذكور"],
    ["الشيخ / المسؤول", g?.sheikh || r?.sheikh || "غير مذكور"],
    ["آخر تحديث", r?.updated || "—"]
  ].map(([l, v]) => `<div><span>${esc(l)}</span><b>${esc(v)}</b></div>`).join("");

  const PH = ["الدونكي", "السوق", "المدرسة", "الطريق"];
  const gal = e.photos.map(p => `<button type="button" class="g-item" aria-label="تكبير: ${esc(p.cap)}"><img src="${esc(p.src)}" alt="${esc(p.cap)}" width="${p.width}" height="${p.height}" loading="lazy" /><figcaption>${esc(p.cap)}</figcaption></button>`).join("")
    + Array.from({ length: Math.max(0, 4 - e.photos.length) }, (_, i) => `<div class="g-ph">بانتظار الصورة<span>${PH[i] || "صورة"}</span></div>`).join("");
  const galNote = e.photos.length
    ? `${e.photos.length} صور حتى الآن، وبقية الأماكن بانتظار صور أهل القرية. اضغط على أي صورة لتكبيرها.`
    : "لا توجد صور بعد. أرسل صور قريتك عبر واتساب أو الاستمارة لتُضاف هنا بعد المراجعة.";

  const popNarrative = (g && (g.population || g.families)) ? [g.population, g.families].filter(Boolean).join(" — ") : "";
  const famLine = (r?.families && !/^غير/.test(r.families) && !(g && g.families)) ? "عدد الأسر: " + r.families : "";
  const cards = [
    { title: "المياه والطرق", rec: r?.water, gd: g?.water, kind: "water" },
    { title: "التعليم", rec: r?.education, gd: g?.education, kind: "education" },
    { title: "الصحة", rec: r?.health, gd: g?.health, kind: "health" },
    { title: "الشرطة والأمن", rec: r?.police, gd: "", kind: "" },
    { title: "السوق", rec: r?.market, gd: g?.market, kind: "market" },
    { title: "السكان", rec: r?.population, gd: [popNarrative, famLine].filter(Boolean).join(" — "), kind: "population" }
  ].map(({ title, rec, gd, kind }) => {
    let st;
    if (kind === "population") st = { k: reliabilityClass(r?.reliability), l: r?.numbersType || "تقديري" };
    else if (kind && rec) st = asBadge(AbuRay.classify[kind](rec));
    else if (kind === "market" && gd) st = asBadge(AbuRay.classify.market(gd));
    else st = statusOf(rec || gd);
    const body = (rec ? `<p class="rec">${esc(rec)}</p>` : "") + (gd ? `<p class="gd">${esc(gd)}</p>` : "") + (!rec && !gd ? `<p>لم ترد معلومات كافية في الاستمارات</p>` : "");
    return `<div class="svc"><div class="svc-top"><h3>${title}</h3><span class="badge ${st.k}">${esc(st.l)}</span></div>${body}</div>`;
  }).join("");

  const history = g?.history ? `      <section class="vp-sec"><h2>نبذة عن القرية</h2><p class="vp-about">${esc(g.history)}</p></section>\n` : "";

  let needsSec = `      <section class="vp-sec"><h2>احتياجات القرية</h2>`;
  if (e.needs) {
    needsSec += `<div class="svc-grid">` + AbuRay.NEED_DOMAINS.filter(d => e.needs[d.id]).map(d => `<div class="svc"><div class="svc-top"><h3>${d.name}</h3></div><p>${esc(e.needs[d.id].text)}</p></div>`).join("") + `</div>`;
    if (e.needs.other) needsSec += `<p class="gal-note">${esc(e.needs.other)}</p>`;
    needsSec += `<p class="gal-note">كما ذكرها من عبّأوا الاستمارات، وهي غير معتمدة رسمياً.</p><p class="gal-note"><a class="text-link" href="donations.html#needs">لسدّ احتياجات القرى: التبرعات والمبادرات ←</a></p>`;
  } else {
    needsSec += `<p class="gal-note">لم تذكر الاستمارات احتياجات محددة لهذه القرية بعد.</p>`;
  }
  needsSec += `</section>\n`;

  const explain = [
    r ? "السطر الأول في كل بطاقة أعلاه من السجل المختصر، وتحته تفاصيل الاستمارات." : "",
    "الأرقام المتعارضة محفوظة كما وردت، ولا يُعد أي رقم مرجعاً رسمياً قبل اعتماده."
  ].filter(Boolean).join(" ");

  return `${crumbsAndHead(e)}
      <div class="vp-facts">${facts}</div>
${history}      <section class="vp-sec"><h2>معرض <span>القرية.</span></h2><div class="gal">${gal}</div><p class="gal-note">${galNote}</p></section>
      <section class="vp-sec"><h2>الخدمات والمرافق</h2><div class="svc-grid">${cards}</div></section>
${needsSec}      <div class="vp-two">
        <div class="vp-note"><h2>كيف نقرأ هذه البيانات</h2><p>${explain}</p><p style="margin-top:12px"><a class="text-link" href="dashboard.html#table">قارن مع بقية القرى في لوحة المؤشرات ←</a></p></div>
${ctaBlock(e)}
      </div>
${navBlock(e)}`;
}

function mainEmpty(e) {
  return `${crumbsAndHead(e)}
      <section class="vp-sec"><h2>لا توجد بيانات موثقة بعد</h2><p class="vp-about">هذه القرية من قرى إدارية أبوراي الـ${villages.length} بمحلية غبيش في ولاية غرب كردفان. لم تصل بعدُ بيانات موثقة عن خدماتها وسكانها، ولذلك لا نعرض عنها أي أرقام أو أوصاف.</p></section>
      <div class="vp-two">
        <div class="vp-note"><h2>ساعد في توثيق القرية</h2><p>إن كنت من أهل القرية أو تعرف عنها، عبّئ استمارة التوثيق. تُراجع المعلومات قبل نشرها هنا.</p><p style="margin-top:12px"><a class="text-link" href="form.html">افتح استمارة التوثيق ←</a></p></div>
${ctaBlock(e)}
      </div>
${navBlock(e)}`;
}

/* ---------- التوليد ---------- */
const STYLE_EXTRA = `  <style>.vp-about{margin:0;font-size:15px;line-height:2.1;color:var(--ink);max-width:820px}</style>`;
const outputs = new Map();
for (const e of entries) {
  const main = e.documented ? mainDocumented(e) : mainEmpty(e);
  let html = TEMPLATE.replace("{{SEO_HEAD}}", seoHead(e) + "\n" + STYLE_EXTRA).replace("{{MAIN}}", main);
  html = html.replace(/^<!doctype html>\n/i, m => m + "<!-- مولّدة تلقائياً من data/villages.json عبر scripts/build-villages.mjs. لا تعدّلها يدوياً. -->\n");
  if (/\{\{|\bundefined\b|\bnull\b/.test(html)) { console.error("نص غير متوقع في " + fileOf(e)); process.exit(1); }
  outputs.set(fileOf(e), html);
}

/* village.html: الرابط القديم village.html?v=<الاسم> ينتقل فوراً إلى صفحة القرية الجديدة، مع الحفاظ على ?lang،
   وnoindex، وcanonical يشير إلى الصفحة الجديدة. الاسم المجهول أو الغائب يعرض قائمة كل القرى. */
const normName = v => String(v ?? "").replace(/[\u064B-\u0670\u065F\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, "").toLowerCase();
const redirectMap = {};
entries.forEach(e => { redirectMap[normName(e.name)] = e.slug; redirectMap[e.slug] = e.slug; });
if (Object.keys(redirectMap).length !== entries.length * 2) { console.error("تعارض في أسماء القرى بعد التوحيد"); process.exit(1); }
const legacyList = entries.map(e => `<li><a href="${fileOf(e)}">${esc(e.name)}</a>${e.isCenter ? " <small>مركز الإدارية</small>" : ""}</li>`).join("\n          ");
const legacy = `<!doctype html>
<!-- مولّدة تلقائياً بواسطة scripts/build-villages.mjs: تحويل الروابط القديمة village.html?v=… إلى صفحات القرى. لا تعدّلها يدوياً. -->
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex" />
  <link rel="canonical" href="${SITE}/" />
  <title>قرى إدارية أبوراي | شباب إدارية أبوراي</title>
  <script>
    (function () {
      var M = ${JSON.stringify(redirectMap)};
      function norm(v) { return String(v == null ? "" : v).replace(/[\\u064B-\\u0670\\u065F\\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\\s+/g, "").toLowerCase(); }
      var q = new URLSearchParams(location.search), v = q.get("v") || "", s = v && M[norm(v)];
      if (s) {
        var f = ["village", s].join("-") + ".html";
        var c = document.querySelector('link[rel="canonical"]'); if (c) c.href = "${SITE}/" + f;
        var lang = q.get("lang"), u = f + (lang === "en" || lang === "ar" ? "?lang=" + lang : "") + location.hash;
        location.replace(u);
      } else if (v) {
        document.documentElement.setAttribute("data-unknown-village", v);
      }
    })();
  </script>
  <link rel="icon" type="image/jpeg" href="brand-logo.jpg" />
  <link rel="stylesheet" href="styles.css" />
  <style>.legacy-list{columns:3 180px;padding:0;margin:18px 0 0;list-style:none;line-height:2.4}.legacy-list a{color:var(--green);font-weight:700}.legacy-list small{color:var(--muted)}</style>
  <script src="i18n-dict.js"></script>
  <script src="i18n.js"></script>
  <script>(function(){try{var t=localStorage.getItem("aburay-theme");if(t!=="dark"&&t!=="light"){t=window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.setAttribute("data-theme",t)}catch(e){}})();</script>
  <script src="theme.js" defer></script>
</head>
<body>
  <div class="page-shell" id="top">
    <header class="site-header">
      <div class="brand-bar">
        <a class="brand" href="index.html" aria-label="العودة إلى الموقع الرئيسي"><img src="brand-logo.jpg" alt="شعار أبوراي" /><span><strong>شباب إدارية أبوراي</strong><small>أبوراي .. تجمعنا</small></span></a>
        <a class="header-join" href="index.html#villages">دليل القرى <span>↗</span></a>
      </div>
    </header>
    <main class="content-section">
      <h1 style="font:800 clamp(32px,5vw,48px)/1.3 Cairo;color:var(--green);margin:0 0 10px">قرى إدارية أبوراي</h1>
      <p id="legacyMsg" style="color:var(--muted);line-height:2">اختر قريتك من القائمة:</p>
      <ul class="legacy-list">
          ${legacyList}
      </ul>
    </main>
  </div>
  <script>
    (function () {
      var v = document.documentElement.getAttribute("data-unknown-village");
      if (v) document.getElementById("legacyMsg").textContent = "لم نجد قرية باسم «" + v + "».";
    })();
  </script>
</body>
</html>
`;
outputs.set("village.html", legacy);

/* خريطة الموقع: تُستبدل الكتلة بين العلامتين فقط، وكل رابط آخر يبقى كما هو حرفياً */
const ddmmyyyy = s => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(s || "").trim()); return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : null; };
const START = "  <!-- villages:start (مولّدة بواسطة scripts/build-villages.mjs) -->", END = "  <!-- villages:end -->";
const block = [START, ...entries.filter(e => e.documented).map(e => `  <url>
    <loc>${urlOf(e)}</loc>
    <lastmod>${ddmmyyyy(e.record?.updated) || db.meta?.lastEdited || "2026-12-22"}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.6</priority>
  </url>`), END].join("\n");
let sitemap = read("sitemap.xml");
if (sitemap.includes(START)) sitemap = sitemap.replace(new RegExp(START.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[\\s\\S]*?" + END.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), block);
else sitemap = sitemap.replace("</urlset>", block + "\n</urlset>");
outputs.set("sitemap.xml", sitemap);

/* ---------- كتابة أو فحص ---------- */
const check = process.argv.includes("--check");
const stray = readdirSync(ROOT).filter(f => /^village-.+\.html$/.test(f) && !outputs.has(f));
let bad = stray.map(f => `ملف قديم لا يقابله أي سجل: ${f}`);
for (const [f, html] of outputs) {
  if (check) { if (!existsSync(join(ROOT, f)) || readFileSync(join(ROOT, f), "utf8") !== html) bad.push(`غير محدّث: ${f}`); }
  else writeFileSync(join(ROOT, f), html);
}
const n = entries.length, idx = entries.filter(e => e.documented).length;
if (bad.length) { console.error(bad.join("\n") + "\n\nشغّل: node scripts/build-villages.mjs ثم ارفع الملفات الناتجة."); process.exit(1); }
console.log(`${check ? "تم الفحص" : "تم التوليد"}: ${n} صفحة (${idx} مفهرسة، ${n - idx} noindex) وخريطة الموقع.`);
