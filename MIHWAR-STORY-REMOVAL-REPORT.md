# تقرير إزالة تجربة الحكاية — 30 نوفمبر 2026

## القرار والنطاق

أزيلت تجربة الترحيب والتهيئة القصصية نهائياً من مسار المنتج، وعاد الدخول إلى مشهد الطريق الأصلي. لم تُحذف المصادقة أو إعدادات الحساب ذات الفائدة أو بيانات المستخدم التاريخية. لم تُسقط أعمدة أو جداول ولم تُعدل الترحيلات التاريخية.

## ما تغير

| التغيير | الملفات |
|---|---|
| إزالة ربط المتحكم، الاستئناف التلقائي، معالجات العرض والإرسال، وحالة الانتظار من شريحة التطبيق | `frontend/task-slice.js`, `frontend/task-slice.test.cjs` |
| استبدال مقدمة القصة ببوابة حساب عادية، مع إبقاء التسجيل والتحقق والدخول واستعادة الحساب | `frontend/auth.js`, `frontend/auth.test.cjs`, `auth.css` |
| إضافة مسار إعدادات الحساب وربط زر إعداد الصلاة به بدلاً من القصة | `app.js`, `index.html`, `frontend/app-routing.test.cjs`, `frontend/daily-live-prayer.js` |
| إبقاء الاسم وتفضيلات الصلاة والنوم قابلة للتعديل عبر مورد التفضيلات الحالي | `frontend/module-records.js`, `frontend/module-records.test.cjs` |
| تحديث تجهيز الأصول الثابتة وإثبات سلوك ملكية API | `scripts/prepare-static-assets.cjs`, `api/backend.test.cjs` |
| ترحيل أمامي لا يهيئ حالة قصة للحسابات الجديدة | `supabase/migrations/20261130100000_disable_story_onboarding.sql` |
| تحديث اختبارات provisioning والتفضيلات دون حذف التاريخ | `supabase/tests/mihwar_auth_profile_provisioning.test.sql`, `supabase/tests/mihwar_user_preferences.test.sql` |

## الملفات المحذوفة

- `frontend/story-onboarding.js`
- `frontend/story-onboarding.test.cjs`
- `supabase/tests/mihwar_story_new_account.test.sql`
- `supabase/tests/mihwar_story_onboarding.test.sql`
- `supabase/tests/mihwar_story_prayer_settings.test.sql`
- `supabase/tests/mihwar_story_sleep_preferences.test.sql`
- `supabase/tests/mihwar_story_welcome_pending.test.sql`

لم يُحذف اعتماد من `package.json`؛ لم يثبت وجود اعتماد مخصص للحكاية. لا يمكن إزالة تبعيات CSS أو HTML أوسع دون دليل أنها غير مستخدمة من بقية المنتج.

## البيانات والترحيلات

- الترحيلات التاريخية `20261127130000` إلى `20261127170000` محفوظة كما هي.
- يحتفظ مخطط `user_preferences` بالحقول التاريخية وبما فيها `story_step`؛ لا إسقاط ولا تحديث جماعي للصفوف ولا حذف بيانات.
- يظل `story_display_name` وأوقات النوم والصلاة متاحاً كإعدادات حساب عادية.
- الترحيل الجديد أمامي فقط ويعدل provisioning للحسابات المستقبلية كي ينشئ تفضيلات افتراضية دون علامة قصة.
- لم يُطبق أي ترحيل على قاعدة محلية أو مستضافة في هذه الجولة. قبل التحقق، راجع كل ملفات الترحيل المعلقة على قاعدة اختبار محلية معزولة؛ لا تطبق تاريخياً ملفات الحكاية منفردة على مخطط مجهول.

## التحقق

- `node --test api/backend.test.cjs frontend/auth.test.cjs frontend/daily-live-prayer.test.cjs frontend/live-prayer-service.test.cjs frontend/task-slice.test.cjs frontend/app-routing.test.cjs frontend/module-records.test.cjs`
- النتيجة: **150 ناجحاً، 0 فاشل، 0 متجاوز**.
- نجحت المجموعة الكاملة `npm test`: **348 اختباراً، 334 ناجحاً، 0 فاشل، 14 متجاوزاً**. جميع المتجاوزة تعتمد على تكامل محلي مع Supabase ولا تُعد نجاحاً.
- نجح `npm run build` و`npm run check:backend` و`git diff --check`.
- فُتحت `index.html` محلياً في المتصفح؛ أظهرت واجهة الطريق/اليوم وصرحت بأن البيانات مؤقتة ولا توجد جلسة حساب. هذا دليل واجهة محلية فقط، وليس اختبار تسجيل أو حفظ.
- لم تُنفذ اختبارات PostgreSQL أو RLS أو Auth حقيقية. لا Docker أو اتصال Supabase مستضاف أو نشر أو commit/push.

## الحالة والقيود

**إزالة مسار الحكاية في الشيفرة: منفذة حسب التعديلات والاختبارات المستهدفة.**  
**سلامة الحسابات القديمة والجديدة على قاعدة حقيقية: غير مثبتة (PARTIAL).**  
**المنتج ككل: PARTIAL.**

القيود الباقية هي تطبيق الترحيل واختباره محلياً عند توفر البيئة، وإعادة تشغيل كامل الاختبارات والبناء، ثم فحص رحلة تسجيل حقيقية وحفظ/استعادة وعزل حسابين. يحظر استخدام بيئة مستضافة أو Docker لهذا التحقق ضمن نطاق المهمة.
