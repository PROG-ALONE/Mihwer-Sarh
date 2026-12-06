"use strict";
const recurringHabits=[];
globalThis.MihwerRecurringHabits=recurringHabits;
const habitStorageKey="mihwer.habits.v1";
let habitStorageFailed=false;
function habitNormalize(raw){
  try{MihwerHabitEngine.validate(raw);}catch{return null;}
  if(typeof raw.id!=="string"||!raw.id||!raw.records||typeof raw.records!=="object")return null;
  const records={};
  for(const [date,record] of Object.entries(raw.records)){
    if(!MihwerExtendedValidation.isDate(date)||!record||!["completed","incomplete","exempt"].includes(record.status))continue;
    const amount=record.status==="exempt"?null:Number(record.amount);
    if(record.status!=="exempt"&&!Number.isFinite(amount))continue;
    records[date]={status:record.status,amount};
    if(typeof record.memo==="string")records[date].memo=record.memo;
  }
  const revisions=Array.isArray(raw.revisions)?raw.revisions.filter(revision=>revision&&MihwerExtendedValidation.isDate(revision.effective)):[];
  return {...raw,records,revisions,archived:raw.archived===true};
}
function habitLoad(){
  try{
    const raw=localStorage.getItem(habitStorageKey);
    if(!raw)return [];
    const data=JSON.parse(raw);
    return Array.isArray(data)?data.map(habitNormalize).filter(Boolean).slice(0,300):[];
  }catch(error){console.error("Habit storage could not be read:",error);return [];}
}
function habitPersist(){
  try{localStorage.setItem(habitStorageKey,JSON.stringify(recurringHabits));habitStorageFailed=false;return true;}
  catch(error){console.error("Habit storage could not be written:",error);habitStorageFailed=true;return false;}
}
for(const habit of habitLoad())recurringHabits.push(habit);
const habitLabels={
  title:["متابعة اليوم","Daily check-in"], create:["إضافة عادة","Add habit"],
  name:["اسم العادة","Habit name"], path:["المسار","Path"], frequency:["التكرار","Frequency"], daily:["يومياً","Daily"], weekly:["أسبوعياً في الأيام المحددة","Weekly on selected days"],
  days:["أيام الأسبوع للتكرار الأسبوعي","Weekdays for weekly recurrence"], start:["تاريخ البداية","Start date"], end:["تاريخ النهاية الاختياري","Optional end date"], target:["الهدف","Target"], unit:["الوحدة","Unit"],
  save:["حفظ","Save"], undoRecord:["إلغاء تسجيل اليوم","Undo today's record"],   today:["تسجيل اليوم المختار","Record selected day"], quantity:["الكمية المنجزة","Amount achieved"], memo:["ملاحظة","Memo"], status:["الحالة","Status"], complete:["مكتملة","Completed"], incomplete:["غير مكتملة","Incomplete"], exempt:["مستثناة","Exempt"], unknown:["لم تسجل","Not recorded"], future:["يوم مستقبلي؛ لا يمكن تسجيله بعد","Future day; recording is unavailable"],
  scheduled:["مجدولة","Scheduled"], noSchedule:["غير مجدولة","Not scheduled"], error:["تعذر الحفظ. تحقق من الأيام والهدف والوحدة والكمية والتاريخ.","Could not save. Check the weekdays, target, unit, amount and date."],
  separate:["هذه العادات التجريبية منفصلة حالياً عن ملخص المهام والعادات أعلاه.","These experimental habits are currently separate from the task and habit summary above."],
  evidence:["المكتمل ÷ الأيام المسجلة المكتملة وغير المكتملة؛ الأيام المستثناة وغير المسجلة والمستقبلية مستبعدة.","Completed ÷ recorded completed and incomplete days; exempt, unrecorded and future days are excluded."],
  weeklySummary:["آخر ٧ أيام","Last 7 days"], monthlySummary:["آخر ٣٠ يوماً","Last 30 days"], noRate:["لا تكفي البيانات لحساب نسبة","Not enough data for a rate"], records:["مسجلة","recorded"], unrecorded:["غير مسجلة","unrecorded"],
  manage:["كل العادات المتكررة","All recurring habits"],
  otherHabits:["عادات غير مجدولة لهذا اليوم","Habits not scheduled for this day"],
  edit:["تعديل العادة","Edit habit"], editNote:["يبدأ التكرار والهدف والوحدة الجديدة غداً؛ تبقى الأيام السابقة واليوم وفق إعداداتها السابقة.","The new schedule, target and unit start tomorrow; today and earlier days keep their previous settings."],
  effective:["تسري التعديلات من","Changes take effect on"],
  recordOptions:["تعديل التسجيل","Adjust today's record"], historySettings:["السجل والإعدادات","History and settings"],
  quickRecord:["تسجيل الإنجاز","Mark complete"], recordedToday:["مكتملة اليوم","Completed today"],
  weekHabit:["العادات المتكررة المسجلة","Recurring habits recorded"], weekHabitNote:["العادات المتكررة: المكتملة من المسجلة المكتملة وغير المكتملة؛ غير المسجلة والمستثناة والمستقبل مستبعدة.","Recurring habits: completed out of recorded completed and incomplete; unrecorded, exempt and future days are excluded."],
  decrease:["تقليل الكمية","Decrease amount"], increase:["زيادة الكمية","Increase amount"],
  noneYet:["لا توجد عادة كمية بعد","No tracked habits yet"],
  emptyHint:["ابدأ بعادة واحدة صغيرة؛ ستظهر سلسلتك وأيامك هنا.","Start with one small habit; your streak and days will appear here."],
  archived:["العادات المؤرشفة","Archived habits"], archiveUndo:["أُرشفت العادة؛ احتُفظ بسجلها.","Habit archived; its history is preserved."], restore:["استعادة","Restore"],
  streak:["سلسلة","Streak"], bestStreak:["أفضل سلسلة","Best streak"], completions:["مرات الإكمال","Completions"], last30:["آخر ٣٠ يوماً","Last 30 days"],
  streakNote:["السلسلة تحتسب الأيام المجدولة المكتملة؛ لا تنكسر باليوم الحالي قبل نهايته أو بالأيام غير المجدولة، وتتوقف عند يوم مسجل غير مكتمل أو يوم سابق غير مسجل.","The streak counts completed scheduled days; it survives the current unfinished day and unscheduled days, and stops at a recorded incomplete or an earlier unrecorded day."],
  stats:["الإحصاءات","Statistics"], calendar:["التقويم الشهري","Monthly calendar"], log:["سجل الإنجازات","Achievement log"],
  noLog:["لا توجد إنجازات مسجلة بعد.","No recorded achievements yet."], chart:["الإنجاز الأسبوعي","Weekly completion"],
  noChart:["لا توجد بيانات كافية للرسم.","Not enough data for a chart."], prevMonth:["الشهر السابق","Previous month"], nextMonth:["الشهر التالي","Next month"],
  todayBtn:["اليوم","Today"], weekNav:["أيام الأسبوع","Week days"], savedLocal:["تُحفظ العادات على هذا الجهاز.","Habits are saved on this device."],
  storageError:["تعذر حفظ العادات على هذا الجهاز.","Could not save habits on this device."],
  unscheduledDay:["غير مجدولة","Not scheduled"], futureDay:["قادم","Upcoming"], recordedDay:["مسجل","Recorded"], exemptDay:["مستثناة","Exempt"]
};
const ht=key=>habitLabels[key][language==="ar"?0:1];
function habitDates(end,count) {
  const date=new Date(`${end}T12:00:00Z`);
  return Array.from({length:count},(_,i)=>{const d=new Date(date);d.setUTCDate(date.getUTCDate()-i);return d.toISOString().slice(0,10);});
}
function habitNextDay(date) {
  const next=new Date(`${date}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate()+1);
  return next.toISOString().slice(0,10);
}
function habitWeekdays(days=[]) {
  return Array.from({length:7},(_,i)=>{const date=new Date(Date.UTC(2026,10,15+i));return `<label><input type="checkbox" name="days" value="${i}" ${days.includes(i)?"checked":""}> ${esc(new Intl.DateTimeFormat(language==="ar"?"ar":"en",{weekday:"short",timeZone:"UTC"}).format(date))}</label>`;}).join("");
}
function habitWeekStrip(date) {
  const selected=new Date(`${date}T12:00:00Z`);
  selected.setUTCDate(selected.getUTCDate()-selected.getUTCDay());
  return `<nav class="habit-date-strip" aria-label="${ht("title")}">${Array.from({length:7},(_,index)=>{
    const day=new Date(selected);
    day.setUTCDate(selected.getUTCDate()+index);
    const value=day.toISOString().slice(0,10),locale=language==="ar"?"ar":"en";
    const weekday=new Intl.DateTimeFormat(locale,{weekday:"short",timeZone:"UTC"}).format(day);
    const number=new Intl.DateTimeFormat(locale,{day:"numeric",timeZone:"UTC"}).format(day);
    const label=new Intl.DateTimeFormat(locale,{weekday:"long",year:"numeric",month:"long",day:"numeric",timeZone:"UTC"}).format(day);
    return `<button type="button" class="habit-date ${value===date?"is-selected":""}" data-period-date="${value}" data-period-screen="activities" aria-label="${esc(label)}" aria-pressed="${value===date}"><span>${esc(weekday)}</span><strong>${esc(number)}</strong></button>`;
  }).join("")}</nav>`;
}
function habitMiniWeek(habit,today) {
  const dates=habitDates(today,7).reverse();
  let completed=0,recorded=0;
  const dots=dates.map(date=>{
    if(!MihwerHabitEngine.scheduled(habit,date))return `<span class="habit-mini-dot is-off" title="${esc(date)}"></span>`;
    const record=habit.records?.[date];
    if(!record)return `<span class="habit-mini-dot is-empty" title="${esc(date)}"></span>`;
    if(record.status==="exempt")return `<span class="habit-mini-dot is-exempt" title="${esc(date)}">–</span>`;
    recorded++;
    if(record.status==="completed")completed++;
    return `<span class="habit-mini-dot ${record.status==="completed"?"is-done":"is-missed"}" title="${esc(date)}">${record.status==="completed"?"✓":"−"}</span>`;
  }).join("");
  return `<span class="habit-mini-week" role="img" aria-label="${language==="ar"?`آخر ٧ أيام: ${completed} من ${recorded}`:`Last 7 days: ${completed} of ${recorded}`}">${dots}</span>`;
}
function habitShift(date,delta) {
  const value=new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate()+delta);
  return value.toISOString().slice(0,10);
}
function habitStreak(habit,today) {
  const isDate=globalThis.MihwerExtendedValidation?.isDate||(()=>false);
  if(!isDate(today))return 0;
  let date=habit.end&&habit.end<today?habit.end:today,streak=0;
  if(date<habit.start)return 0;
  for(let guard=0;guard<7400&&date>=habit.start;guard++){
    if(date>today)break;
    if(!MihwerHabitEngine.scheduled(habit,date)){date=habitShift(date,-1);continue;}
    const record=habit.records?.[date];
    if(record){
      if(record.status==="completed"){streak++;date=habitShift(date,-1);continue;}
      if(record.status==="incomplete")break;
      date=habitShift(date,-1);continue;
    }
    if(date===today){date=habitShift(date,-1);continue;}
    break;
  }
  return streak;
}
function habitBestStreak(habit,today) {
  const isDate=globalThis.MihwerExtendedValidation?.isDate||(()=>false);
  if(!isDate(today))return 0;
  const last=habit.end&&habit.end<today?habit.end:today;
  let date=habit.start,best=0,run=0;
  for(let guard=0;guard<20000&&date<=last;guard++){
    if(MihwerHabitEngine.scheduled(habit,date)){
      const status=habit.records?.[date]?.status;
      if(status==="completed"){run++;if(run>best)best=run;}
      else if(status==="incomplete")run=0;
      else if(status!=="exempt"&&date!==today)run=0;
    }
    date=habitShift(date,1);
  }
  return Math.max(best, habitStreak(habit, today));
}
function habitTotalCompleted(habit) {
  return Object.values(habit.records||{}).filter(record=>record.status==="completed").length;
}
let habitDetailId=null,habitCalendarMonth="",habitDetailTab="stat";
function habitShiftMonth(anchor,delta) {
  const [year,month]=anchor.split("-").map(Number);
  const value=new Date(Date.UTC(year,month-1+delta,1,12));
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth()+1).padStart(2,"0")}`;
}
function habitCalendar(habit,today) {
  const anchor=/^\d{4}-\d{2}$/.test(habitCalendarMonth)?habitCalendarMonth:selectedDate.slice(0,7);
  const [year,month]=anchor.split("-").map(Number);
  const first=new Date(Date.UTC(year,month-1,1,12));
  const totalDays=new Date(Date.UTC(year,month,0,12)).getUTCDate();
  const lead=first.getUTCDay(),locale=language==="ar"?"ar":"en";
  const monthLabel=new Intl.DateTimeFormat(locale,{month:"long",year:"numeric",timeZone:"UTC"}).format(first);
  const weekdayNames=Array.from({length:7},(_,index)=>new Intl.DateTimeFormat(locale,{weekday:"narrow",timeZone:"UTC"}).format(new Date(Date.UTC(2026,10,15+index))));
  const canNext=anchor<today.slice(0,7);
  const cells=Array.from({length:lead},()=>`<span class="habit-cal-blank" aria-hidden="true"></span>`);
  for(let day=1;day<=totalDays;day++){
    const date=`${year}-${String(month).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
    const label=new Intl.DateTimeFormat(locale,{weekday:"long",day:"numeric",month:"long",timeZone:"UTC"}).format(new Date(`${date}T12:00:00Z`));
    if(!MihwerHabitEngine.scheduled(habit,date)){
      cells.push(`<span class="habit-cal-day is-off" title="${esc(label)}" aria-label="${esc(label)} · ${esc(ht("unscheduledDay"))}">${day}</span>`);continue;
    }
    if(date>today){
      cells.push(`<span class="habit-cal-day is-future" title="${esc(label)}" aria-label="${esc(label)} · ${esc(ht("futureDay"))}">${day}</span>`);continue;
    }
    const record=habit.records?.[date];
    const status=record?.status==="completed"?"is-complete":record?.status==="incomplete"?"is-incomplete":record?.status==="exempt"?"is-exempt":"is-missing";
    const statusLabel=record?ht(record.status==="completed"?"complete":record.status==="incomplete"?"incomplete":"exempt"):ht("unknown");
    const amount=record&&record.status!=="exempt"?` · ${record.amount} ${MihwerHabitEngine.definitionAt(habit,date).unit}`:"";
    cells.push(`<button type="button" class="habit-cal-day ${status}${date===selectedDate?" is-selected":""}${date===today?" is-today":""}" data-habit-day="${date}" data-habit-day-id="${esc(habit.id)}" aria-label="${esc(label)} · ${esc(statusLabel)}${esc(amount)}" aria-pressed="${date===selectedDate}">${day}</button>`);
  }
  return `<section class="habit-calendar" aria-label="${esc(ht("calendar"))}">
    <header class="habit-calendar-head"><button type="button" class="habit-cal-nav" data-habit-month-nav="${esc(habit.id)}" data-habit-month="-1" aria-label="${esc(ht("prevMonth"))}">‹</button><strong>${esc(monthLabel)}</strong><button type="button" class="habit-cal-nav" data-habit-month-nav="${esc(habit.id)}" data-habit-month="1" aria-label="${esc(ht("nextMonth"))}" ${canNext?"":"disabled"}>›</button></header>
    <div class="habit-calendar-weekdays">${weekdayNames.map(name=>`<span>${esc(name)}</span>`).join("")}</div>
    <div class="habit-calendar-grid">${cells.join("")}</div>
    <p class="habit-calendar-legend"><span class="is-complete"></span>${ht("complete")}<span class="is-incomplete"></span>${ht("incomplete")}<span class="is-exempt"></span>${ht("exempt")}<span class="is-missing"></span>${ht("unknown")}</p>
  </section>`;
}
function habitLog(habit,today) {
  const locale=language==="ar"?"ar":"en";
  const entries=Object.entries(habit.records||{}).filter(([date])=>date<=today).sort((a,b)=>b[0].localeCompare(a[0])).slice(0,10);
  if(!entries.length)return `<p class="muted habit-log-empty">${ht("noLog")}</p>`;
  return `<ul class="habit-log-list">${entries.map(([date,record])=>{
    const definition=MihwerHabitEngine.definitionAt(habit,date);
    const label=ht(record.status==="completed"?"complete":record.status==="incomplete"?"incomplete":"exempt");
    const dayLabel=new Intl.DateTimeFormat(locale,{weekday:"short",day:"numeric",month:"short",timeZone:"UTC"}).format(new Date(`${date}T12:00:00Z`));
    return `<li class="habit-log-item status-${record.status}"><time dir="ltr">${esc(dayLabel)}</time><span>${esc(label)}</span><small dir="ltr">${record.status==="exempt"?"—":`${esc(record.amount)} / ${definition.target} ${esc(definition.unit)}`}</small></li>`;
  }).join("")}</ul>`;
}
function habitBars(habit,today) {
  const locale=language==="ar"?"ar":"en";
  const start=new Date(`${today}T12:00:00Z`);
  start.setUTCDate(start.getUTCDate()-start.getUTCDay());
  const weeks=Array.from({length:6},(_,index)=>{
    const begin=new Date(start);
    begin.setUTCDate(start.getUTCDate()-(5-index)*7);
    const dates=Array.from({length:7},(_,offset)=>habitShift(begin.toISOString().slice(0,10),offset));
    const stats=MihwerHabitEngine.summary(habit,dates,today);
    return {begin:begin.toISOString().slice(0,10),rate:stats.ratio===null?null:Math.round(stats.ratio*100),complete:stats.complete,recorded:stats.complete+stats.incomplete};
  });
  if(weeks.every(week=>week.rate===null))return `<p class="muted habit-log-empty">${ht("noChart")}</p>`;
  return `<div class="habit-week-bars" aria-label="${esc(ht("chart"))}">${weeks.map(week=>{
    const label=new Intl.DateTimeFormat(locale,{day:"numeric",month:"numeric",timeZone:"UTC"}).format(new Date(`${week.begin}T12:00:00Z`));
    return `<div class="habit-bar ${week.rate===null?"is-empty":""}" role="img" aria-label="${esc(ht("weeklySummary"))} · ${esc(label)} · ${week.complete}/${week.recorded}"><span style="--habit-bar:${week.rate??0}%"></span><b>${week.rate===null?"—":`${week.rate}%`}</b><small>${esc(label)}</small></div>`;
  }).join("")}</div>`;
}
function recurringSection(pathId=null) {
  const scoped=recurringHabits.filter(habit=>!pathId||habit.pathId===pathId);
  const all=scoped.filter(habit=>!habit.archived),archived=scoped.filter(habit=>habit.archived);
  const habits=all.filter(habit=>MihwerHabitEngine.scheduled(habit,selectedDate));
  const card=habit=>{
    const record=habit.records[selectedDate],definition=MihwerHabitEngine.definitionAt(habit,selectedDate);
    const status=!MihwerHabitEngine.scheduled(habit,selectedDate)?ht("noSchedule"):selectedDate>zoneDate()?ht("future"):record?ht(record.status==="completed"?"complete":record.status):ht("unknown");
    const canRecord=selectedDate<=zoneDate()&&MihwerHabitEngine.scheduled(habit,selectedDate);
    const amount=record?.amount??0;
    const percent=Math.min(100,Math.round(amount/definition.target*100));
    const progressStyle=`style="--habit-value:${percent}%"`;
    const icon=lifePaths.find(path=>path.id===habit.pathId)?.icon||"◉";
    const quickAction=canRecord?record?.status==="completed"
      ?`<button type="button" class="habit-progress is-complete" ${progressStyle} data-habit-unrecord="${esc(habit.id)}" data-record-date="${esc(selectedDate)}" aria-label="${ht("undoRecord")}" title="${ht("undoRecord")}"><span dir="ltr">${percent}%</span></button>`
      :record?`<button type="button" class="habit-progress" ${progressStyle} data-habit-open="${esc(habit.id)}" aria-label="${ht("recordOptions")}" title="${ht("recordOptions")}"><span dir="ltr">${percent}%</span></button>`
      :`<button type="button" class="habit-progress" ${progressStyle} data-habit-quick-complete="${esc(habit.id)}" data-record-date="${esc(selectedDate)}" aria-label="${ht("quickRecord")}" title="${ht("quickRecord")}"><span dir="ltr">${percent}%</span></button>`
      :`<span class="habit-progress is-disabled" ${progressStyle}><span dir="ltr">${percent}%</span></span>`;
    const controls=canRecord?`<div class="habit-amount-controls"><button type="button" data-habit-adjust="${esc(habit.id)}" data-adjustment="-1" data-record-date="${esc(selectedDate)}" aria-label="${ht("decrease")}" ${amount<=0?"disabled":""}>−</button><button type="button" data-habit-adjust="${esc(habit.id)}" data-adjustment="1" data-record-date="${esc(selectedDate)}" aria-label="${ht("increase")}" ${amount>=definition.target?"disabled":""}>＋</button></div>`:"";
    const streak=habitStreak(habit,zoneDate());
    return `<article class="habit-checkin-card" data-path="${esc(habit.pathId)}" data-habit-swipe="${esc(habit.id)}"><button type="button" class="habit-checkin-title" data-habit-open="${esc(habit.id)}"><span class="habit-symbol" aria-hidden="true">${esc(icon)}</span><span><strong>${esc(habit.name)}</strong><small>${esc(status)} · <bdi dir="ltr">${esc(amount)} / ${definition.target} ${esc(definition.unit)}</bdi></small></span></button>${habitMiniWeek(habit,zoneDate())}${streak?`<span class="habit-streak-chip" title="${esc(ht("streakNote"))}">${ht("streak")} ${streak}</span>`:""}${quickAction}${controls}<p class="habit-error" role="alert"></p></article>`;
  };
  const completed=habits.filter(habit=>habit.records[selectedDate]?.status==="completed").length,percent=habits.length?Math.round(completed/habits.length*100):0;
  const unscheduled=pathId?all:all.filter(habit=>!MihwerHabitEngine.scheduled(habit,selectedDate));
  return `<section class="activity-group recurring-habits ${all.length?"":"recurring-habits-empty"}"><div class="habit-section-head"><div><h3>${ht("title")}</h3><time dir="ltr">${esc(selectedDate)}</time>${habits.length?`<p class="habit-section-count">${completed}/${habits.length}</p>`:""}</div>${habits.length?`<span class="habit-overview-ring" style="--habit-value:${percent}%" role="img" aria-label="${completed} / ${habits.length}">${completed}/${habits.length}</span>`:""}</div>${habitWeekStrip(selectedDate)}<div class="habit-checkin-grid ${habits.length===1?"is-single":""}">${habits.length?habits.map(card).join(""):`<div class="habit-empty"><span aria-hidden="true">◔</span><strong>${all.length?ht("noSchedule"):ht("noneYet")}</strong><small>${ht("emptyHint")}</small></div>`}</div><button type="button" class="habit-add" data-habit-create-open><span aria-hidden="true">＋</span>${ht("create")}</button>${unscheduled.length?`<details class="utility-details"><summary>${ht(pathId?"manage":"otherHabits")} (${unscheduled.length})</summary><div class="habit-checkin-grid">${unscheduled.map(card).join("")}</div></details>`:""}${archived.length?`<details class="utility-details archived-habits"><summary>${ht("archived")} (${archived.length})</summary><div class="habit-archived-list">${archived.map(habit=>`<div><span>${esc(habit.name)}</span><button type="button" class="secondary" data-habit-restore="${esc(habit.id)}">${ht("restore")}</button></div>`).join("")}</div></details>`:""}${habitStorageFailed?`<p class="habit-error" role="alert">${ht("storageError")}</p>`:all.length?`<p class="muted habit-storage-note">${ht("savedLocal")}</p>`:""}</section>`;
}
function recurringWeekDetail(date) {
  const habits=recurringHabits.filter(habit=>!habit.archived&&MihwerHabitEngine.scheduled(habit,date));
  if(!habits.length||date>zoneDate())return "";
  const entries=habits.map(habit=>{const record=habit.records[date];return {kind:"habit",id:habit.id,date,status:record?.status==="completed"?"done":record?.status||"unrecorded"};});
  const stats=MihwerProgressEngine.summarizeJourney(entries,{start:date,end:date,today:zoneDate()}).habit;
  return `<small>${ht("weekHabit")}: ${stats.ratio===null?ht("noRate"):`<b dir="ltr">${stats.complete}/${stats.eligible} · ${Math.round(stats.ratio*100)}%</b>`} · ${stats.unrecorded} ${ht("unrecorded")}</small>`;
}
function recurringPeriodSummary(start,end) {
  const result=MihwerHabitEngine.periodSummary(recurringHabits.filter(habit=>!habit.archived),{start,end,today:zoneDate()});
  const value=result.ratio===null?ht("noRate"):`${result.complete}/${result.eligible} · ${Math.round(result.ratio*100)}%`;
  return `<p data-recurring-period>${ht("weekHabit")}: ${result.ratio===null?esc(value):`<b dir="ltr">${esc(value)}</b>`}</p><p class="muted">${ht("evidence")}</p>`;
}
let habitSwipe=null,suppressHabitClick=false,habitArchiveNoticeTimer=0;
function archiveRecurringHabit(id) {
  const habit=recurringHabits.find(item=>item.id===id&&!item.archived);
  if(!habit)return;
  habit.archived=true;
  habitPersist();
  globalThis.MihwerSystemLog?.record("habits","archived",habit.name);
  render();
  let notice=document.querySelector("#habit-archive-notice");
  if(!notice){notice=document.createElement("div");notice.id="habit-archive-notice";notice.className="task-archive-notice";notice.setAttribute("role","status");notice.setAttribute("aria-live","polite");document.body.append(notice);}
  notice.innerHTML=`<span>${esc(habit.name)} · ${ht("archiveUndo")}</span><button type="button" class="secondary" data-habit-restore="${esc(id)}">${ht("restore")}</button>`;
  notice.hidden=false;
  clearTimeout(habitArchiveNoticeTimer);
  habitArchiveNoticeTimer=setTimeout(()=>{notice.hidden=true;},7000);
}
document.addEventListener("pointerdown",event=>{
  if(!(event.target instanceof Element))return;
  const card=event.target.closest(".activities-page .habit-checkin-card[data-habit-swipe]");
  if(!card)return;
  habitSwipe={card,pointerId:event.pointerId,x:event.clientX,y:event.clientY};
},true);
document.addEventListener("pointermove",event=>{
  if(!habitSwipe||habitSwipe.pointerId!==event.pointerId)return;
  const dx=event.clientX-habitSwipe.x,dy=event.clientY-habitSwipe.y;
  if(Math.abs(dy)>Math.abs(dx)||dx<=0)return;
  habitSwipe.card.classList.add("is-swiping");
  habitSwipe.card.style.setProperty("--swipe-offset",`${Math.min(dx,88)}px`);
},true);
document.addEventListener("pointerup",event=>{
  if(!habitSwipe||habitSwipe.pointerId!==event.pointerId)return;
  const gesture=habitSwipe;habitSwipe=null;
  const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
  gesture.card.classList.remove("is-swiping");
  gesture.card.style.removeProperty("--swipe-offset");
  if(!gesture.card.isConnected)return;
  if(Math.abs(dx)>=20||Math.abs(dy)>=20){
    suppressHabitClick=true;
    setTimeout(()=>{suppressHabitClick=false;},0);
  }
  if(dx<64||dx<Math.abs(dy)*1.25)return;
  archiveRecurringHabit(gesture.card.dataset.habitSwipe);
},true);
document.addEventListener("pointercancel",()=>{
  habitSwipe?.card.classList.remove("is-swiping");
  habitSwipe?.card.style.removeProperty("--swipe-offset");
  habitSwipe=null;
},true);
document.addEventListener("click",event=>{
  if(!suppressHabitClick)return;
  event.preventDefault();event.stopImmediatePropagation();suppressHabitClick=false;
},true);
function habitCreate() {
  dialogTitle.textContent=ht("create");
  const weekdays=habitWeekdays();
  dialogContent.innerHTML=`<form data-habit-create data-record-date="${esc(selectedDate)}"><label class="field">${ht("name")}<input name="name" maxlength="100" required></label><label class="field">${ht("path")}<select name="path">${lifePaths.map(path=>`<option value="${esc(path.id)}">${esc(pathName(path.id))}</option>`).join("")}</select></label><label class="field">${ht("frequency")}<select name="frequency"><option value="daily">${ht("daily")}</option><option value="weekly">${ht("weekly")}</option></select></label><fieldset class="prayer-units"><legend>${ht("days")}</legend>${weekdays}</fieldset><div class="dialog-fields"><label class="field">${ht("start")}<input type="date" name="start" value="${esc(selectedDate)}" required></label><label class="field">${ht("end")}<input type="date" name="end"></label><label class="field">${ht("target")}<input type="number" name="target" min="0.01" step="any" value="1" required></label><label class="field">${ht("unit")}<input name="unit" maxlength="30" required></label></div><p role="alert" class="habit-error"></p><button class="primary" type="submit">${ht("save")}</button></form><p class="muted">${lt("temporary")}</p>`;
  if(!dialog.open)dialog.showModal();
}
function habitDetail(id) {
  const habit=recurringHabits.find(item=>item.id===id);if(!habit)return;
  if(habitDetailId!==id){habitDetailId=id;habitCalendarMonth=selectedDate.slice(0,7);}
  const today=zoneDate(),rec=habit.records[selectedDate],definition=MihwerHabitEngine.definitionAt(habit,selectedDate),effective=habitNextDay(today),next=MihwerHabitEngine.definitionAt(habit,effective),available=MihwerHabitEngine.scheduled(habit,selectedDate)&&selectedDate<=today;
  const summary=(count,label)=>{const s=MihwerHabitEngine.summary(habit,habitDates(selectedDate,count),today);return `<div class="summary-card"><small>${ht(label)}</small><strong>${s.ratio===null?ht("noRate"):`${Math.round(s.ratio*100)}% · ${s.complete}/${s.complete+s.incomplete}`}</strong><small>${s.unrecorded} ${ht("unrecorded")}</small></div>`;};
  const last30=MihwerHabitEngine.summary(habit,habitDates(today,30),today);
  const streak=habitStreak(habit,today),best=habitBestStreak(habit,today);
  dialogTitle.textContent=habit.name;
  const recordStatus=rec?ht(rec.status==="completed"?"complete":rec.status):ht("unknown");
  const heroRate=last30.ratio===null?null:Math.round(last30.ratio*100);
  dialogContent.innerHTML=`<section class="habit-detail-hero"><div class="habit-hero-ring" style="--habit-hero:${heroRate??0}%" role="img" aria-label="${ht("last30")} ${heroRate===null?"—":heroRate+"%"}"><span><b>${heroRate===null?"—":heroRate+"%"}</b><small>${ht("last30")}</small></span></div><div class="habit-hero-info"><p class="eyebrow">${esc(pathName(habit.pathId))} · ${ht(definition.frequency)}</p><h3>${esc(habit.name)}</h3><div class="habit-hero-chips"><span>${ht("streak")} <b>${streak}</b></span><span>${ht("bestStreak")} <b>${best}</b></span><span>${ht("target")} <b dir="ltr">${definition.target} ${esc(definition.unit)}</b></span></div><p class="muted">${recordStatus} · <bdi dir="ltr">${esc(selectedDate)}</bdi></p></div></section><div class="habit-detail-tabs"><button type="button" class="${habitDetailTab==='memo'?'is-active':''}" data-habit-tab="memo">${ht("memo")}</button><button type="button" class="${habitDetailTab==='stat'?'is-active':''}" data-habit-tab="stat">${ht("stats")}</button></div>${available?`<div class="habit-tab-panel ${habitDetailTab==='memo'?'is-active':''}" data-habit-panel="memo"><section class="habit-memo-card"><h3 class="habit-detail-heading">${ht("memo")}</h3><form data-habit-memo="${esc(id)}" data-record-date="${esc(selectedDate)}"><textarea name="memo" rows="3" placeholder="Input your memo here">${esc(rec?.memo||"")}</textarea><button type="button" class="secondary" data-habit-memo-save="${esc(id)}">${ht("save")}</button></form></section></div>`:""}${available?`<div class="habit-quick-action">${rec?.status==="completed"?`<span class="habit-recorded">${ht("recordedToday")}</span><button type="button" class="secondary" data-habit-unrecord="${esc(id)}" data-record-date="${esc(selectedDate)}">${ht("undoRecord")}</button>`:`<button type="button" class="primary" data-habit-quick-complete="${esc(id)}" data-record-date="${esc(selectedDate)}">${ht("quickRecord")}</button>`}</div><p role="alert" class="habit-error" data-habit-record-error></p><details class="utility-details"><summary>${ht("recordOptions")}</summary><form data-habit-record="${esc(id)}" data-record-date="${esc(selectedDate)}"><label class="field">${ht("status")}<select name="status"><option value="completed" ${rec?.status==="completed"?"selected":""}>${ht("complete")}</option><option value="incomplete" ${rec?.status==="incomplete"?"selected":""}>${ht("incomplete")}</option><option value="exempt" ${rec?.status==="exempt"?"selected":""}>${ht("exempt")}</option></select></label><label class="field">${ht("quantity")}<input name="amount" type="number" min="0" step="any" value="${rec?.amount??0}"></label><p role="alert" class="habit-error"></p><button class="secondary" type="submit">${ht("save")}</button></form></details>`:`<p class="muted">${selectedDate>today?ht("future"):ht("noSchedule")}</p>`}
    <div class="habit-tab-panel ${habitDetailTab==='stat'?'is-active':''}" data-habit-panel="stat">
    <h3 class="habit-detail-heading">${ht("stats")}</h3>
    <div class="habit-stats-grid"><div class="habit-stat is-streak"><small>${ht("streak")}</small><strong>${streak}</strong></div><div class="habit-stat"><small>${ht("bestStreak")}</small><strong>${best}</strong></div><div class="habit-stat"><small>${ht("completions")}</small><strong>${habitTotalCompleted(habit)}</strong></div><div class="habit-stat"><small>${ht("last30")}</small><strong>${last30.ratio===null?"—":`${Math.round(last30.ratio*100)}%`}</strong><small>${last30.complete}/${last30.complete+last30.incomplete}</small></div></div>
    <p class="muted habit-streak-note">${ht("streakNote")}</p>
    ${habitCalendar(habit,today)}
    <h3 class="habit-detail-heading">${ht("log")}</h3>
    ${habitLog(habit,today)}
    <h3 class="habit-detail-heading">${ht("chart")}</h3>
    ${habitBars(habit,today)}
    <details class="utility-details"><summary>${ht("historySettings")}</summary><div class="date-cards">${summary(7,"weeklySummary")}${summary(30,"monthlySummary")}</div><details class="utility-details"><summary>${pt("evidence")}</summary><p>${ht("evidence")}</p></details><details class="utility-details"><summary>${ht("edit")}</summary><p>${ht("editNote")} ${ht("effective")}: <b dir="ltr">${esc(effective)}</b></p><form data-habit-edit="${esc(id)}" data-effective="${esc(effective)}"><label class="field">${ht("frequency")}<select name="frequency"><option value="daily" ${next.frequency==="daily"?"selected":""}>${ht("daily")}</option><option value="weekly" ${next.frequency==="weekly"?"selected":""}>${ht("weekly")}</option></select></label><fieldset class="prayer-units"><legend>${ht("days")}</legend>${habitWeekdays(next.days)}</fieldset><div class="dialog-fields"><label class="field">${ht("target")}<input type="number" name="target" min="0.01" step="any" value="${next.target}" required></label><label class="field">${ht("unit")}<input name="unit" maxlength="30" value="${esc(next.unit)}" required></label></div><p role="alert" class="habit-error"></p><button class="secondary" type="submit">${ht("save")}</button></form></details></details><p class="muted">${habitStorageFailed?ht("storageError"):ht("savedLocal")}</p></div>`;
  if(!dialog.open)dialog.showModal();
}
document.addEventListener("click",event=>{
  const restore=event.target.closest("[data-habit-restore]");
  if(restore){
    const habit=recurringHabits.find(item=>item.id===restore.dataset.habitRestore&&item.archived);
    if(!habit)return;
    habit.archived=false;
    habitPersist();
    globalThis.MihwerSystemLog?.record("habits","restored",habit.name);
    document.querySelector("#habit-archive-notice")?.setAttribute("hidden","");
    render();return;
  }
  const tabBtn=event.target.closest("[data-habit-tab]");
  if(tabBtn){habitDetailTab=tabBtn.dataset.habitTab;const id=habitDetailId;if(id)habitDetail(id);return;}
  if(suppressHabitClick)return;
  if(event.target.closest("[data-habit-create-open]")){habitCreate();return;}
  const adjust=event.target.closest("[data-habit-adjust]");
  if(adjust){
    const index=recurringHabits.findIndex(item=>item.id===adjust.dataset.habitAdjust);
    try {
      if(index<0||adjust.dataset.recordDate!==selectedDate)throw new Error("Invalid context");
      recurringHabits[index]=MihwerHabitEngine.adjust(recurringHabits[index],selectedDate,zoneDate(),Number(adjust.dataset.adjustment));
    }catch(error){console.error("Habit amount adjustment failed:",error);adjust.closest(".habit-checkin-card")?.querySelector(".habit-error")?.replaceChildren(document.createTextNode(ht("error")));return;}
    habitPersist();
    globalThis.MihwerSystemLog?.record("habits","updated",recurringHabits[index].name);
    render();return;
  }
  const quick=event.target.closest("[data-habit-quick-complete]");
  if(quick){
    const wasInDialog=!!quick.closest("dialog"),id=quick.dataset.habitQuickComplete;
    const index=recurringHabits.findIndex(item=>item.id===quick.dataset.habitQuickComplete);
    try {
      if(index<0||quick.dataset.recordDate!==selectedDate)throw new Error("Invalid context");
      const habit=recurringHabits[index],definition=MihwerHabitEngine.definitionAt(habit,selectedDate),record=habit.records[selectedDate];
      recurringHabits[index]=MihwerHabitEngine.record(habit,selectedDate,zoneDate(),"completed",record?.amount??definition.target);
    }catch(error){console.error("Habit quick completion failed:",error);quick.closest(".habit-checkin-card")?.querySelector(".habit-error")?.replaceChildren(document.createTextNode(ht("error")));return;}
    habitPersist();
    globalThis.MihwerSystemLog?.record("habits","completed",recurringHabits[index].name);
    render();if(wasInDialog)habitDetail(id);return;
  }
  const undo=event.target.closest("[data-habit-unrecord]");
  if(undo){
    const wasInDialog=!!undo.closest("dialog"),id=undo.dataset.habitUnrecord;
    const index=recurringHabits.findIndex(item=>item.id===undo.dataset.habitUnrecord);
    try {
      if(index<0||undo.dataset.recordDate!==selectedDate)throw new Error("Invalid context");
      recurringHabits[index]=MihwerHabitEngine.unrecord(recurringHabits[index],selectedDate);
    }catch(error){console.error("Habit record removal failed:",error);undo.closest(".habit-checkin-card")?.querySelector(".habit-error")?.replaceChildren(document.createTextNode(ht("error")));dialogContent.querySelector("[data-habit-record-error]")?.replaceChildren(document.createTextNode(ht("error")));return;}
    habitPersist();
    globalThis.MihwerSystemLog?.record("habits","undone",recurringHabits[index].name);
    render();if(wasInDialog)habitDetail(id);return;
  }
  const button=event.target.closest("[data-habit-open]");if(button)habitDetail(button.dataset.habitOpen);
});
document.addEventListener("click",event=>{
  const month=event.target.closest("[data-habit-month-nav]");
  if(month){
    event.preventDefault();
    if(!recurringHabits.some(habit=>habit.id===month.dataset.habitMonthNav))return;
    const step=Number(month.dataset.habitMonth);
    if(step!==-1&&step!==1)return;
    const anchor=/^\d{4}-\d{2}$/.test(habitCalendarMonth)?habitCalendarMonth:selectedDate.slice(0,7);
    const next=habitShiftMonth(anchor,step);
    if(next>zoneDate().slice(0,7))return;
    habitCalendarMonth=next;habitDetail(month.dataset.habitMonthNav);return;
  }
  const day=event.target.closest("[data-habit-day]");
  if(day){
    event.preventDefault();
    const date=day.dataset.habitDay;
    if(!MihwerExtendedValidation.isDate(date)||date>zoneDate())return;
    selectedDate=date;
    render();habitDetail(day.dataset.habitDayId);return;
  }
});
document.addEventListener("submit",event=>{
  const form=event.target;
  if(form.matches("[data-habit-edit]")){
    event.preventDefault();
    const index=recurringHabits.findIndex(item=>item.id===form.dataset.habitEdit),data=new FormData(form);
    try {
      if(index<0||form.dataset.effective!==habitNextDay(zoneDate()))throw new Error("Invalid context");
      recurringHabits[index]=MihwerHabitEngine.revise(recurringHabits[index],{frequency:String(data.get("frequency")),days:data.getAll("days").map(Number),target:Number(data.get("target")),unit:String(data.get("unit")).trim()},zoneDate());
    } catch(error){console.error("Habit update failed:",error);form.querySelector(".habit-error").textContent=ht("error");return;}
    habitPersist();
    globalThis.MihwerSystemLog?.record("habits","updated",recurringHabits[index].name);
    render();habitDetail(recurringHabits[index].id);return;
  }
  if(form.matches("[data-habit-create]")){
    event.preventDefault();
    const data=new FormData(form),habit={id:crypto.randomUUID(),name:String(data.get("name")).trim(),pathId:String(data.get("path")),frequency:String(data.get("frequency")),days:data.getAll("days").map(Number),start:String(data.get("start")),end:String(data.get("end")),target:Number(data.get("target")),unit:String(data.get("unit")).trim(),records:{}};
    try {if(form.dataset.recordDate!==selectedDate||!lifePaths.some(path=>path.id===habit.pathId))throw new Error("Invalid context");MihwerHabitEngine.validate(habit);recurringHabits.push(habit);}
    catch(error){console.error("Habit creation failed:",error);form.querySelector(".habit-error").textContent=ht("error");return;}
    habitPersist();
    globalThis.MihwerSystemLog?.record("habits","added",habit.name);
    render();habitDetail(habit.id);return;
  }
  if(form.matches("[data-habit-record]")){
    event.preventDefault();
    const index=recurringHabits.findIndex(item=>item.id===form.dataset.habitRecord);
    try {if(index<0||form.dataset.recordDate!==selectedDate)throw new Error("Invalid context");const raw=form.elements.amount.value;const memo=rec?.memo;recurringHabits[index]=MihwerHabitEngine.record(recurringHabits[index],selectedDate,zoneDate(),form.elements.status.value,raw===""?NaN:Number(raw),memo);}
    catch(error){console.error("Habit recording failed:",error);form.querySelector(".habit-error").textContent=ht("error");return;}
    const savedHabit=recurringHabits[index],savedRecord=savedHabit.records[selectedDate];
    habitPersist();
    globalThis.MihwerSystemLog?.record("habits",savedRecord.status==="completed"?"completed":"recorded",`${savedHabit.name} · ${savedRecord.status} · ${savedRecord.amount} ${savedRecord.unit||savedHabit.unit}`);
    render();habitDetail(recurringHabits[index].id);
  }
});
document.addEventListener("click",event=>{
  const btn=event.target.closest("[data-habit-memo-save]");
  if(!btn)return;
  const id=btn.dataset.habitMemoSave;
  const form=btn.closest("form[data-habit-memo]");
  if(!form)return;
  const index=recurringHabits.findIndex(item=>item.id===id);
  try{
    if(index<0||form.dataset.recordDate!==selectedDate)throw new Error("Invalid context");
    const habit=recurringHabits[index];
    const rec=habit.records[selectedDate];
    const definition=MihwerHabitEngine.definitionAt(habit,selectedDate);
    const status=rec?.status||"completed";
    const amount=status==="exempt"?NaN:(rec?.amount??definition.target);
    const memo=form.elements.memo?.value?.trim()||undefined;
    recurringHabits[index]=MihwerHabitEngine.record(habit,selectedDate,zoneDate(),status,amount,memo);
  }catch(error){console.error("Habit memo save failed:",error);return;}
  habitPersist();
  globalThis.MihwerSystemLog?.record("habits","memo",recurringHabits[index].name);
  render();habitDetail(id);
});
document.querySelector("#dialog")?.addEventListener("close",()=>{habitDetailId=null;});
render();
