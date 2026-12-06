"use strict";
const fs = require("node:fs");
const path = require("node:path");
const dir = __dirname;
const tables = fs.readFileSync(path.join(dir, "catalog-audit.txt"), "utf8")
  .split("\n").filter(line => line.startsWith("{"))
  .map(line => JSON.parse(line)).filter(row => row.table);
const otherTables = fs.readFileSync(path.join(dir, "other-schemas-audit.jsonl"), "utf8")
  .split("\n").filter(Boolean).map(line => JSON.parse(line));
const header = `# مصفوفة جداول قاعدة الاختبار

جرد لجميع جداول \`public\` الـ${tables.length} وليس لجميع مخططات Supabase الداخلية. تشمل جداول مستخدمين وجداول إدارية أو أنظمة؛ إدراج الجدول لا يعني أن API يدعم عملياته. السياسات الفعلية وأعمدتها وأدوارها وتعبيراتها في [بيانات الكتالوج](./catalog-audit.txt)، والاستعلام في [SQL](./catalog-audit.sql). تفعيل RLS أو وجود سياسة لا يثبت سلوكاً.

الجدول يميز PostgreSQL عن API. يشير \`PASS*\` إلى نطاق المهام في [النتائج الفعلية](./rls-results.json) فقط: العمليات المفصلة في التقرير؛ حذف المهام في API غير مدعوم. جميع الخانات الأخرى \`NOT_TESTED\` في هذه الجولة، حتى إن وجدت أدلة من جولات سابقة. لم تختبر أي خانة انتهـاءً طبيعياً. العمودان لا يدعيان شمول جميع الحالات.

| الجدول | RLS / forced | أسماء السياسات وأوامرها | سلوك PostgreSQL A/B وanon | سلوك API A/B وبدون جلسة |
|---|---|---|---|---|
`;
const rows = tables.map(t => {
  const policies = t.policies.map(p => `\`${p.name}\` (${p.command})`).join("، ") || "لا توجد";
  const pg = t.table === "tasks" ? "PASS* للنطاق الموضح" : "NOT_TESTED";
  const api = t.table === "tasks" ? "PASS* للنطاق المدعوم؛ DELETE غير مدعوم" : "NOT_TESTED";
  return `| \`${t.table}\` | ${t.rls ? "نعم" : "لا"} / ${t.force_rls ? "نعم" : "لا"} | ${policies} | ${pg} | ${api} |`;
});
fs.writeFileSync(path.join(dir, "table-isolation-matrix.md"), header + rows.join("\n") + "\n");
console.log(`Wrote ${tables.length} table rows`);
const otherHeader = `# جرد بقية المخططات

${otherTables.length} جدولاً خارج \`public\`، بما فيها جداول Auth وStorage والمخططات الداخلية.
الأعمدة والأدوار وتعبيرات السياسات في [البيانات الخام](./other-schemas-audit.jsonl) و[الاستعلام](./other-schemas-audit.sql).
هذه بيانات كتالوج فقط؛ لم تُقرأ سجلات المستخدمين أو قيم الأسرار. لم يُختبر العزل السلوكي لهذه الجداول في هذه الجولة.

| المخطط | الجدول | RLS / forced | أسماء السياسات وأوامرها | PostgreSQL | API |
|---|---|---|---|---|---|
`;
const otherRows = otherTables.map(t => {
  const policies = t.policies.map(p => `\`${p.name}\` (${p.command})`).join("، ") || "لا توجد";
  return `| \`${t.schema}\` | \`${t.table}\` | ${t.rls ? "نعم" : "لا"} / ${t.force_rls ? "نعم" : "لا"} | ${policies} | NOT_TESTED | NOT_TESTED |`;
});
fs.writeFileSync(path.join(dir, "other-schemas-matrix.md"), otherHeader + otherRows.join("\n") + "\n");
console.log(`Wrote ${otherTables.length} other-schema rows`);
