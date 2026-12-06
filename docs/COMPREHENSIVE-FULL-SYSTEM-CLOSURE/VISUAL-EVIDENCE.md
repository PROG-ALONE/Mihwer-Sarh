# الأدلة البصرية

## جولة القبول: قبل الترجمة وبعدها

**PASS** لعناوين الحساب وزر الخروج ورسالة نجاح الدخول في الحالات الاثنتي عشرة المختبرة: `390×844` و`768×1024` و`1440×900`، بالعربية والإنجليزية، والفاتح والداكن. قبل الإصلاح كانت عبارات الحساب عربية في الوضع الإنجليزي؛ بعده ظهرت `Account` و`Sign out` ورسالة النجاح الإنجليزية، مع بقاء البريد. لا يشمل ذلك كل رسائل أخطاء المزود.

قبل وبعد، طابقت `innerWidth` و`innerHeight` الأبعاد المطلوبة، و`clientWidth = scrollWidth`، و`visualViewport.scale = 1`، ولم تتداخل مستطيلات الشريط والرأس والطريق وإشعار الوقت، وكان مركز زر الخروج قابلاً للنقر. [قياسات قبل](./acceptance-evidence/before/visual.json)، [قياسات بعد](./acceptance-evidence/visual-fixed.json).

الصور النهائية:

- عربي داكن: [هاتف](./acceptance-evidence/fixed-ar-dark-phone.png)، [لوحي](./acceptance-evidence/fixed-ar-dark-tablet.png)، [كمبيوتر](./acceptance-evidence/fixed-ar-dark-desktop.png).
- عربي فاتح: [هاتف](./acceptance-evidence/fixed-ar-light-phone.png)، [لوحي](./acceptance-evidence/fixed-ar-light-tablet.png)، [كمبيوتر](./acceptance-evidence/fixed-ar-light-desktop.png).
- إنجليزي داكن: [هاتف](./acceptance-evidence/fixed-en-dark-phone.png)، [لوحي](./acceptance-evidence/fixed-en-dark-tablet.png)، [كمبيوتر](./acceptance-evidence/fixed-en-dark-desktop.png).
- إنجليزي فاتح: [هاتف](./acceptance-evidence/fixed-en-light-phone.png)، [لوحي](./acceptance-evidence/fixed-en-light-tablet.png)، [كمبيوتر](./acceptance-evidence/fixed-en-light-desktop.png).

للمقارنة: [هاتف إنجليزي قبل الإصلاح](./acceptance-evidence/before/fixed-en-dark-phone.png)، وبقية صور ما قبل الإصلاح في مجلد `acceptance-evidence/before`. تبقى الشاشات الأخرى والإتاحة الشاملة **NOT_TESTED**.

## سجل الجولة السابقة

## النتائج الأحدث بعد الإصلاح

**PASS للنطاق المختبر فقط:** في متصفح Chrome مستقل، قيس الطريق بعد استقرار العرض في 12 حالة: ثلاث مساحات، لغتان، وسمتان. في كل حالة تطابق `innerWidth` و`innerHeight` مع المطلوب، وتساوى `documentElement.clientWidth` و`documentElement.scrollWidth`، وكانت `visualViewport.scale = 1`. لم تتداخل مستطيلات شريط الحساب مع الرأس أو الطريق أو إشعار الوقت، وكان مركز زر الخروج يستقبل النقر. [القياسات الكاملة](./defect-evidence/visual-fixed.json).

مثال الهاتف العربي الداكن: الرأس ينتهي عند `58.5px`، والشريط من `72px` إلى `253.5px`، والطريق يبدأ عند `302px`. نُقر زر الخروج فعلياً بعد العودة للطريق كما هو مسجل في [اختبار الطريق](./defect-evidence/journey-postfix.json). استخدم الاختبار بريداً تجريبياً طويلاً؛ لا يثبت ذلك كافة أحجام الشاشات أو كل أطوال المحتوى.

