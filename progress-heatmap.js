"use strict";

globalThis.MihwerProgressHeatmap = (() => {
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  const validDate = value => {
    if(typeof value!=="string"||!datePattern.test(value))return false;
    const date=new Date(`${value}T12:00:00Z`);
    return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
  };
  const addDays=(date,amount)=>{
    const result=new Date(`${date}T12:00:00Z`);
    result.setUTCDate(result.getUTCDate()+amount);
    return result.toISOString().slice(0,10);
  };
  const copy={
    ar:{
      title:"إنجاز آخر 30 يوماً",subtitle:"المهام والعادات والأنشطة والإنجازات",
      serverTasksHabits:"حالة المهام الحالية حسب تاريخها وسجلات العادات؛ الأنشطة غير متصلة بعد.",
      serverTasks:"حالة المهام الحالية حسب تاريخها؛ بقية المصادر غير متاحة أو غير متصلة.",
      total:"إنجاز",completed:"مكتمل",habits:"العادات",tasks:"المهام",activities:"الأنشطة",
      legend:["٢٥٪ أو أقل","٢٦–٥٠٪","٥١–٧٥٪","أكثر من ٧٥٪"],noData:"لا توجد بيانات",
      dayRecord:"سجل اليوم",back:"الإعدادات",achievement:"إنجاز",items:"عناصر",
      noItems:"لا توجد عناصر مسجلة لهذا اليوم.",activitiesLog:"سجل النشاط",
      noEvents:"لا توجد أحداث مسجلة لهذا اليوم.",done:"مكتمل",open:"غير مكتمل",
      exempt:"مستثنى",percent:"نسبة الإنجاز",streak:"خلال 30 يوماً"
    },
    en:{
      title:"Last 30 days",subtitle:"Tasks, habits, activities and achievements",
      serverTasksHabits:"Current task status by task date and recorded habits; activities are not connected yet.",
      serverTasks:"Current task status by task date; other sources are unavailable or not connected yet.",
      total:"Achievements",completed:"Completed",habits:"Habits",tasks:"Tasks",activities:"Activities",
      legend:["25% or less","26–50%","51–75%","Over 75%"],noData:"No data",
      dayRecord:"Daily record",back:"Settings",achievement:"Achievements",items:"items",
      noItems:"No items recorded for this day.",activitiesLog:"Activity log",
      noEvents:"No events recorded for this day.",done:"Completed",open:"Incomplete",
      exempt:"Exempt",percent:"Completion rate",streak:"Over 30 days"
    }
  };
  const escape=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
  const text=(value,language)=>Array.isArray(value)?String(value[language==="ar"?0:1]??value[0]??""):String(value??"");
  function colorFor(percent,total){
    if(!total)return "none";
    if(percent<=25)return "low";
    if(percent<=50)return "mid";
    if(percent<=75)return "high";
    return "full";
  }
  function build({today,days=[],extendedTasks=[],habits=[]}){
    if(!validDate(today)||!Array.isArray(days)||!Array.isArray(extendedTasks)||!Array.isArray(habits))throw new Error("Invalid heatmap input");
    const start=addDays(today,-29),byDate=new Map();
    for(let offset=0;offset<30;offset++){
      const date=addDays(start,offset);
      byDate.set(date,{date,entries:[],completed:0,total:0,tasks:0,habits:0,activities:0});
    }
    const add=(date,category,id,name,completed,source="station")=>{
      if(!byDate.has(date)||typeof id!=="string"||!id||typeof completed!=="boolean")return;
      const record=byDate.get(date);
      record.entries.push({id,category,name,completed,source});
      record.total++;
      record[category]++;
      if(completed)record.completed++;
    };
    const uniqueDays=new Set();
    for(const day of days){
      if(!day||!validDate(day.date)||!Array.isArray(day.stations||[])||!Array.isArray(day.activities||[]))throw new Error("Invalid heatmap day");
      if(uniqueDays.has(day.date))throw new Error("Duplicate heatmap day");
      uniqueDays.add(day.date);
      for(const station of day.stations||[]){
        if(!station||!Array.isArray(station.tasks||[]))throw new Error("Invalid heatmap station");
        for(const task of station.tasks||[]){
          if(!task||task.archived||["cancelled","deferred"].includes(task.status))continue;
          if(!["done","pending","completed","incomplete"].includes(task.status))continue;
          add(day.date,station.habit?"habits":"tasks",task.id,task.name,["done","completed"].includes(task.status));
        }
      }
      for(const activity of day.activities||[]){
        if(!activity||["cancelled","archived"].includes(activity.status))continue;
        if(!["completed","scheduled","pending","incomplete"].includes(activity.status))continue;
        add(day.date,"activities",activity.id,activity.title,activity.status==="completed");
      }
    }
    for(const task of extendedTasks){
      if(!task||!Array.isArray(task.subtasks||[]))throw new Error("Invalid extended heatmap task");
      if(task.archived||task.status==="cancelled")continue;
      for(const subtask of task.subtasks||[]){
        if(!subtask||subtask.archived||subtask.status==="cancelled")continue;
        const completed=subtask.status==="completed"||subtask.done===true;
        const date=completed?subtask.completedDate:subtask.date;
        if(validDate(date))add(date,"tasks",subtask.id,subtask.name,completed);
      }
    }
    for(const habit of habits){
      if(!habit||typeof habit.id!=="string"||!habit.records||typeof habit.records!=="object"||Array.isArray(habit.records))throw new Error("Invalid heatmap habit");
      for(const [date,record] of Object.entries(habit.records)){
        if(!validDate(date)||!record||!["completed","incomplete"].includes(record.status))continue;
        add(date,"habits",habit.id,habit.name,record.status==="completed","recurring");
      }
    }
    const results=[...byDate.values()].map(day=>{
      const exactPercent=day.total?day.completed/day.total*100:null;
      const percent=exactPercent===null?null:Math.round(exactPercent);
      return {...day,percent,color:colorFor(exactPercent,day.total)};
    });
    const totals=results.reduce((sum,day)=>({
      completed:sum.completed+day.completed,total:sum.total+day.total,
      tasks:sum.tasks+day.tasks,habits:sum.habits+day.habits,activities:sum.activities+day.activities
    }),{completed:0,total:0,tasks:0,habits:0,activities:0});
    return {start,today,days:results,totals,percent:totals.total?Math.round(totals.completed/totals.total*100):null};
  }
  function render(model,language="ar"){
    const labels=copy[language]||copy.ar;
    const firstDay=language==="ar"?0:1;
    const lead=(new Date(`${model.start}T12:00:00Z`).getUTCDay()-firstDay+7)%7;
    const formatter=new Intl.DateTimeFormat(language==="ar"?"ar-SA-u-ca-gregory":"en-US",{weekday:"short",timeZone:"UTC"});
    const weekdayLabels=Array.from({length:7},(_,index)=>{
      const day=new Date(Date.UTC(2026,10,1+((firstDay+index)%7)));
      return `<span aria-hidden="true">${escape(formatter.format(day))}</span>`;
    }).join("");
    const cells=`${Array.from({length:lead},()=>'<span class="progress-heatmap-blank" aria-hidden="true"></span>').join("")}${model.days.map(day=>{
      const value=day.percent===null?labels.noData:`${day.percent}%`;
      const count=day.total?`${day.completed}/${day.total}`:labels.noData;
      const dateLocale=language==="ar"?"ar-SA-u-ca-gregory":"en-US";
      const dateLabel=new Intl.DateTimeFormat(dateLocale,{year:"numeric",month:"long",day:"numeric",timeZone:"UTC"}).format(new Date(`${day.date}T12:00:00Z`));
      return `<button type="button" class="progress-heatmap-cell level-${day.color}" data-progress-day="${day.date}" aria-label="${escape(dateLabel)} · ${escape(value)} · ${escape(count)}" title="${escape(dateLabel)} · ${escape(value)}"><span>${escape(new Intl.DateTimeFormat(dateLocale,{day:"numeric",timeZone:"UTC"}).format(new Date(`${day.date}T12:00:00Z`)))}</span>${day.percent!==null?`<small>${day.percent}%</small>`:""}</button>`;
    }).join("")}`;
    const percent=model.percent===null?"—":`<span data-progress-count="${model.percent}">0</span>%`;
    return `<section class="progress-heatmap" aria-labelledby="progress-heatmap-title">
      <header class="progress-heatmap-head"><div><p class="eyebrow">${escape(labels.streak)}</p><h3 id="progress-heatmap-title">${escape(labels.title)}</h3><p>${escape(model.source==="server-tasks-habits"?labels.serverTasksHabits:model.source==="server-tasks"?labels.serverTasks:labels.subtitle)}</p></div><strong class="progress-heatmap-rate">${percent}</strong></header>
      <div class="progress-heatmap-summary" aria-label="${escape(labels.total)}"><span>${escape(labels.total)}</span><b><span data-progress-count="${model.totals.completed}">0</span><small> / ${model.totals.total}</small></b></div>
      <div class="progress-heatmap-grid" role="group" aria-label="${escape(labels.title)}"><div class="progress-heatmap-weekdays">${weekdayLabels}</div><div class="progress-heatmap-days" style="--heatmap-leading:${lead}">${cells}</div></div>
      <div class="progress-heatmap-legend">${labels.legend.map((item,index)=>`<span><i class="level-${["low","mid","high","full"][index]}"></i>${escape(item)}</span>`).join("")}<span><i class="level-none"></i>${escape(labels.noData)}</span></div>
    </section>`;
  }
  function renderDatePicker(navigation,language="ar"){
    const label=language==="ar"?"انتقل إلى تاريخ":"Go to date";
    const attribute=navigation.screen?"data-local-tracker-date":"data-tracker-picker";
    return `<label class="tracker-date-picker"><span>${label}</span><input type="date" ${attribute} value="${escape(navigation.selectedDate)}" ${navigation.disabled?"disabled":""}></label>`;
  }
  function renderWeek(model,category,language="ar",navigation=null){
    if(!["tasks","habits"].includes(category))throw new Error("Invalid progress category");
    const ar=language==="ar";
    const title=category==="tasks"?(ar?"تطور المهام":"Task progress"):(ar?"تطور العادات":"Habit progress");
    const days=model.days.slice(-7);
    const summary=days.map(day=>{
      const entries=day.entries.filter(entry=>entry.category===category);
      const completed=entries.filter(entry=>entry.completed).length;
      return {date:day.date,total:entries.length,completed,percent:entries.length?Math.round(completed/entries.length*100):null};
    });
    const total=summary.reduce((sum,day)=>sum+day.total,0);
    const completed=summary.reduce((sum,day)=>sum+day.completed,0);
    const rate=total?`${Math.round(completed/total*100)}%`:"—";
    const locale=ar?"ar-SA-u-ca-gregory":"en-US";
    const cards=summary.map(day=>{
      const date=new Date(`${day.date}T12:00:00Z`);
      const weekday=new Intl.DateTimeFormat(locale,{weekday:"short",timeZone:"UTC"}).format(date);
      const number=new Intl.DateTimeFormat(locale,{day:"numeric",timeZone:"UTC"}).format(date);
      const label=new Intl.DateTimeFormat(locale,{weekday:"long",month:"long",day:"numeric",timeZone:"UTC"}).format(date);
      const status=day.percent===null?(ar?"لا بيانات":"No data"):`${day.completed}/${day.total} · ${day.percent}%`;
      const current=navigation?.today===day.date;
      const selected=navigation?.selectedDate===day.date;
      const ring=`<strong dir="ltr">${day.percent===null?"—":`<span data-progress-count="${day.percent}" data-progress-ring-percent>${day.percent}</span>%`}</strong>`;
      const dateAttributes=navigation?.screen
        ? `data-period-date="${day.date}" data-period-screen="${escape(navigation.screen)}"`
        : `data-tracker-date="${day.date}"`;
      const control=navigation
        ? `<button type="button" class="activity-progress-ring" ${dateAttributes} style="--progress-value:${day.percent??0}%" aria-label="${escape(label)} · ${escape(status)}${current?(ar?" · اليوم":" · Today"):""}" aria-pressed="${selected}" ${navigation.disabled?"disabled":""}>${ring}</button>`
        : `<div class="activity-progress-ring" style="--progress-value:${day.percent??0}%" role="img" aria-label="${escape(label)} · ${escape(status)}">${ring}</div>`;
      return `<div class="activity-progress-day ${day.percent===null?"is-empty":""} ${current?"is-today":""}" style="--day-color:var(--activity-progress-${date.getUTCDay()})">
        <span class="activity-progress-label">${escape(weekday)} <bdi>${escape(number)}</bdi></span>
        ${control}</div>`;
    }).join("");
    const caption=navigation
      ? (ar?"اختر يوماً لعرض تفاصيله؛ الشرطة تعني عدم وجود بيانات.":"Select a day to view its details; a dash means no data.")
      : (ar?`آخر ٧ أيام حتى ${model.today}؛ من العناصر المحمّلة فقط. الشرطة تعني عدم وجود بيانات.`:`Last 7 days through ${model.today}; loaded items only. A dash means no data.`);
    return `<section class="activity-progress-card" aria-label="${escape(title)}"><header><div><p>${ar?"نظرة على تطورك":"Your progress"}</p><h3>${escape(title)}</h3></div>${navigation?renderDatePicker(navigation,language):`<strong dir="ltr">${rate}</strong>`}</header>
      <p class="activity-progress-caption">${escape(caption)}${navigation?` <span class="activity-scroll-hint">${ar?"مرّر الأيام أفقياً عند الحاجة.":"Scroll the days horizontally if needed."}</span>`:""}</p><div class="activity-progress-grid">${cards}</div>
      ${navigation?"":`<p class="activity-progress-total">${ar?"المكتمل من المسجل":"Completed of recorded"} <b dir="ltr">${completed}/${total}</b></p>`}</section>`;
  }
  function renderHabitTracker(model,habits,language="ar",navigation=null){
    if(!Array.isArray(habits))throw new Error("Invalid habit tracker input");
    const ar=language==="ar",days=model.days.slice(-14),locale=ar?"ar-SA-u-ca-gregory":"en-US";
    const rows=new Map();
    for(const habit of habits)rows.set(`recurring:${habit.id}`,{name:habit.name,records:new Map()});
    for(const day of days){
      for(const entry of day.entries.filter(item=>item.category==="habits")){
        const key=`${entry.source}:${entry.id}`;
        if(!rows.has(key))rows.set(key,{name:entry.name,records:new Map()});
        rows.get(key).records.set(day.date,entry.completed);
      }
    }
    const attribute=navigation?.screen?"data-period-date":"data-tracker-date";
    const screen=navigation?.screen?` data-period-screen="${escape(navigation.screen)}"`:"";
    const dateLabel=date=>new Intl.DateTimeFormat(locale,{weekday:"short",day:"numeric",month:"short",timeZone:"UTC"}).format(new Date(`${date}T12:00:00Z`));
    const button=(date,contents,className,label)=>{
      const selected=navigation?.selectedDate===date,current=navigation?.today===date;
      const attrs=`class="${className}${current?" is-today":""}${selected?" is-selected":""}" style="--habit-color:var(--activity-progress-${new Date(`${date}T12:00:00Z`).getUTCDay()})"`;
      return navigation?`<button type="button" ${attrs} ${attribute}="${date}"${screen} aria-label="${escape(label)}" aria-pressed="${selected}" ${navigation.disabled?"disabled":""}>${contents}</button>`:`<span ${attrs} role="img" aria-label="${escape(label)}">${contents}</span>`;
    };
    const headings=days.map(day=>button(day.date,`<span>${escape(new Intl.DateTimeFormat(locale,{day:"numeric",timeZone:"UTC"}).format(new Date(`${day.date}T12:00:00Z`)))}</span>`,"habit-grid-date",`${dateLabel(day.date)}${day.date===navigation?.today?(ar?" · اليوم":" · Today"):""}`)).join("");
    const rowHtml=[...rows.values()].map(row=>`<div class="habit-grid-row"><strong>${escape(text(row.name,language))}</strong><div class="habit-grid-cells">${days.map(day=>{
      const status=row.records.get(day.date),label=status===undefined?(ar?"لا سجل":"No record"):status?(ar?"مكتمل":"Completed"):(ar?"غير مكتمل":"Incomplete");
      return button(day.date,status===true?"✓":status===false?"−":"","habit-grid-cell "+(status===undefined?"is-empty":status?"is-complete":"is-incomplete"),`${text(row.name,language)} · ${dateLabel(day.date)} · ${label}`);
    }).join("")}</div></div>`).join("");
    const totals=days.map(day=>{const values=[...rows.values()].map(row=>row.records.get(day.date)).filter(value=>value!==undefined);return values.length?values.filter(Boolean).length/values.length:null;});
    const recorded=totals.reduce((sum,_,index)=>sum+[...rows.values()].filter(row=>row.records.has(days[index].date)).length,0);
    const completed=[...rows.values()].reduce((sum,row)=>sum+[...row.records.values()].filter(Boolean).length,0);
    const rate=recorded?Math.round(completed/recorded*100):null;
    const points=totals.map((value,index)=>value===null?null:{x:6+index*88/(days.length-1),y:45-value*38});
    const segments=[];
    for(let i=1;i<points.length;i++)if(points[i-1]&&points[i])segments.push(`<line x1="${points[i-1].x}" y1="${points[i-1].y}" x2="${points[i].x}" y2="${points[i].y}"/>`);
    const dots=points.map(point=>point?`<circle cx="${point.x}" cy="${point.y}" r="0.8"/>`:"").join("");
    const graph=points.some(Boolean)?`<svg class="habit-trend" viewBox="0 0 100 50" preserveAspectRatio="none" role="img" aria-label="${ar?"اتجاه الإنجاز للأيام المسجلة":"Completion trend for recorded days"}"><defs><linearGradient id="habit-trend-gradient"><stop stop-color="#8468ff"/><stop offset=".5" stop-color="#62d5ba"/><stop offset="1" stop-color="#f56868"/></linearGradient></defs>${segments.join("")}${dots}</svg>`:`<p class="habit-trend-empty">${ar?"لا توجد سجلات لعرض الاتجاه.":"No records to show a trend."}</p>`;
    return `<section class="activity-progress-card habit-tracker-card" aria-label="${ar?"متابعة العادات":"Habit tracker"}">
      <header><div><p>${ar?"نظرة على تطورك":"Your progress"}</p><h3>${ar?"متابعة العادات":"Habit tracker"}</h3></div><div class="habit-tracker-head">${navigation?renderDatePicker(navigation,language):""}<strong dir="ltr">${rate===null?"—":`<span data-progress-count="${rate}">${rate}</span>%`}</strong></div></header>
      <p class="activity-progress-caption">${ar?"اختر يوماً لعرض تفاصيله؛ النسبة من السجلات المكتملة وغير المكتملة فقط.":"Select a day for details; the rate includes completed and incomplete records only."} <span class="activity-scroll-hint">${ar?"مرّر الجدول أفقياً عند الحاجة.":"Scroll the grid horizontally if needed."}</span></p>
      <div class="habit-grid-scroll"><div class="habit-grid"><div class="habit-grid-row habit-grid-heading"><span></span><div class="habit-grid-cells">${headings}</div></div>${rowHtml||`<p class="tracker-empty">${ar?"لا توجد عادات لعرضها.":"No habits to display."}</p>`}${graph}</div></div>
    </section>`;
  }
  function renderHabitWeek(model,habits,language="ar"){
    if(!Array.isArray(habits))throw new Error("Invalid habit week input");
    const ar=language==="ar",days=model.days.slice(-7);
    const included=record=>record?.status==="completed"||record?.status==="incomplete";
    const records=habits.flatMap(habit=>days.map(day=>habit.records[day.date]).filter(included));
    const completed=records.filter(record=>record.status==="completed").length;
    const rate=records.length?`${Math.round(completed/records.length*100)}%`:"—";
    const locale=ar?"ar-SA-u-ca-gregory":"en-US";
    const heading=days.map(day=>{
      const date=new Date(`${day.date}T12:00:00Z`);
      const weekday=new Intl.DateTimeFormat(locale,{weekday:"short",timeZone:"UTC"}).format(date);
      const number=new Intl.DateTimeFormat(locale,{day:"numeric",timeZone:"UTC"}).format(date);
      return `<span title="${escape(day.date)}">${escape(weekday)}<small>${escape(number)}</small></span>`;
    }).join("");
    const rows=habits.map(habit=>{
      const cells=days.map(day=>{
        const stored=habit.records[day.date],record=included(stored)?stored:null;
        const status=!record?(ar?"لا سجل محتسب":"No included record"):record.status==="completed"?(ar?"مكتمل":"Completed"):(ar?"جزئي":"Partial");
        return `<span class="habit-week-cell ${record?.status==="completed"?"is-complete":record?"is-partial":"is-empty"}" role="img" aria-label="${escape(text(habit.name,language))} · ${escape(day.date)} · ${escape(status)}" title="${escape(day.date)} · ${escape(status)}">${record?.status==="completed"?"✓":record?"◐":"—"}</span>`;
      }).join("");
      return `<div class="habit-week-row"><strong>${escape(text(habit.name,language))}</strong><div class="habit-week-days">${cells}</div></div>`;
    }).join("");
    return `<section class="activity-progress-card tracker-habits" aria-label="${ar?"متابعة العادات":"Habit tracker"}">
      <header><div><p>${ar?"نظرة على تطورك":"Your progress"}</p><h3>${ar?"متابعة العادات":"Habit tracker"}</h3></div><strong dir="ltr">${rate}</strong></header>
      <p class="activity-progress-caption">${ar?"آخر ٧ أيام؛ نسبة المكتمل من السجلات المكتملة والجزئية. الأيام غير المسجلة والمتجاوزة مستبعدة.":"Last 7 days; rate is completed among completed and partial records. Unrecorded and skipped days are excluded."}</p>
      ${habits.length?`<div class="habit-week"><div class="habit-week-heading"><div class="habit-week-days">${heading}</div></div>${rows}</div><p class="habit-week-legend">${ar?"✓ مكتمل · ◐ جزئي · — لا سجل محتسب":"✓ Completed · ◐ Partial · — No included record"}</p>`:`<p class="tracker-empty">${ar?"لا توجد عادات محفوظة.":"No saved habits."}</p>`}
      <p class="activity-progress-total">${ar?"المكتمل من المسجل":"Completed of recorded"} <b dir="ltr">${completed}/${records.length}</b></p>
    </section>`;
  }
  function renderDay(model,date,logEntries=[],language="ar"){
    const labels=copy[language]||copy.ar,day=model.days.find(item=>item.date===date);
    if(!day)throw new Error("Heatmap date is unavailable");
    if(!Array.isArray(logEntries))throw new Error("Invalid activity log entries");
    const dateLabel=new Intl.DateTimeFormat(language==="ar"?"ar-SA-u-ca-gregory":"en-US",{year:"numeric",month:"long",day:"numeric",weekday:"long",timeZone:"UTC"}).format(new Date(`${date}T12:00:00Z`));
    const categoryLabels={tasks:labels.tasks,habits:labels.habits,activities:labels.activities};
    const groups=["tasks","habits","activities"].map(category=>{
      const entries=day.entries.filter(entry=>entry.category===category);
      if(!entries.length)return "";
      return `<section class="progress-record-group"><h3>${escape(categoryLabels[category])}<b>${entries.length}</b></h3><ul>${entries.map(entry=>`<li class="${entry.completed?"is-complete":"is-open"}"><span class="progress-record-status" aria-hidden="true">${entry.completed?"✓":"·"}</span><span>${escape(text(entry.name,language))}</span><small>${escape(labels[entry.completed?"done":"open"])}</small></li>`).join("")}</ul></section>`;
    }).join("");
    const events=[...logEntries].filter(entry=>entry&&entry.date===date).sort((a,b)=>a.at-b.at);
    const logMarkup=events.length?`<ul class="progress-event-list">${events.map(entry=>{
      const time=Number.isFinite(entry.at)?new Intl.DateTimeFormat(language==="ar"?"ar":"en-US",{hour:"numeric",minute:"2-digit"}).format(entry.at):"";
      const detail=entry.detail?` · ${escape(entry.detail)}`:"";
      const action=entry.action==="completed"?labels.done:entry.action==="added"?(language==="ar"?"أُضيف":"Added"):entry.action==="updated"?(language==="ar"?"عُدّل":"Updated"):entry.action;
      return `<li><time>${escape(time)}</time><span>${escape(action)}${detail}</span></li>`;
    }).join("")}</ul>`:`<p class="progress-record-empty">${escape(labels.noEvents)}</p>`;
    const rate=day.percent===null?"—":`<span data-progress-count="${day.percent}">0</span>%`;
    const ratio=day.percent===null?0:day.percent;
    const totalLabel=language==="ar"?"العناصر المسجلة":"Recorded items";
    return `<section class="progress-day-record" aria-labelledby="progress-day-title">
      <button type="button" class="progress-record-back" data-utility="settings">‹ ${escape(labels.back)}</button>
      <header class="progress-record-head"><div><p class="eyebrow">${escape(labels.dayRecord)}</p><h2 id="progress-day-title">${escape(dateLabel)}</h2></div><div class="progress-record-ring" style="--record-progress:${ratio}"><strong>${rate}</strong></div></header>
      <div class="progress-record-metrics"><article><small>${escape(labels.achievement)}</small><b data-progress-count="${day.completed}">0</b></article><article><small>${escape(totalLabel)}</small><b data-progress-count="${day.total}">0</b></article><article><small>${escape(labels.tasks)}</small><b data-progress-count="${day.tasks}">0</b></article><article><small>${escape(labels.habits)}</small><b data-progress-count="${day.habits}">0</b></article></div>
      ${day.entries.length?`<div class="progress-record-groups">${groups}</div>`:`<p class="progress-record-empty">${escape(labels.noItems)}</p>`}
      <details class="progress-record-activity"><summary>${escape(labels.activitiesLog)}<b>${events.length}</b></summary>${logMarkup}</details>
    </section>`;
  }
  function animate(root=document,language="ar"){
    const reduced=globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    root.querySelectorAll("[data-progress-count]").forEach(node=>{
      const target=Number(node.dataset.progressCount);
      if(!Number.isFinite(target)||target<0){throw new Error("Invalid progress count");}
      const formatter=new Intl.NumberFormat(language==="ar"?"ar-SA":"en-US");
      const ring=node.hasAttribute("data-progress-ring-percent")?node.closest(".activity-progress-ring"):null;
      const update=value=>{node.textContent=formatter.format(value);if(ring)ring.style.setProperty("--progress-value",`${value}%`);};
      if(reduced||target===0){update(target);return;}
      const start=globalThis.performance.now(),duration=620;
      update(0);
      const frame=now=>{
        if(!node.isConnected)return;
        const ratio=Math.min(1,(now-start)/duration);
        const eased=1-Math.pow(1-ratio,3);
        update(Math.round(target*eased));
        if(ratio<1)globalThis.requestAnimationFrame(frame);
      };
      globalThis.requestAnimationFrame(frame);
    });
  }
  return {build,render,renderWeek,renderDatePicker,renderHabitTracker,renderHabitWeek,renderDay,colorFor,animate};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=globalThis.MihwerProgressHeatmap;
