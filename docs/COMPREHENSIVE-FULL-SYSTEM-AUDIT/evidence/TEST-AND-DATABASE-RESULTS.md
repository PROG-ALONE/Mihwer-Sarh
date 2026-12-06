# أدلة التشغيل والقاعدة

التشغيل: 1 ديسمبر 2026، الفرع `work/mihwar-completion`. لا تحتوي هذه الملخصات أي مفاتيح أو tokens.

```text
npm test
tests 379
pass 365
fail 0
skipped 14
```

```text
npm run test:db
Files=14, Tests=213
All tests successful.
Result: PASS
```

```text
npm run test:api:local
backend: tests 5, pass 5, fail 0, skipped 0
repository integration: tests 8, pass 8, fail 0, skipped 0
```

```text
npm run build                         exit 0
npm run check:backend                 exit 0
git diff --check                      exit 0
```

استعلامات قراءة فقط:

```text
project=mihwer-isolated-test
migrations=20
public_tables=54 | rls=54 | forced=53 | without_policy=9
constraints: CHECK=192, FK=110, PK=54, UNIQUE=50
policy commands: DELETE=26, INSERT=40, SELECT=45, UPDATE=30
```

```text
project=mihwer-personal
migrations=20
auth_users=1
tasks=1
prayer_records=1
```

لم تُعرض محتويات صفوف قاعدة المستخدم الشخصية. لم تُجر كتابة أو حذف عليها.
