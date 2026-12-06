# EXECUTION-PLAN — Mihwar Dedicated Day (2026-12-05)

المنسّق: Agent 0 · النطاق **Mihwer فقط**: `/Volumes/SSD1/sarh-site (1)/Mihwer-Sarh`.

## 1. الحالة قبل البدء (Baseline)
- Git: `work/mihwar-completion` @ `14b3aa7`؛ 52 modified + 261 untracked + 12366 ignored — كلها محمية.
- Docker: stack `mihwer-personal` و`mihwer-isolated-test` يعملان؛ 4190 كان متوقفاً بمهلة أداة سابقة (ليس فشلاً).
- أدلة سابقة صالحة: auth-config 200، RLS سلوكي، تسجيل دخول + رحلة + إعادة تحميل (`evidence/mihwer-session-verified.jpeg`). لا تُعَد هذه الاختبارات إلا بعد تغيير ذي صلة.

## 2. المراحل
| المرحلة | النشاط | المالك |
|---|---|---|
| A Baseline | فحص Git/الخدمات/النقطة السابقة | Agent 0 ✅ |
| B Parallel Audits | ستة تقارير مستقلة (انظر AGENT-ASSIGNMENTS) | Agents 1–6 |
| C Implementation | إصلاحات على ملفات مستقلة بعد مراجعة التقارير | Agent 0 + مالك الملف |
| D Integration | تشغيل API حقيقي + اختبارات تكامل | Agent 0 |
| E Browser Verification | متصفح مرئي + 390/768/1440 + Console/Network | Agent 0 + Agent 5 مراجعة |
| F Final Audit | مراجعة الوكلاء بعد التكامل ثم اختبار مستقل | Agents 1–6 + Agent 0 |

## 3. قواعد منع التعارض
- كل وكيل يقرأ فقط ويكتب تقريره المخصص.
- لا وكيل يعديل كوداً في مرحلة التدقيق.
- بعد التدقيق، يحدد المنسّق مالكاً واحداً لكل ملف قبل أي تعديل.
- لا git write متوازٍ؛ لا force push؛ لا دمج إلى main.

## 4. بوابات
لا تنفيذ إصلاح قبل: (1) اكتمال تقرير النطاق، (2) تحديد السبب بالأدلة، (3) اختبار قبل/بعد، (4) حفظ نقطة استئناف.

## 5. الحدود
لا Supabase سحابي، لا Vercel Production، لا أسرار، لا بيانات حقيقية، لا Wayl/مدفوعات، لا تعديل مشاريع أخرى.
