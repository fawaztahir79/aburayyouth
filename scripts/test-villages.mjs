// فحوص صفحات القرى المولّدة. قراءة فقط. node scripts/test-villages.mjs
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://abu-ray.com";
const db = JSON.parse(readFileSync(join(ROOT, "data/villages.json"), "utf8"));
const all = [...db.villages, ...db.centers];
const fails = [];
const fail = (f, m) => fails.push(`${f}: ${m}`);
const decode = s => s.replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const norm = s => decode(s).replace(/\s+/g, " ").trim();

// الحقول الداخلية التي يجب ألا تظهر أبداً
const PRIVATE = [];
all.forEach(v => {
  ["fieldNotes", "reviewNotes", "reviewStatus"].forEach(k => { const t = v.record?.[k]; if (t && String(t).trim().length > 8) PRIVATE.push([k, String(t).trim()]); });
  const t = v.guide?.review; if (t && t.trim().length > 8) PRIVATE.push(["guide.review", t.trim()]);
});
const SITE_PHONE = "249912469556";

const files = readdirSync(ROOT).filter(f => /^village-.+\.html$/.test(f));
if (files.length !== all.length) fail("*", `عدد الصفحات ${files.length} لا يساوي عدد السجلات ${all.length}`);
const titles = new Map(), descs = new Map();
const sitemap = readFileSync(join(ROOT, "sitemap.xml"), "utf8");
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);

