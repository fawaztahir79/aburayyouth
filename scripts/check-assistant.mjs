// حارس مواكبة مساعد «اسأل أبوراي»: يتحقق أن المساعد يعرف كل مبادرة في data/initiatives.json
// بمعرّفها الثابت، وأن أسئلة الحساب/التبرع تقرأ حساباتها من البيانات لا من نص ثابت.
// قراءة فقط: لا يكتب ولا ينشر شيئاً. شغّله قبل كل نشر:
//   node scripts/check-assistant.mjs
// إن فشل فلا تنشر، وراجع فواز. لا تعطّل الفحص ولا تتجاوزه.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const data = JSON.parse(read("data/initiatives.json"));
const sandbox = { window: {} };
vm.runInNewContext(read("abu-ray-assistant-content.js"), sandbox, { filename: "abu-ray-assistant-content.js" });
const C = sandbox.window.ABURAY_ASSISTANT_CONTENT;
const assistantJs = read("abu-ray-assistant.js");

const arabic = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const PLACEHOLDERS = new Set(["raised", "goal", "pct", "count", "bank", "account", "holder"]);
const ACCOUNT_PH = ["bank", "account", "holder"];
const ACTIONS = new Set(["page", "wa", "group", "donations", "share", "villages", "form", "abutama", "fb"]);
const problems = [];
const fail = (m) => problems.push(m);

if (!C || !Array.isArray(C.topics) || !C.ar || !C.en) {
  console.error("Assistant check failed: abu-ray-assistant-content.js has no topics/ar/en");
  process.exit(1);
}

const initiatives = Array.isArray(data.initiatives) ? data.initiatives : [];
const byId = new Map(initiatives.map((it, i) => [it && it.id, { it, i }]));
const topicKeys = new Set(C.topics.map((t) => t.key));

// النصوص: جمع كل نص في اللغتين مع موضعه
const textsOf = (lang, key, qid) => {
  const T = C[lang] && C[lang].topics && C[lang].topics[key];
  if (!T) return null;
  if (!qid) return T;
  return T.q && T.q[qid];
};
const parasText = (q) => (q && Array.isArray(q.paras) ? q.paras.map((p) => (typeof p === "string" ? p : p.fig || p.note || "")) : []);
const placeholdersIn = (s) => [...s.matchAll(/\{([a-z]+)\}/g)].map((m) => m[1]);

// 1) كل مبادرة في البيانات لها موضوع بمعرّفها، ورابطها #init-N يطابق موضعها
initiatives.forEach((it, i) => {
  if (!it || !it.id) { fail(`initiatives[${i}]: missing id`); return; }
  const topic = C.topics.find((t) => t.initiative === it.id);
  if (!topic) { fail(`initiative "${it.id}" has no topic in the assistant`); return; }
  if (!Array.isArray(topic.questions) || !topic.questions.length) fail(`topic "${topic.key}" has no questions`);
  const expected = "init-" + (i + 1);
  if (topic.anchor !== expected) fail(`initiative "${it.id}" is at position ${i + 1} (${expected}) but its published link is #${topic.anchor}: initiative order changed, review with Fawaz before publishing`);
});

