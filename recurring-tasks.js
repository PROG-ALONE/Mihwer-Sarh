"use strict";
const taskStorageKey="mihwer.tasks.v1";
const taskPriorities=typeof MihwerTaskPriority!=="undefined"?MihwerTaskPriority:null;
const taskCopy={
  title:["مهامي","My tasks"], create:["مهمة جديدة","New task"], edit:["تعديل المهمة","Edit task"],
  name:["اسم المهمة","Task name"], path:["المسار","Path"], priority:["الأولوية","Priority"],
  date:["التاريخ","Date"], time:["الوقت الاختياري","Optional time"], notes:["ملاحظات","Notes"],
  recurrence:["التكرار","Recurrence"], none:["مرة واحدة","One time"], daily:["يومياً","Daily"], weekly:["أسبوعياً في أيام محددة","Weekly on selected days"],
  weekdays:["أيام التكرار الأسبوعي","Weekly recurrence days"], save:["حفظ","Save"], cancel:["رجوع","Back"],
  open:["مفتوحة","Open"], overdue:["متأخرة","Overdue"], done:["منجزة","Completed"], archived:["مؤرشفة","Archived"],
  today:["اليوم","Today"], upcoming:["قادمة","Upcoming"], doneToday:["منجزة اليوم","Completed today"],
  archive:["أرشفة","Archive"], restore:["استعادة","Restore"], unarchive:["إعادة المهمة","Restore task"],
  complete:["إتمام","Complete"], reopen:["إعادة فتح","Reopen"], postpone:["تأجيل","Postpone"],
  postponeOne:["تأجيل يوم","Postpone 1 day"], postponeWeek:["تأجيل أسبوع","Postpone 1 week"],
  postponeNote:["التأجيل متاح للمهام غير المتكررة؛ المهام المتكررة تتبع جدول تكرارها.","Postponing is available for one-time tasks; recurring tasks follow their recurrence."],
  history:["سجل المهمة","Task history"], noHistory:["لا يوجد سجل بعد.","No history yet."],
  noToday:["لا مهام مستحقة اليوم. أضف مهمة أو حدد موعداً قادماً.","Nothing due today. Add a task or pick an upcoming date."],
  noUpcoming:["لا مهام قادمة خلال الأيام السبعة المقبلة.","Nothing scheduled in the next seven days."],
  noDone:["لم تُنجز مهام اليوم بعد.","No tasks completed today yet."],
  noArchived:["لا مهام مؤرشفة.","No archived tasks."],
  empty:["لا توجد مهام بعد. ابدأ بمهمة واحدة واضحة.","No tasks yet. Start with one clear task."],
  emptyHint:["اكتب مهمة واحدة قابلة للتنفيذ، ثم أضف ملاحظة قصيرة عند إنجازها.","Write one actionable task, then add a short note when you finish it."],
  weekChart:["إتمام آخر ٧ أيام","Completions, last 7 days"], weekTotal:["منجزة هذا الأسبوع","Completed this week"],
  openStat:["مستحقة اليوم","Due today"], overdueStat:["متأخرة","Overdue"], doneStat:["منجزة اليوم","Done today"],
  savedLocal:["تُحفظ هذه المهام على هذا الجهاز.","These tasks are saved on this device."],
  storageError:["تعذر حفظ المهام على هذا الجهاز.","Could not save tasks on this device."],
  error:["تعذر الحفظ. تحقق من الاسم والتاريخ والوقت والتكرار.","Could not save. Check the name, date, time and recurrence."],
  archivedNotice:["أُرشفت المهمة؛ احتُفظ بسجلها.","Task archived; its history is preserved."],
  timeError:["صيغة الوقت غير صحيحة.","Invalid time format."],
  recurrenceNote:["المنجز لكل يوم مستقل؛ إتمام مهمة متكررة يسجل يوم حدوثها فقط.","Each day is tracked separately; completing a recurring task records only that occurrence."],
  whenDue:["تُسجل المهمة المتكررة في يوم حدوثها فقط.","A recurring task can be completed only on its occurrence day."],
  noteTitle:["ملاحظة الإنجاز","Completion note"], noteIntro:["أُنجزت! دوّن ملاحظة قصيرة إن أردت؛ تبقى مرتبطة بهذه المهمة وهذا اليوم.","Done! Add a short note if you like; it stays linked to this task and day."],
  notePlaceholder:["ما الذي تعلّمته؟ ما الذي ساعدك؟","What did you learn? What helped?"], saveNote:["حفظ الملاحظة","Save note"], later:["لاحقاً","Later"],
  notes:["ملاحظات","Notes"], noNotes:["لا ملاحظات إنجاز بعد.","No completion notes yet."], addNote:["أضف ملاحظة لهذا الإنجاز","Add a note to this completion"], noteLocked:["أكمل المهمة أولاً لتكتب ملاحظة إنجاز.","Complete the task first to write a completion note."],
  noteSaved:["حُفظت ملاحظة الإنجاز.","Completion note saved."]
};
const taskHistoryLabels={created:["أُنشئت","Created"],completed:["اكتملت","Completed"],reopened:["أُعيد فتحها","Reopened"],postponed:["أُجّلت","Postponed"],edited:["عُدّلت","Edited"],archived:["أُرشفت","Archived"],restored:["استُعيدت","Restored"],noted:["كُتبت ملاحظة إنجاز","Completion note added"]};
const tt=key=>taskCopy[key][language==="ar"?0:1];
const taskWeekdayLabels=()=>Array.from({length:7},(_,i)=>{
  const date=new Date(Date.UTC(2026,10,15+i));
  return `<label><input type="checkbox" name="days" value="${i}"> ${esc(new Intl.DateTimeFormat(language==="ar"?"ar":"en",{weekday:"short",timeZone:"UTC"}).format(date))}</label>`;
}).join("");
function taskAddDays(date,count){
  const value=new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate()+count);
  return value.toISOString().slice(0,10);
}
function taskWeekday(date){return new Date(`${date}T12:00:00Z`).getUTCDay();}
function taskPathValid(pathId){return Array.isArray(lifePaths)&&lifePaths.some(path=>path.id===pathId);}
function taskPriorityValid(value){return !!taskPriorities&&taskPriorities.values.includes(value);}
function taskValidTime(value){return value===""||/^([01]\d|2[0-3]):[0-5]\d$/.test(value);}
function taskNormalize(raw){
  if(!raw||typeof raw!=="object")return null;
  const isDate=globalThis.MihwerExtendedValidation?.isDate||(()=>false);
  if(typeof raw.id!=="string"||!raw.id||typeof raw.name!=="string"||!raw.name.trim()||raw.name.length>100)return null;
  if(!isDate(raw.date)||!taskPathValid(raw.pathId)||!taskPriorityValid(raw.priority))return null;
  const recurrence=["none","daily","weekly"].includes(raw.recurrence)?raw.recurrence:"none";
  const days=recurrence==="weekly"&&Array.isArray(raw.days)?[...new Set(raw.days.filter(day=>Number.isInteger(day)&&day>=0&&day<=6))]:[];
  if(recurrence==="weekly"&&!days.length)return null;
  const done=raw.done&&typeof raw.done==="object"?Object.fromEntries(Object.entries(raw.done).filter(([date,stamp])=>isDate(date)&&typeof stamp==="string"&&Number.isFinite(Date.parse(stamp)))):{};
  const history=Array.isArray(raw.history)?raw.history.filter(item=>item&&typeof item.type==="string"&&Number.isFinite(item.at)).slice(-30):[];
  const noteEntries=raw.completionNotes&&typeof raw.completionNotes==="object"?Object.entries(raw.completionNotes).filter(([date,note])=>isDate(date)&&note&&typeof note.text==="string"&&note.text.trim()).slice(-120).map(([date,note])=>[date,{text:note.text.trim().slice(0,600),at:Number.isFinite(note.at)?note.at:Date.now()}]):[];
  const completionNotes=Object.fromEntries(noteEntries);
  return {id:raw.id,name:raw.name.trim(),pathId:raw.pathId,priority:raw.priority,date:raw.date,
    time:typeof raw.time==="string"&&taskValidTime(raw.time)?raw.time:"",
    recurrence,days,notes:typeof raw.notes==="string"?raw.notes.slice(0,500):"",
    archived:raw.archived===true,createdAt:typeof raw.createdAt==="string"?raw.createdAt:new Date().toISOString(),
    done,history,completionNotes};
}
function taskLoad(){
  try{
    const raw=localStorage.getItem(taskStorageKey);
    if(!raw)return [];
    const data=JSON.parse(raw);
    return Array.isArray(data)?data.map(taskNormalize).filter(Boolean).slice(0,500):[];
  }catch(error){console.error("Task storage could not be read:",error);return [];}
}
const recurringTasks=taskLoad();
globalThis.MihwerRecurringTasks=recurringTasks;
let taskStorageFailed=false;
function taskPersist(){
  try{localStorage.setItem(taskStorageKey,JSON.stringify(recurringTasks));taskStorageFailed=false;return true;}
  catch(error){console.error("Task storage could not be written:",error);taskStorageFailed=true;return false;}
}
function taskRecordChange(task,type,detail=""){
  task.history=(task.history||[]).concat({type,detail,at:Date.now()}).slice(-30);
}
function taskSaveCompletionNote(id,date,text){
  const task=recurringTasks.find(item=>item.id===id);
  if(!task||!task.done?.[date]||!MihwerExtendedValidation.isDate(date))return false;
  const clean=String(text||"").trim().slice(0,600);
  task.completionNotes=task.completionNotes||{};
  if(clean)task.completionNotes[date]={text:clean,at:Date.now()};
  else delete task.completionNotes[date];
  taskRecordChange(task,"noted",date);
  taskPersist();
  globalThis.MihwerSystemLog?.record("tasks","noted",task.name);
  return true;
}
function taskNotesSection(task,doneKey,isDone){
  const entries=Object.entries(task.completionNotes||{}).sort((a,b)=>b[0].localeCompare(a[0])).slice(0,12);
  const current=task.completionNotes?.[doneKey];
  const form=isDone
    ? `<form class="task-note-form" data-task-note="${esc(task.id)}" data-note-date="${esc(doneKey)}"><label class="field">${tt(current?"notes":"addNote")}<textarea name="note" maxlength="600" rows="3" placeholder="${esc(tt("notePlaceholder"))}">${esc(current?.text||"")}</textarea></label><button class="secondary" type="submit">${tt("saveNote")}</button></form>`
    : `<p class="muted">${tt("noteLocked")}</p>`;
  const list=entries.length
    ? `<ul class="task-note-list">${entries.map(([date,note])=>`<li><time dir="ltr">${esc(taskDateLabel(date))}</time><p>${esc(note.text)}</p><small dir="ltr">${esc(new Intl.DateTimeFormat(language==="ar"?"ar":"en",{dateStyle:"medium",timeStyle:"short"}).format(new Date(note.at)))}</small></li>`).join("")}</ul>`
    : `<p class="muted">${tt("noNotes")}</p>`;
  return `<section class="task-journal"><div class="task-journal-head"><h3>${tt("notes")}</h3><span aria-hidden="true">✎</span></div>${form}${list}</section>`;
}
function taskCompletionNote(id,date){
  const task=recurringTasks.find(item=>item.id===id);
  if(!task)return;
  const existing=task.completionNotes?.[date];
  dialogTitle.textContent=tt("noteTitle");
  dialogContent.innerHTML=`<section class="task-complete-hero"><span class="task-complete-check" aria-hidden="true">✓</span><strong>${esc(task.name)}</strong><small>${esc(taskDateLabel(date))}</small></section><form class="task-note-form" data-task-note="${esc(task.id)}" data-note-date="${esc(date)}"><label class="field">${tt("noteIntro")}<textarea name="note" maxlength="600" rows="4" placeholder="${esc(tt("notePlaceholder"))}">${esc(existing?.text||"")}</textarea></label><div class="options"><button class="primary" type="submit">${tt("saveNote")}</button><button class="secondary" type="button" data-task-note-later>${tt("later")}</button></div></form>`;
  if(!dialog.open)dialog.showModal();
}
function taskOccurs(task,date){
  if(date<task.date)return false;
  if(task.recurrence==="daily")return true;
  if(task.recurrence==="weekly")return task.days.includes(taskWeekday(date));
  return date===task.date;
}
function taskNext(task,from){
  if(task.recurrence==="none")return task.date;
  if(task.recurrence==="daily")return from>=task.date?from:task.date;
  let date=from>=task.date?from:task.date;
  for(let i=0;i<28;i++){
    if(task.days.includes(taskWeekday(date)))return date;
    date=taskAddDays(date,1);
  }
  return task.date;
}
function taskCompletionDay(task,date){
  const stamp=task.done?.[date];
  return stamp?zoneDate(new Date(stamp)):null;
}
function taskIsDone(task,today){
  if(task.recurrence==="none")return !!task.done?.[task.date];
  return !!task.done?.[today];
}
function taskBuckets(today){
  const active=recurringTasks.filter(task=>!task.archived),archived=recurringTasks.filter(task=>task.archived);
  const todayItems=[],upcoming=[],overdue=[],doneToday=[];
  for(const task of active){
    const due=taskNext(task,today);
    const doneKey=task.recurrence==="none"?task.date:today,done=!!task.done?.[doneKey];
    const completedToday=done&&(task.recurrence!=="none"||taskCompletionDay(task,task.date)===today);
    if(completedToday){doneToday.push({task,due});continue;}
    if(done)continue;
    if(task.recurrence==="none"&&task.date<today){overdue.push({task,due:task.date});continue;}
    if(task.recurrence==="none"){if(task.date===today)todayItems.push({task,due});else upcoming.push({task,due});continue;}
    if(due===today)todayItems.push({task,due});else upcoming.push({task,due});
  }
  const sortItems=(a,b)=>taskPriorities.compare(a.task.priority,b.task.priority)||(a.due<b.due?-1:a.due>b.due?1:0)||a.task.name.localeCompare(b.task.name);
  const sortUpcoming=(a,b)=>(a.due<b.due?-1:a.due>b.due?1:0)||taskPriorities.compare(a.task.priority,b.task.priority)||a.task.name.localeCompare(b.task.name);
  return {todayItems:todayItems.sort(sortItems),upcoming:upcoming.sort(sortUpcoming),overdue:overdue.sort(sortItems),
    doneToday:doneToday.sort((a,b)=>taskPriorities.compare(a.task.priority,b.task.priority)),archived};
}
function taskStats(today){
  const days=Array.from({length:7},(_,index)=>taskAddDays(today,index-6));
  const counts=Object.fromEntries(days.map(date=>[date,0]));
  for(const task of recurringTasks){
    for(const [date,stamp] of Object.entries(task.done||{})){
      const completed=zoneDate(new Date(stamp));
      if(counts[completed]!==undefined)counts[completed]++;
    }
  }
  const buckets=taskBuckets(today);
  return {days,counts,weekTotal:Object.values(counts).reduce((sum,value)=>sum+value,0),
    open:buckets.todayItems.length,overdue:buckets.overdue.length,done:buckets.doneToday.length};
}
function taskPriorityLabel(value){return taskPriorities?.labels[value]?.[language==="ar"?0:1]||String(value);}
function taskRecurrenceLabel(task){
  if(task.recurrence==="daily")return tt("daily");
  if(task.recurrence==="weekly"){
    const locale=language==="ar"?"ar":"en";
    const days=task.days.map(day=>new Intl.DateTimeFormat(locale,{weekday:"short",timeZone:"UTC"}).format(new Date(Date.UTC(2026,10,15+day))));
    return `${tt("weekly")} · ${days.join("، ")}`;
  }
  return tt("none");
}
function taskDateLabel(date){
  return new Intl.DateTimeFormat(language==="ar"?"ar":"en",{weekday:"short",day:"numeric",month:"short",timeZone:"UTC"}).format(new Date(`${date}T12:00:00Z`));
}
function taskStatus(task,today){
  if(task.archived)return "archived";
  if(taskIsDone(task,today))return "done";
  if(task.recurrence==="none"&&task.date<today)return "overdue";
  return "open";
}
function taskCardHtml(task,due,today){
  const status=taskStatus(task,today),doneKey=task.recurrence==="none"?task.date:due,isDone=status==="done";
  const priorityClass=taskPriorities.values.indexOf(task.priority)+1;
  const stateKey=status==="done"?"done":status==="overdue"?"overdue":"open";
  const dueText=due===today?tt("today"):taskDateLabel(due);
  const locked=task.recurrence!=="none"&&due>today;
  const note=task.completionNotes?.[doneKey];
  const check=locked
    ? `<span class="task-check-v2 is-locked" aria-hidden="true">·</span>`
    : `<button type="button" class="task-check-v2 ${isDone?"is-done":""}" data-task-toggle="${esc(task.id)}" data-task-date="${esc(doneKey)}" aria-label="${esc(isDone?tt("reopen"):tt("complete"))}: ${esc(task.name)}" aria-pressed="${isDone}">${isDone?"✓":""}</button>`;
  return `<article class="task-card-v2 prio-${priorityClass} task-${status}" data-task-open="${esc(task.id)}" data-priority="${esc(task.priority)}">
    ${check}
    <span class="task-copy-v2"><strong>${esc(task.name)}</strong><small>${esc(pathName(task.pathId))} · ${esc(taskRecurrenceLabel(task))}${task.time?` · <bdi dir="ltr">${esc(task.time)}</bdi>`:""}</small><small class="task-due-line">${esc(dueText)}</small>${note?`<small class="task-note-line" title="${esc(note.text)}"><span aria-hidden="true">✎</span> ${esc(note.text)}</small>`:""}</span>
    <span class="task-state-v2 is-${stateKey}" title="${esc(taskPriorityLabel(task.priority))}">${esc(tt(stateKey))}</span>
  </article>`;
}
function taskWeekChartHtml(stats){
  const max=Math.max(1,...Object.values(stats.counts));
  const bars=stats.days.map(date=>{
    const count=stats.counts[date],height=Math.round(count/max*100);
    const weekday=new Intl.DateTimeFormat(language==="ar"?"ar":"en",{weekday:"short",timeZone:"UTC"}).format(new Date(`${date}T12:00:00Z`));
    return `<div class="task-week-day" role="img" aria-label="${esc(taskDateLabel(date))} · ${count} ${esc(tt("done"))}"><span class="task-week-fill" style="--bar-value:${height}%" data-count="${count}"></span><small>${esc(weekday)}</small><b>${count}</b></div>`;
  }).join("");
  return `<section class="task-week-card" aria-label="${esc(tt("weekChart"))}">
    <header><span>${tt("weekChart")}</span><strong>${stats.weekTotal} ${tt("weekTotal")}</strong></header>
    <div class="task-week-bars">${bars}</div>
  </section>`;
}
function recurringTasksSection(){
  const today=zoneDate(),buckets=taskBuckets(today),stats=taskStats(today),active=recurringTasks.filter(task=>!task.archived);
  const group=(title,items,empty)=>`<h4 class="task-group-heading">${title} <b>${items.length}</b></h4>${items.length?`<div class="task-list-v2">${items.map(({task,due})=>taskCardHtml(task,due,today)).join("")}</div>`:`<p class="muted task-empty-line">${empty}</p>`}`;
  return `<section class="activity-group recurring-tasks" aria-label="${esc(tt("title"))}">
    <div class="task-section-head"><div><h3>${tt("title")}</h3><p class="task-section-sub">${taskStorageFailed?tt("storageError"):tt("savedLocal")}</p></div><button type="button" class="habit-add task-add" data-task-create-open><span aria-hidden="true">＋</span>${tt("create")}</button></div>
    ${active.length?`<div class="task-stats-row"><span><b>${stats.open}</b> ${tt("openStat")}</span><span class="${stats.overdue?"is-alert":""}"><b>${stats.overdue}</b> ${tt("overdueStat")}</span><span><b>${stats.done}</b> ${tt("doneStat")}</span></div>${taskWeekChartHtml(stats)}`:""}
    ${active.length?group(tt("today"),buckets.todayItems,tt("noToday")):""}
    ${buckets.overdue.length?group(tt("overdue"),buckets.overdue,tt("noToday")):""}
    ${active.length?group(tt("upcoming"),buckets.upcoming,tt("noUpcoming")):""}
    ${buckets.doneToday.length?`<details class="utility-details task-done-details"><summary>${tt("doneToday")} (${buckets.doneToday.length})</summary><div class="task-list-v2">${buckets.doneToday.map(({task,due})=>taskCardHtml(task,due,today)).join("")}</div></details>`:""}
    ${archivedEmpty(buckets.archived)}
    ${!active.length?`<div class="task-empty"><span aria-hidden="true">✓</span><strong>${tt("empty")}</strong><small>${tt("emptyHint")}</small><button type="button" class="secondary" data-task-create-open>${tt("create")}</button></div>`:""}
  </section>`;
}
function archivedEmpty(archived){
  if(!archived.length)return "";
  return `<details class="utility-details task-archived"><summary>${tt("archived")} (${archived.length})</summary><div class="task-archived-list">${archived.map(task=>`<div><span>${esc(task.name)}</span><button type="button" class="secondary" data-task-restore="${esc(task.id)}">${tt("restore")}</button></div>`).join("")}</div></details>`;
}
function taskFields(task){
  const recurrence=task?.recurrence||"none",days=task?.days||[];
  return `<label class="field">${tt("name")}<input name="name" maxlength="100" required value="${esc(task?.name||"")}"></label>
    <label class="field">${tt("path")}<select name="path">${lifePaths.map(path=>`<option value="${esc(path.id)}" ${task?.pathId===path.id?"selected":""}>${esc(pathName(path.id))}</option>`).join("")}</select></label>
    <label class="field">${tt("priority")}<select name="priority">${taskPriorities.values.map(value=>`<option value="${esc(value)}" ${(task?.priority||"not-urgent-important")===value?"selected":""}>${esc(taskPriorityLabel(value))}</option>`).join("")}</select></label>
    <div class="dialog-fields"><label class="field">${tt("date")}<input type="date" name="date" value="${esc(task?.date||selectedDate)}" required></label><label class="field">${tt("time")}<input type="time" name="time" value="${esc(task?.time||"")}"></label></div>
    <label class="field">${tt("recurrence")}<select name="recurrence"><option value="none" ${recurrence==="none"?"selected":""}>${tt("none")}</option><option value="daily" ${recurrence==="daily"?"selected":""}>${tt("daily")}</option><option value="weekly" ${recurrence==="weekly"?"selected":""}>${tt("weekly")}</option></select></label>
    <fieldset class="prayer-units task-days-field" ${recurrence==="weekly"?"":"hidden"}><legend>${tt("weekdays")}</legend>${Array.from({length:7},(_,i)=>{const date=new Date(Date.UTC(2026,10,15+i));return `<label><input type="checkbox" name="days" value="${i}" ${days.includes(i)?"checked":""}> ${esc(new Intl.DateTimeFormat(language==="ar"?"ar":"en",{weekday:"short",timeZone:"UTC"}).format(date))}</label>`;}).join("")}</fieldset>
    <label class="field">${tt("notes")}<textarea name="notes" maxlength="500" rows="3">${esc(task?.notes||"")}</textarea></label>
    <p role="alert" class="habit-error task-form-error"></p>
    <div class="task-form-actions"><button class="primary" type="submit">${tt("save")}</button>${task?`<button type="button" class="secondary" data-task-detail="${esc(task.id)}">${tt("cancel")}</button>`:""}</div>`;
}
function taskForm(task=null){
  dialogTitle.textContent=task?tt("edit"):tt("create");
  dialogContent.innerHTML=`<form data-task-form="${esc(task?.id||"")}">${taskFields(task)}</form><p class="muted">${tt("savedLocal")}</p>`;
  if(!dialog.open)dialog.showModal();
  dialogContent.querySelector("[data-task-form]")?.addEventListener("change",event=>{
    if(event.target.name==="recurrence")event.target.closest("form").querySelector(".task-days-field").hidden=event.target.value!=="weekly";
  });
  dialogContent.querySelector('input[name="name"]')?.focus();
}
let taskNoticeTimer=0;
function taskShowNotice(name){
  let notice=document.querySelector("#recurring-task-notice");
  if(!notice){notice=document.createElement("div");notice.id="recurring-task-notice";notice.className="task-archive-notice";notice.setAttribute("role","status");notice.setAttribute("aria-live","polite");document.body.append(notice);}
  notice.innerHTML=`<span>${esc(name)} · ${tt("archivedNotice")}</span>`;
  notice.hidden=false;
  clearTimeout(taskNoticeTimer);
  taskNoticeTimer=setTimeout(()=>{notice.hidden=true;},7000);
}
function taskToggle(id,date){
  const task=recurringTasks.find(item=>item.id===id);
  const today=zoneDate();
  if(!task||!MihwerExtendedValidation.isDate(date))return false;
  if(task.recurrence==="none"){if(date!==task.date)return false;}
  else if(date>today||!taskOccurs(task,date))return false;
  const done={...(task.done||{})};
  if(done[date]){delete done[date];taskRecordChange(task,"reopened",date);}
  else{done[date]=new Date().toISOString();taskRecordChange(task,"completed",date);}
  task.done=done;
  taskPersist();
  globalThis.MihwerSystemLog?.record("tasks",done[date]?"completed":"reopened",task.name);
  return true;
}
function taskPostpone(id,days){
  const task=recurringTasks.find(item=>item.id===id);
  if(!task||task.recurrence!=="none"||!Number.isInteger(days))return false;
  const today=zoneDate(),base=task.date<today?today:task.date;
  task.date=taskAddDays(base,days);
  taskRecordChange(task,"postponed",task.date);
  taskPersist();
  globalThis.MihwerSystemLog?.record("tasks","updated",task.name);
  return true;
}
function taskDetail(id){
  const task=recurringTasks.find(item=>item.id===id);
  if(!task)return;
  const today=zoneDate(),due=taskNext(task,today),status=taskStatus(task,today);
  const doneKey=task.recurrence==="none"?task.date:today,isDone=!!task.done?.[doneKey];
  const locked=task.recurrence!=="none"&&due>today;
  const canPostpone=task.recurrence==="none";
  const history=(task.history||[]).slice(-8).reverse();
  dialogTitle.textContent=task.name;
  dialogContent.innerHTML=`<section class="task-detail-summary prio-${taskPriorities.values.indexOf(task.priority)+1}">
      <div class="task-detail-chips"><span class="task-priority-chip">${esc(taskPriorityLabel(task.priority))}</span><span>${esc(pathName(task.pathId))}</span><span>${esc(taskRecurrenceLabel(task))}</span></div>
      <strong>${esc(tt(status==="done"?"done":status==="overdue"?"overdue":"open"))} · <bdi>${esc(taskDateLabel(due))}</bdi>${task.time?` · <bdi dir="ltr">${esc(task.time)}</bdi>`:""}</strong>
      ${task.notes?`<p>${esc(task.notes)}</p>`:""}
    </section>
    <div class="task-detail-actions">${locked?"":`<button type="button" class="${isDone?"secondary":"primary"}" data-task-toggle="${esc(task.id)}" data-task-date="${esc(doneKey)}">${isDone?tt("reopen"):tt("complete")}</button>`}<button type="button" class="secondary" data-task-edit="${esc(task.id)}">${tt("edit")}</button><button type="button" class="secondary" data-task-archive="${esc(task.id)}">${tt("archive")}</button></div>
    ${locked?`<p class="muted">${tt("whenDue")}</p>`:""}
    ${canPostpone?`<div class="task-postpone-row"><span>${tt("postpone")}</span><button type="button" class="secondary" data-task-postpone="${esc(task.id)}" data-days="1">${tt("postponeOne")}</button><button type="button" class="secondary" data-task-postpone="${esc(task.id)}" data-days="7">${tt("postponeWeek")}</button></div>`:`<p class="muted">${tt("postponeNote")}</p>`}
    <p class="muted">${tt("recurrenceNote")}</p>
    ${taskNotesSection(task,doneKey,isDone)}
    <details class="utility-details"><summary>${tt("history")}</summary>${history.length?`<ul class="task-history-list">${history.map(item=>`<li><b>${esc(taskHistoryLabels[item.type]?.[language==="ar"?0:1]||item.type)}</b><span>${esc(item.detail||"")}</span><small dir="ltr">${esc(new Intl.DateTimeFormat(language==="ar"?"ar":"en",{dateStyle:"medium",timeStyle:"short"}).format(new Date(item.at)))}</small></li>`).join("")}</ul>`:`<p class="muted">${tt("noHistory")}</p>`}</details>
    <p class="muted">${tt("savedLocal")}</p>`;
  if(!dialog.open)dialog.showModal();
}
document.addEventListener("click",event=>{
  const later=event.target.closest("[data-task-note-later]");
  if(later){event.preventDefault();dialog.close();return;}
  const toggle=event.target.closest("[data-task-toggle]");
  if(toggle){
    event.preventDefault();event.stopPropagation();
    const id=toggle.dataset.taskToggle,date=toggle.dataset.taskDate,wasInDialog=!!toggle.closest("dialog");
    if(!taskToggle(id,date))return;
    const task=recurringTasks.find(item=>item.id===id),completed=!!task?.done?.[date];
    render();
    if(completed)taskCompletionNote(id,date);
    else if(wasInDialog)taskDetail(id);
    return;
  }
  const create=event.target.closest("[data-task-create-open]");
  if(create){event.preventDefault();taskForm();return;}
  const edit=event.target.closest("[data-task-edit]");
  if(edit){event.preventDefault();const task=recurringTasks.find(item=>item.id===edit.dataset.taskEdit);if(task)taskForm(task);return;}
  const detail=event.target.closest("[data-task-detail]");
  if(detail){event.preventDefault();taskDetail(detail.dataset.taskDetail);return;}
  const postpone=event.target.closest("[data-task-postpone]");
  if(postpone){
    event.preventDefault();
    const id=postpone.dataset.taskPostpone,days=Number(postpone.dataset.days);
    if(!taskPostpone(id,days))return;
    render();taskDetail(id);return;
  }
  const archive=event.target.closest("[data-task-archive]");
  if(archive){
    event.preventDefault();
    const task=recurringTasks.find(item=>item.id===archive.dataset.taskArchive);
    if(!task)return;
    task.archived=true;taskRecordChange(task,"archived");
    taskPersist();
    globalThis.MihwerSystemLog?.record("tasks","archived",task.name);
    dialog.close();render();taskShowNotice(task.name);return;
  }
  const restore=event.target.closest("[data-task-restore]");
  if(restore){
    event.preventDefault();
    const task=recurringTasks.find(item=>item.id===restore.dataset.taskRestore);
    if(!task)return;
    task.archived=false;taskRecordChange(task,"restored");
    taskPersist();
    globalThis.MihwerSystemLog?.record("tasks","restored",task.name);
    render();return;
  }
  const open=event.target.closest("[data-task-open]");
  if(open&&!event.target.closest("button")){event.preventDefault();taskDetail(open.dataset.taskOpen);}
});
document.addEventListener("submit",event=>{
  const form=event.target;
  if(form.matches("[data-task-note]")){
    event.preventDefault();
    const id=form.dataset.taskNote,date=form.dataset.noteDate;
    if(!taskSaveCompletionNote(id,date,form.elements.note.value))return;
    render();taskDetail(id);return;
  }
  if(!form.matches("[data-task-form]"))return;
  event.preventDefault();
  const data=new FormData(form),id=form.dataset.taskForm;
  const name=String(data.get("name")||"").trim(),date=String(data.get("date")||""),time=String(data.get("time")||""),
    pathId=String(data.get("path")||""),priority=String(data.get("priority")||""),
    recurrence=String(data.get("recurrence")||"none"),notes=String(data.get("notes")||"").trim();
  const days=data.getAll("days").map(Number),error=form.querySelector(".task-form-error");
  if(!name||name.length>100||!MihwerExtendedValidation.isDate(date)||!taskValidTime(time)||!taskPathValid(pathId)||!taskPriorityValid(priority)||!["none","daily","weekly"].includes(recurrence)||(recurrence==="weekly"&&!days.length)||notes.length>500){
    error.textContent=tt(taskValidTime(time)?"error":"timeError");return;
  }
  let task=id?recurringTasks.find(item=>item.id===id):null;
  if(id&&!task)return;
  if(task){
    const previousDate=task.date;
    Object.assign(task,{name,date,time,pathId,priority,recurrence,days:recurrence==="weekly"?days:[],notes});
    if(previousDate!==date&&task.done?.[previousDate]){delete task.done[previousDate];}
    taskRecordChange(task,"edited");
  }else{
    task={id:crypto.randomUUID(),name,pathId,priority,date,time,recurrence,days:recurrence==="weekly"?days:[],notes,archived:false,createdAt:new Date().toISOString(),done:{},history:[]};
    taskRecordChange(task,"created");
    recurringTasks.push(task);
  }
  taskPersist();
  globalThis.MihwerSystemLog?.record("tasks",id?"updated":"added",task.name);
  render();taskDetail(task.id);
});
render();
