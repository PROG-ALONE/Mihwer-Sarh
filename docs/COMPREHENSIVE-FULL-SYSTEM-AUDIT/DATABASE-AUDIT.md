# تدقيق قاعدة البيانات

## البيئة المعزولة التي فُحصت

معرّف Supabase: `mihwer-isolated-test`، منفذ API `54331`، ومنفذ PostgreSQL `54332`. وسم الحاوية والشبكة يطابق المشروع المعزول. سجل الترحيلات يحتوي 20 إصداراً، ومجلد المصدر يحتوي 20 ملف ترحيل.

## لقطة المخطط والسياسات

استعلام قراءة فقط على مخطط `public`:

```sql
BEGIN READ ONLY;
SELECT count(*) FROM pg_class c
JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='public' AND c.relkind='r';
SELECT relname, relrowsecurity, relforcerowsecurity
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='public' AND c.relkind='r';
SELECT schemaname, tablename, policyname, cmd
FROM pg_policies WHERE schemaname='public';
COMMIT;
```

النتيجة: 54 جدولاً، RLS مفعّل على 54، وFORCE RLS على 53. عدّ القيود: 192 CHECK، و110 FK، و54 PK، و50 UNIQUE. السياسة حسب الأمر: DELETE 26، INSERT 40، SELECT 45، UPDATE 30.

الجداول التسعة التي لها RLS بلا سياسة: `activation_codes`, `activation_redemptions`, `admin_audit_events`, `discount_code_uses`, `discount_codes`, `idempotency_keys`, `notification_outbox`, `sarh_identity_links`, `user_access`. لم تظهر منح مباشرة لهذه الجداول إلى `anon` أو`authenticated` أو`PUBLIC` في استعلام المنح؛ وهذا فحص metadata لا اختبار شامل لكل دور/وظيفة.

## الاختبارات

- `npm run test:db`: **14 ملفاً، 213 اختبار pgTAP، PASS** على المشروع المعزول.
- `npm run test:api:local`: **13/13 PASS** على Auth/PostgREST الحقيقيين، مع حسابي اختبار منفصلين.
- لم تُجر عمليات CRUD على كل جدول؛ الاختبارات تركز على السياسات والموارد والوظائف المدعومة.
- لم تُجر استعادة backup أو restart للمكدس أثناء التدقيق.

## قاعدة الاستخدام الشخصي

قراءة فقط من `mihwer-personal`: 20 ترحيلاً، حساب Auth واحد، صف مهمة واحد، وصف عبادة واحد. لم تُقرأ محتويات الصفوف ولم تنفذ أي كتابة أو حذف في هذه القاعدة. وجود الصف لا يثبت مصدره أو دورة عمله.

## الحكم

**PARTIAL** — المخطط وRLS موصوفان على القاعدة المعزولة، واختبارات pgTAP نجحت. التحقق اليدوي لجميع الأعمدة والعلاقات والأدوار وCRUD واسترجاع النسخة لم يكتمل.