for (const v of all) {
  const f = `village-${v.slug}.html`;
  if (!existsSync(join(ROOT, f))) { fail(f, "غير موجودة"); continue; }
  const s = readFileSync(join(ROOT, f), "utf8");
  const one = (re, what) => { const m = [...s.matchAll(re)]; if (m.length !== 1) fail(f, `${what}: ${m.length} بدل 1`); return m[0]?.[1]; };
  const title = one(/<title>([^<]*)<\/title>/g, "title");
  const desc = one(/<meta name="description" content="([^"]*)"/g, "description");
  const canon = one(/<link rel="canonical" href="([^"]*)"/g, "canonical");
  const ogurl = one(/<meta property="og:url" content="([^"]*)"/g, "og:url");
  const ogimg = one(/<meta property="og:image" content="([^"]*)"/g, "og:image");
  const url = `${SITE}/${f}`;
  if (canon !== url) fail(f, `canonical ${canon}`);
  if (ogurl !== url) fail(f, `og:url ${ogurl}`);
  if (!/^https:\/\/abu-ray\.com\/\S+\.(jpg|jpeg|png|webp)$/.test(ogimg || "")) fail(f, `og:image ليس رابطاً مطلقاً: ${ogimg}`);
  else if (!existsSync(join(ROOT, ogimg.replace(SITE + "/", "")))) fail(f, `صورة og غير موجودة ${ogimg}`);
  if (!desc || desc.length < 50 || desc.length > 300) fail(f, `طول الوصف ${desc?.length}`);
  if (titles.has(title)) fail(f, `عنوان مكرر مع ${titles.get(title)}`); titles.set(title, f);
  if (descs.has(desc)) fail(f, `وصف مكرر مع ${descs.get(desc)}`); descs.set(desc, f);
  // البيانات المنظمة
  const ld = one(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, "JSON-LD");
  try { const j = JSON.parse(ld); const types = j["@graph"].map(x => x["@type"]); ["WebPage", "Place", "BreadcrumbList"].forEach(t => { if (!types.includes(t)) fail(f, `JSON-LD بلا ${t}`); }); }
  catch (e) { fail(f, "JSON-LD غير صالح"); }
  // فهرسة
  const g = v.guide || {}, r = v.record || {};
  const svc = ["water", "education", "health", "market"].filter(k => g[k] || r[k]).length;
  const documented = svc >= 2, noindex = /<meta name="robots" content="noindex"/.test(s);
  if (documented === noindex) fail(f, documented ? "موثقة لكنها noindex" : "غير موثقة لكنها قابلة للفهرسة");
  if (documented !== locs.includes(url)) fail(f, documented ? "غائبة عن خريطة الموقع" : "موجودة في خريطة الموقع وهي noindex");
  // محتوى بلا جافاسكربت
  const body = s.split("<body>")[1].replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "");
  const text = norm(body.replace(/<[^>]+>/g, " "));
  const h1 = one(/<h1>([^<]*)<\/h1>/g, "h1"); if (decode(h1 || "") !== v.name) fail(f, `h1 ${h1}`);
  if (documented) {
    const expect = [g.history, r.water || g.water, r.education || g.education, r.health || g.health].filter(Boolean);
    expect.forEach(t => { if (!text.includes(norm(String(t)))) fail(f, `نص غير موجود في HTML: ${String(t).slice(0, 40)}`); });
    ["water", "education", "health"].forEach(k => { const t = v.needs?.[k]?.text; if (t && !text.includes(norm(t))) fail(f, `احتياج غير موجود: ${k}`); });
  } else if (!text.includes("لا توجد بيانات موثقة بعد") || !/href="form\.html"/.test(body)) fail(f, "صفحة بلا بيانات بلا النص الصريح أو رابط الاستمارة");
  // خصوصية
  PRIVATE.forEach(([k, t]) => { if (s.includes(t) || text.includes(norm(t))) fail(f, `حقل داخلي منشور: ${k}`); });
  if (/fieldNotes|reviewNotes|reviewStatus/.test(s)) fail(f, "اسم حقل داخلي في الصفحة");
  ((text + " " + [...s.matchAll(/content="([^"]*)"/g)].map(m => m[1]).join(" ")).match(/\+?\d[\d\s-]{8,}\d/g) || []).filter(n => n.replace(/\D/g, "") !== SITE_PHONE && !/^\d{4}-\d{2}-\d{2}/.test(n)).forEach(n => fail(f, `رقم يشبه الهاتف: ${n}`));
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(body)) fail(f, "بريد إلكتروني في الصفحة");
  if (/\bundefined\b|\bnull\b|\{\{/.test(s)) fail(f, "نص undefined/null/قالب");
  // الروابط الداخلية
  for (const m of s.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const u = m[1];
    if (/^(https?:|mailto:|tel:|#)/.test(u)) continue;
    const p = u.split(/[?#]/)[0];
    if (p && !existsSync(join(ROOT, p))) fail(f, `رابط مكسور: ${u}`);
  }
}
// القالب لا يُفهرس، ولا تتسرب علاماته إلى الصفحات
const tpl = readFileSync(join(ROOT, "templates/village.html"), "utf8");
if (!/<meta name="robots" content="noindex, nofollow" data-template-only \/>/.test(tpl)) fail("templates/village.html", "القالب بلا noindex");
files.forEach(f => { if (readFileSync(join(ROOT, f), "utf8").includes("data-template-only")) fail(f, "علامة القالب في صفحة مولّدة"); });
if (sitemap.includes("templates/")) fail("sitemap.xml", "القالب في خريطة الموقع");
// روابط القرى في الصفحات الأخرى: كل رابط ثابت في الرئيسية يشير إلى ملف موجود، والصفحات التي تبني الروابط بجافاسكربت تستخدم slug
const home = readFileSync(join(ROOT, "index.html"), "utf8");
for (const m of home.matchAll(/href="([^"]+)"/g)) {
  const u = m[1]; if (/^(https?:|mailto:|tel:|#)/.test(u)) continue;
  const p = u.split(/[?#]/)[0]; if (p && !existsSync(join(ROOT, p))) fail("index.html", `رابط مكسور: ${u}`);
}
if (/href="village\.html\?v=/.test(home)) fail("index.html", "رابط قديم village.html?v=");
all.forEach(v => { if (!home.includes(`href="village-${v.slug}.html"`) && !v.isCenter && db.villages.includes(v)) fail("index.html", `لا رابط لقرية ${v.name}`); });
[["app.js", /"village-" \+ village\.slug \+ "\.html"/], ["dashboard.html", /"village-" \+ SLUGS\[name\] \+ "\.html"/], ["donations.html", /"village-" \+ it\.slug \+ "\.html"/]]
  .forEach(([f, re]) => { if (!re.test(readFileSync(join(ROOT, f), "utf8"))) fail(f, "روابط القرى لا تستخدم slug"); });
// الرابط القديم village.html?v=: يُشغَّل سكربت التحويل في بيئة معزولة لكل اسم وكل صيغة
{
  const { runInNewContext } = await import("node:vm");
  const legacy = readFileSync(join(ROOT, "village.html"), "utf8");
  if (!/<meta name="robots" content="noindex" \/>/.test(legacy)) fail("village.html", "بلا noindex");
  const code = legacy.match(/<script>\s*\(function \(\) \{\s*var M = [\s\S]*?<\/script>/)?.[0].replace(/<\/?script>/g, "");
  if (!code) fail("village.html", "سكربت التحويل غير موجود");
  const run = search => {
    const out = { to: null, canon: null, unknown: null };
    const link = { set href(v) { out.canon = v; } };
    runInNewContext(code, {
      URLSearchParams, location: { search, hash: "#x", replace: u => { out.to = u; } },
      document: { querySelector: () => link, documentElement: { setAttribute: (k, v) => { out.unknown = v; } } }
    });
    return out;
  };
  const variants = n => [n, n.replace(/ا/g, "أ"), n.replace(/ه$/, "ة").replace(/ة$/, "ه"), n.replace(/ي$/, "ى"), " " + n + " "];
  for (const v of all) {
    for (const form of variants(v.name)) {
      for (const [q, lang] of [[`?v=${encodeURIComponent(form)}`, ""], [`?v=${encodeURIComponent(form)}&lang=en`, "?lang=en"], [`?v=${form.replace(/ /g, "+")}`, ""]]) {
        const r = run(q);
        const want = `village-${v.slug}.html${lang}#x`;
        if (r.to !== want) fail("village.html", `${q} -> ${r.to} بدل ${want}`);
        if (r.canon !== `${SITE}/village-${v.slug}.html`) fail("village.html", `canonical خاطئ لـ ${v.name}`);
      }
    }
    if (!legacy.includes(`href="village-${v.slug}.html"`)) fail("village.html", `القائمة بلا ${v.name}`);
  }
  const u = run("?v=" + encodeURIComponent("قرية غير موجودة"));
  if (u.to || u.unknown !== "قرية غير موجودة") fail("village.html", "الاسم المجهول لم يعرض القائمة");
  const m = run("");
  if (m.to || m.unknown) fail("village.html", "الرابط بلا اسم لم يعرض القائمة");
  if (!/لم نجد قرية باسم/.test(legacy) || !/class="legacy-list"/.test(legacy)) fail("village.html", "رسالة أو قائمة الاسم المجهول غير موجودة");
}
// لا رابط village- فارغ: كل رابط داخلي لصفحة قرية في كل صفحات الموقع يحمل slug معروفاً ويشير إلى ملف موجود،
// ولا يحتوي أي ملف على عنوان مطلق ينتهي بـ village- دون slug، ولا يحتوي سكربت التحويل على "village-" نصاً
const SLUG_SET = new Set(all.map(v => v.slug));
const htmlFiles = [...readdirSync(ROOT).filter(f => f.endsWith(".html")), ...readdirSync(join(ROOT, "en")).filter(f => f.endsWith(".html")).map(f => "en/" + f)];
let villageLinks = 0;
for (const f of htmlFiles) {
  const html = readFileSync(join(ROOT, f), "utf8");
  for (const m of html.matchAll(/href="((?:\.\.\/)?village-[^"?#]*)/g)) {
    villageLinks++;
    const slug = m[1].replace(/^(\.\.\/)?village-/, "").replace(/\.html$/, "");
    if (!slug || !m[1].endsWith(".html") || !SLUG_SET.has(slug)) fail(f, `رابط قرية غير صالح: ${m[1]}`);
  }
}
for (const f of [...htmlFiles, ...readdirSync(ROOT).filter(f => f.endsWith(".js"))]) {
  if (/abu-ray\.com\/village-(?![a-z0-9])/.test(readFileSync(join(ROOT, f), "utf8"))) fail(f, "عنوان مطلق ينتهي بـ village- دون slug");
}
if (/["'`]village-["'`]/.test(readFileSync(join(ROOT, "village.html"), "utf8"))) fail("village.html", "نص village- مكشوف في سكربت التحويل");
// خريطة الموقع
if (!/^<\?xml[\s\S]*<urlset[\s\S]*<\/urlset>\s*$/.test(sitemap)) fail("sitemap.xml", "بنية غير صالحة");
if (new Set(locs).size !== locs.length) fail("sitemap.xml", "روابط مكررة");
locs.forEach(u => { const p = u.replace(SITE + "/", "") || "index.html"; if (!existsSync(join(ROOT, p))) fail("sitemap.xml", `رابط لملف غير موجود: ${u}`); });

if (fails.length) { console.error(fails.join("\n")); console.error(`\n${fails.length} خطأ`); process.exit(1); }
console.log(`نجحت كل الفحوص: ${files.length} صفحة، ${locs.length} رابطاً في خريطة الموقع، ${villageLinks} رابط قرية داخلي في ${htmlFiles.length} ملفاً.`);