// 2) كل موضوع وسؤال سليم في اللغتين
for (const t of C.topics) {
  const entry = t.initiative ? byId.get(t.initiative) : null;
  if (t.initiative && !entry) fail(`topic "${t.key}" points to initiative "${t.initiative}" which is not in data/initiatives.json`);
  const it = entry && entry.it;
  const hasGoal = it && it.donations && Number(it.donations.goal) > 0;
  for (const lang of ["ar", "en"]) {
    const T = textsOf(lang, t.key);
    if (!T || !T.label) fail(`topic "${t.key}": missing ${lang} label`);
  }
  for (const q of t.questions || []) {
    const where = `${t.key}/${q.id}`;
    if (q.goto && !topicKeys.has(q.goto)) fail(`${where}: goto "${q.goto}" is not a topic`);
    for (const a of q.actions || []) {
      const [kind, label] = a.split(":");
      if (!ACTIONS.has(kind)) fail(`${where}: unknown action "${a}"`);
      if (["page", "group", "share"].includes(kind) && !t.initiative) fail(`${where}: action "${kind}" needs an initiative topic`);
      if (kind === "group") {
        if (!label || !C.ar.ui[label] || !C.en.ui[label]) fail(`${where}: group button label "${label}" missing in ar/en ui`);
        if (it && !/^https:\/\/chat\.whatsapp\.com\//.test(it.whatsappGroup || "")) fail(`${where}: initiative "${it.id}" has no whatsappGroup link in the data`);
      }
    }
    let usesAccount = false;
    for (const lang of ["ar", "en"]) {
      const Q = textsOf(lang, t.key, q.id);
      if (!Q || !Q.label) { fail(`${where}: missing ${lang} text`); continue; }
      for (const s of parasText(Q)) {
        for (const ph of placeholdersIn(s)) {
          if (!PLACEHOLDERS.has(ph)) fail(`${where} (${lang}): unknown placeholder {${ph}}`);
          if (ACCOUNT_PH.includes(ph)) usesAccount = true;
          if (!t.initiative) fail(`${where} (${lang}): {${ph}} used in a topic without an initiative`);
          if (!hasGoal && (ph === "goal" || ph === "pct")) fail(`${where} (${lang}): {${ph}} used for an initiative with no money goal`);
        }
      }
    }
    // سؤال الحساب/التبرع: يقرأ حساباته من البيانات
    if (usesAccount && !q.accounts) fail(`${where}: mentions an account but does not read bankAccounts from the data (accounts: true)`);
    if (q.accounts) {
      if (!usesAccount) fail(`${where}: accounts question must name the account from the data ({bank} {account} {holder})`);
      if (it) {
        for (const key of ["bankAccounts", "bankAccounts_en"]) {
          const list = Array.isArray(it[key]) ? it[key].filter((a) => a && a.value) : [];
          if (!list.length) fail(`${where}: initiative "${it.id}" has no ${key} in the data`);
          else if (!list[0].holder || !list[0].bank) fail(`${where}: first ${key} entry of "${it.id}" lacks bank or holder`);
        }
      }
    }
  }
}

// 2ب) كل حساب في أي مبادرة له اسم صاحب حساب في اللغتين، حتى يتحقق المتبرع قبل التحويل
initiatives.forEach((it, i) => {
  for (const key of ["bankAccounts", "bankAccounts_en"]) {
    (Array.isArray(it && it[key]) ? it[key] : []).forEach((a, j) => {
      if (a && a.value && !(typeof a.holder === "string" && a.holder.trim())) fail(`initiative "${(it && it.id) || i}" ${key}[${j}] (${a.value}): missing account holder name`);
    });
  }
  if (it && Array.isArray(it.bankAccounts) && Array.isArray(it.bankAccounts_en) && it.bankAccounts.length !== it.bankAccounts_en.length) fail(`initiative "${it.id}": bankAccounts and bankAccounts_en have different lengths`);
});

// 3) لا أرقام ولا حسابات ولا روابط ثابتة في النصوص
const allStrings = [];
const walk = (v, path) => {
  if (typeof v === "string") allStrings.push([path, v]);
  else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
  else if (v && typeof v === "object") for (const k of Object.keys(v)) walk(v[k], path ? `${path}.${k}` : k);
};
walk({ ar: C.ar, en: C.en }, "");
const secrets = [];
for (const it of initiatives) {
  for (const key of ["bankAccounts", "bankAccounts_en"]) for (const a of it[key] || []) if (a && a.value) secrets.push(String(a.value));
  if (it.whatsappGroup) secrets.push(it.whatsappGroup);
}
for (const [path, s] of allStrings) {
  if (/https?:|wa\.me|chat\.whatsapp|www\./i.test(s)) fail(`${path}: link written into the text`);
  if (/[0-9\u0660-\u0669\u06F0-\u06F9]{3,}/.test(s)) fail(`${path}: number written into the text: ${s}`);
  for (const sec of secrets) if (s.includes(sec)) fail(`${path}: account number or group link from the data written into the text`);
  if (path.startsWith("en") && arabic.test(s)) fail(`${path}: Arabic letters in the English text`);
}
for (const sec of secrets) if (assistantJs.includes(sec)) fail(`abu-ray-assistant.js: account number or group link from the data written into the code`);

if (problems.length) {
  console.error(`Assistant check failed: ${problems.length} problem(s)`);
  for (const p of problems) console.error(" - " + p);
  process.exit(1);
}
console.log(`Assistant check passed: ${initiatives.length} initiatives, each with its own topic and data-driven accounts.`);
for (const t of C.topics) console.log(` - ${t.key}: ${t.questions.length} questions${t.initiative ? ` (${t.initiative}, #${t.anchor})` : ""}`);
