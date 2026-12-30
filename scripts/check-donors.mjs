// يتحقق أن كل متبرع في data/initiatives.json له اسم إنجليزي (donor_en)
// بلا حروف عربية، حتى لا يظهر اسم عربي في النسخة الإنجليزية من صفحة التبرعات.
// قراءة فقط: لا يكتب ولا ينشر شيئاً. شغّله قبل كل نشر:
//   node scripts/check-donors.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(readFileSync(join(root, "data", "initiatives.json"), "utf8"));
const arabic = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

const problems = [];
let count = 0;
for (const [k, item] of (data.initiatives || []).entries()) {
  const log = (item.donations && item.donations.log) || [];
  log.forEach((x, i) => {
    count++;
    const where = `initiatives[${k}] donor ${i + 1} (${x.donor || "?"})`;
    const en = typeof x.donor_en === "string" ? x.donor_en.trim() : "";
    if (!x.donor || !String(x.donor).trim()) problems.push(`${where}: missing Arabic name (donor)`);
    if (!en) problems.push(`${where}: missing English name (donor_en)`);
    else if (arabic.test(en)) problems.push(`${where}: English name has Arabic letters: ${en}`);
    if (!Number.isFinite(x.amount) || x.amount <= 0) problems.push(`${where}: amount is not a positive number`);
  });
}

if (problems.length) {
  console.error(`Donor check failed: ${problems.length} problem(s)`);
  for (const p of problems) console.error(" - " + p);
  process.exit(1);
}
console.log(`Donor check passed: ${count} donors, each with an English name.`);
// ملخص لكل مبادرة على حدة (من قائمتها وحدها، لا جمع بين المبادرات)
for (const [k, item] of (data.initiatives || []).entries()) {
  const log = (item.donations && item.donations.log) || [];
  const total = log.reduce((s, x) => s + (Number.isFinite(x.amount) ? x.amount : 0), 0);
  console.log(` - ${item.id || "initiatives[" + k + "]"}: ${log.length} donors, total ${total.toLocaleString("en-US")}`);
}