- عربي داكن: [هاتف](./defect-evidence/fixed-ar-dark-phone.png)، [لوحي](./defect-evidence/fixed-ar-dark-tablet.png)، [كمبيوتر](./defect-evidence/fixed-ar-dark-desktop.png).
- عربي فاتح: [هاتف](./defect-evidence/fixed-ar-light-phone.png)، [لوحي](./defect-evidence/fixed-ar-light-tablet.png)، [كمبيوتر](./defect-evidence/fixed-ar-light-desktop.png).
- إنجليزي داكن: [هاتف](./defect-evidence/fixed-en-dark-phone.png)، [لوحي](./defect-evidence/fixed-en-dark-tablet.png)، [كمبيوتر](./defect-evidence/fixed-en-dark-desktop.png).
- إنجليزي فاتح: [هاتف](./defect-evidence/fixed-en-light-phone.png)، [لوحي](./defect-evidence/fixed-en-light-tablet.png)، [كمبيوتر](./defect-evidence/fixed-en-light-desktop.png).

**FAIL للترجمة الكاملة:** بقي نص الحساب والخروج بالعربية في الواجهة الإنجليزية. **NOT_TESTED** لبقية الصفحات ولوحة المفاتيح وجميع الشاشات القصيرة. الصور تثبت المظهر فقط؛ أدلة الحفظ المستقل في [التحقق من العوائق](./FINAL-BLOCKER-VERIFICATION.md). ملفات `baseline-*` توثق ما قبل الإصلاح، ولا تمثل ملفات التجارب الأخرى الإصلاح المعتمد.

## سجل الجولة السابقة — تاريخي

الوصف التالي سبق إصلاح التداخل؛ لا يمثل حالة المصفوفة الأحدث أعلاه.

التُقطت صور فعلية لواجهة الطريق بحساب تجريبي فقط في بيئة `mihwer-isolated-test`. لم تُصوَّر بيانات المستخدم الشخصية. طلبنا ثلاث مساحات: هاتف `390×844`، لوحي `768×1024`، سطح مكتب `1440×900`، مع العربية والإنجليزية والسمتين الفاتحة والداكنة.

## الملفات

- العربية الداكنة: [هاتف](./evidence/day-ar-phone.png)، [لوحي](./evidence/day-ar-tablet.png)، [سطح مكتب](./evidence/day-ar-desktop.png).
- العربية الفاتحة: [هاتف](./evidence/day-ar-light-phone.png)، [لوحي](./evidence/day-ar-light-tablet.png)، [سطح مكتب](./evidence/day-ar-light-desktop.png).
- الإنجليزية الفاتحة: [هاتف](./evidence/day-en-light-phone.png)، [لوحي](./evidence/day-en-light-tablet.png)، [سطح مكتب](./evidence/day-en-light-desktop.png).
- الإنجليزية الداكنة: [هاتف](./evidence/day-en-dark-phone.png)، [لوحي](./evidence/day-en-dark-tablet.png)، [سطح مكتب](./evidence/day-en-dark-desktop.png).
- [شاشة المهام بعد انتظار](./evidence/tasks-ar-phone-settled.png).

## نتيجة المراجعة

**PARTIAL، وليس PASS لاستجابة الواجهة.** أظهرت الصور الطريق، وكانت بعض الحواف والعناصر مقصوصة أو متراكبة. عند طلب viewport عرض `390` ثم الانتظار، أعاد المتصفح عرض `593`؛ تبدو أبعاد واجهة المتصفح المتكاملة متغيرة من المضيف، فلا يمكن الجزم بأن كل صورة تمثل المقاس المذكور أو نسبة التكبير المقصودة. يجب إعادة التصوير باستخدام متصفح اختبار يثبت viewport والجهاز فعلياً، ثم فحص كل الصفحات والتفاعل ولوحة المفاتيح.

الصور لا تثبت الحفظ؛ أُثبتت المهمة والفجر باستعلام مستقل كما هو مبين في [نتائج إعادة الاختبار](./RE-TEST-RESULTS.md).
