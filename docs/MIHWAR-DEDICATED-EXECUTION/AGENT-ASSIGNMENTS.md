# AGENT-ASSIGNMENTS — Mihwar Parallel Execution

| الوكيل | الدور | الملف/النطاق المملوك | التقرير | حالة الإطلاق |
|---|---|---|---|---|
| 0 | Principal Orchestrator | تنسيق فقط، لا ملفات مصدر | EXECUTION-PLAN.md, RESUME-POINT.md, IMPLEMENTATION-REPORT.md, TEST-RESULTS.md, FINAL-REPORT.md | نشط |
| 1 | Architecture & Code Audit | قراءة بنية/وحدات/بناء | ARCHITECTURE-AUDIT.md | أُطلق |
| 2 | Backend & API | api/**, scripts/local-personal-server.cjs (قراءة) | BACKEND-AUDIT.md | أُطلق |
| 3 | Auth & Sessions | frontend/auth.js, api/_lib/identity.js, api/v1/auth-config.js (قراءة) | AUTH-SESSION-AUDIT.md | أُطلق |
| 4 | Database & RLS | supabase/**, Docker local stacks (قراءة فقط) | DATABASE-RLS-AUDIT.md | أُطلق |
| 5 | Frontend & UX | index.html, *.css, root JS, frontend/** (قراءة) | FRONTEND-UX-AUDIT.md | أُطلق |
| 6 | Quality/Security | *.test.cjs, supabase/tests/**, أمان عام (قراءة) | QUALITY-AUDIT.md | أُطلق |

قواعد: لا وكيل يعدّل ملف وكيل آخر؛ لا تعديل مصدر في مرحلة التدقيق؛ كل تقرير مستقل؛ المنسّق وحده يقرر الماك بعد المراجعة.
