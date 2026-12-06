# مراجعة نواقص مِحوَر — تقرير إكمال

## 1. العادات والمهام
- التنقل الأساسي في `index.html` يحتوي تبويبين مستقلين: `المهام` و`العادات`.
- `app.js` يربط `tasks` و`habits` كشاشتين مستقلتين، مع alias لـ `activities -> tasks` للتوافق.
- `frontend/task-slice.js` يدعم `surface` مستقلاً (tasks/habits) وتحميل بيانات منفصل.

## 2. الإعدادات
- `settingsView()` يجمع المظهر/اللغة/الحساب والسجلات/الإنجازات/الخصوصية/البيانات/النسخ الاحتياطي.
- الإعدادات لا تحذف وظائف قائمة؛ هي مركز روابط direct.

## 3. رحلتي
- فترات اليوم/الأسبوع/الشهر/السنة محفوظة.
- تمت إضافة مؤشرات بصرية (hero metrics) لليوم دون تغيير منطق/بيانات/تقدم.
- CSS period metrics مضاف.

## 4. الاشتراكات والمشتريات
- `organizer.js/css` محفوظة.
- تمت تحسينات CSS (panel/summary/tabs/section) دون دفع فعلي.

## 5. المظهر
- auto حسب الوقت المحلي: 06:00–17:59 نهاري، 18:00–05:59 ليلي.
- manual choice persists.
- اختبار VM: auto boundaries + manual dark passed.

## 6. سلامة القرص/Git
- `git fsck --full`: no corrupt/missing objects (only dangling blobs).
- `GIT-INVENTORY.md` created.
- No commit/push/merge/DB changes.

## 7. الاختبارات
- Real server data: not available in this environment; no real DB touched.
- Browser temporary state: task-slice/app-routing tests.
- Static/build: `npm run build` passed; `npm test` 418 pass, 14 skip.
- Syntax: `node --check app.js`, `node --check frontend/task-slice.js` passed.
- `git diff --check` passed.

## Screenshots
- Desktop: `screenshot-desktop-dev.png`
- Mobile: `screenshot-mobile-dev.png`

## 8. تصميم تبويبي المهام والعادات — إعادة بناء

### 8.1 العادات (Habit Tracker مميز)
- بنية مستقلة: hero stats (مكتملة/سلسلة/أفضل/إنجاز)، شريط أيام الأسبوع، شبكة check-in للعادات، recurring board، تحليل 30 يوماً.
- بطاقات عادات مستقلة (habit-checkin-card) مع 7-day dots وstreak chip وprogress ring.
- تفاصيل العادة/سلسلة/تقويم/سجل/رسم بياني (habit-ui.js) محفوظة.
- إضافة/تعديل/أرشفة/استعادة محفوظة.

### 8.2 المهام (Task Manager مميز)
- بنية مستقلة: hero stats (مكتملة/متأخرة/قادمة/حمل)، قائمة مجمّعة حسب التاريخ، بطاقات مهام (activity-task-row) مع priority swatch/estimate/status.
- فلترة أرشفة، تعديل/إنجاز/أرشفة محفوظة.
- تحليل توزيع الأولويات + سجل زمني + بداية اليوم + سجلات أخرى.

### 8.3 الأهداف (مستقل)
- تبويب الأهداف (paths) لم يُغيَّر؛ بنية بطاقات المسارات (grid tiles) مستقلة.

### 8.4 الاختلافات البنيوية
- الأهداف: grid tiles ( interest/skills/projects/practices/achievements ).
- المهام: hero ring + grouped task list by date + priority analysis.
- العادات: hero ring + week strip + habit check-in grid + recurring board + 30-day comparison.

### Screenshots side-by-side
![Goals](screenshot-goals-dev.png)
![Tasks](screenshot-tasks-dev.png)
![Habits](screenshot-habits-dev.png)

## 9. التحقق
- `npm test`: 418 pass, 14 skip.
- `npm run build`: passed.
- `node --check app.js`, `node --check paths-lab.js`, `node --check frontend/task-slice.js`: passed.
- `git diff --check`: passed.
- No commit/push/merge/DB changes.

## 10. إعادة بناء العادات (Habit Tracker) بالاعتماد على الفيديو المرجعي

### what was extracted from the video
- استخرجت 89 إطاراً (كل 3 ثوانٍ) من `/Volumes/SSD1/محور-تصميم/habits.MP4` (267s، 60fps، 1206×2622).
- شاشات: Today (header "All"/"Today" + week strip + blue habit cards + floating +), Habit Detail (ring + badges + quick complete + memo + stat), New Habit (categories + custom), Custom Habit (goal period/value/unit/task days/time range/reminders/memo/chart type/term), Goal Value keypad, Unit picker, Stats (monthly calendar + monthly rate ring + best streak/perfect days/habits done/daily avg + done-today list), Memo bottom sheet (date + emoji + disable memo), Group, Settings/profile/widget/tab bar.

### what was distilled / dropped
- تم اختزال التصميم إلى: شاشة رئيسية (عادات اليوم، نسبة، سلسلة) + تنقّل زمني (أسبوع + تقويم) + بطاقة عادة (اسم، رمز، تقدم، حالة) + إضافة/تعديل + تفاصيل (سجل، تقويم، إحصاءات) + تحليل (أسبوعي/شهري + مقارنة).
- تم إسقاط: widgets, groups/invite, tab-bar customization, theme settings (already in Mihwar), camera/AR.

### structural differences now
- الأهداف (paths): grid tiles (interest/skills/projects/practices/achievements) — unchanged.
- المهام (tasks): hero ring + grouped task list by date + priority analysis.
- العادات (habits): clean "All"/"Today" header + week strip (pink selected) + blue habit cards (icon+name+streak+progress) + floating + button + detail dialog (ring+stats+calendar+log+chart+memo textarea).

### memo support
- أضفت حقل memo إلى سجل العادة (habit-engine.record + habitNormalize) وحفظه في localStorage. حقل textarea في dialog التسجيل.

### tests
- `npm test`: 418 pass, 14 skip, 0 fail.
- `npm run build`: passed.
- `node --check`: habit-ui.js, habit-engine.js, paths-lab.js, frontend/task-slice.js passed.
- `git diff --check`: passed.
- No commit/push/merge/DB changes.

## 11. Session 2 — إغلاق نواقص العادات

- توحيد التصميم: station-habit cards (journey habits) now use blue gradient matching recurring habit cards (immersive-journey.css).
- Memo: dedicated "ملاحظة" section in habit detail dialog (textarea + save button) separated from record form; record form no longer carries memo (preserves existing memo on amount/status edits).
- bestStreak: now returns Math.max(best, currentStreak) to guarantee best >= current.
- Persistence test: memo saved via dedicated section persisted to localStorage and survived page reload (verified in dev browser).
- Tests: 418 pass, 0 fail; node --check OK; git diff --check OK.
- Screenshots: screenshot-habits-mobile-v2.png, screenshot-habits-desktop-v2.png.
