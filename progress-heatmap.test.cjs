"use strict";

const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");

function createHeatmap(){
  const context=vm.createContext({});
  for(const file of ["extended-validation.js","progress-contract.js","progress-engine.js","progress-heatmap.js"]){
    vm.runInContext(fs.readFileSync(require.resolve(`./${file}`),"utf8"),context,{filename:file});
  }
  return context.MihwerProgressHeatmap;
}

test("heatmap creates a rolling thirty-day range and aggregates tasks, habits, activities and extended work",()=>{
  const heatmap=createHeatmap();
  const model=heatmap.build({
    today:"2026-11-21",
    days:[{date:"2026-11-21",stations:[
      {id:"tasks",habit:false,tasks:[{id:"task-1",name:["مهمة","Task"],status:"done"},{id:"task-2",name:["مهمة أخرى","Another task"],status:"pending"}]},
      {id:"habits",habit:true,tasks:[{id:"habit-1",name:["عادة","Habit"],status:"done"}]}
    ],activities:[{id:"activity-1",title:"جلسة",status:"completed"}]}],
    extendedTasks:[{id:"extended-1",subtasks:[{id:"sub-1",name:"خطوة",date:"2026-11-21",status:"pending"},{id:"sub-2",name:"منجزة",date:"2026-11-20",completedDate:"2026-11-20",status:"completed",done:true}]}],
    habits:[{id:"recurring-1",name:"ماء",records:{"2026-11-21":{status:"completed"},"2026-11-20":{status:"incomplete"}}}]
  });
  assert.equal(model.days.length,30);
  assert.equal(model.start,"2026-10-23");
  assert.equal(model.today,"2026-11-21");
  const today=model.days.at(-1);
  assert.equal(today.total,6);
  assert.equal(today.completed,4);
  assert.equal(today.percent,67);
  assert.equal(today.tasks,3);
  assert.equal(today.habits,2);
  assert.equal(today.activities,1);
  assert.equal(model.days[28].completed,1);
});

test("heatmap uses requested inclusive color thresholds and treats days without activity as empty",()=>{
  const heatmap=createHeatmap();
  assert.equal(heatmap.colorFor(25,4),"low");
  assert.equal(heatmap.colorFor(26,4),"mid");
  assert.equal(heatmap.colorFor(50,4),"mid");
  assert.equal(heatmap.colorFor(51,4),"high");
  assert.equal(heatmap.colorFor(75,4),"high");
  assert.equal(heatmap.colorFor(76,4),"full");
  assert.equal(heatmap.colorFor(25.01,1000),"mid");
  assert.equal(heatmap.colorFor(50.01,1000),"high");
  assert.equal(heatmap.colorFor(75.01,1000),"full");
  assert.equal(heatmap.colorFor(null,0),"none");
  const model=heatmap.build({today:"2026-11-21",days:[],extendedTasks:[],habits:[]});
  assert.ok(model.days.every(day=>day.percent===null&&day.color==="none"));
});

test("daily record renders activity details safely and keeps empty-state clear",()=>{
  const heatmap=createHeatmap();
  const model=heatmap.build({
    today:"2026-11-21",
    days:[{date:"2026-11-21",stations:[{id:"s",habit:false,tasks:[{id:"t",name:"<script>",status:"done"}]}],activities:[]}],
    extendedTasks:[],habits:[]
  });

  const html=heatmap.renderDay(model,"2026-11-21",[
    {date:"2026-11-21",at:Date.UTC(2026,10,21,9),action:"completed",detail:"<img src=x>"}
  ]);
  assert.match(html,/progress-day-record/);
  assert.match(html,/&lt;script&gt;/);
  assert.match(html,/&lt;img src=x&gt;/);
  assert.doesNotMatch(html,/<script>|<img src=x>/);
  const empty=heatmap.renderDay(heatmap.build({today:"2026-11-21",days:[],extendedTasks:[],habits:[]}),"2026-11-21");
  assert.match(empty,/لا توجد عناصر مسجلة/);
  assert.match(empty,/لا توجد أحداث مسجلة/);
});

test("weekly progress filters categories, calculates weighted totals, and distinguishes missing data",()=>{
    const heatmap=createHeatmap();
    const model=heatmap.build({
      today:"2026-11-21",
      days:[
        {date:"2026-11-20",stations:[{id:"s1",habit:false,tasks:[{id:"a",name:"A",status:"done"}]}],activities:[]},
        {date:"2026-11-21",stations:[
          {id:"s2",habit:false,tasks:[{id:"b",name:"B",status:"pending"},{id:"c",name:"C",status:"pending"}]},
          {id:"s3",habit:true,tasks:[{id:"h",name:"H",status:"done"}]}
        ],activities:[]}
      ]
    });

    const tasks=heatmap.renderWeek(model,"tasks","en");
    assert.match(tasks,/Task progress/);
    assert.match(tasks,/>33%<\/strong>/);
    assert.match(tasks,/>1\/3<\/b>/);
    assert.equal((tasks.match(/class="activity-progress-day /g)||[]).length,7);
    assert.equal((tasks.match(/class="activity-progress-ring"/g)||[]).length,7);
    assert.doesNotMatch(tasks,/activity-progress-track|activity-progress-bar/);
    assert.match(tasks,/No data/);
    assert.match(tasks,/1\/1 · 100%/);
    const habits=heatmap.renderWeek(model,"habits","ar");
    assert.match(habits,/تطور العادات/);
    assert.match(habits,/>100%<\/strong>/);
    assert.match(habits,/>1\/1<\/b>/);
    assert.throws(()=>heatmap.renderWeek(model,"unknown"),/Invalid progress category/);
});

test("habit week shows each habit's actual records and excludes missing days from the rate",()=>{
  const heatmap=createHeatmap();
  const habits=[{id:"h",name:"<habit>",records:{
    "2026-11-20":{status:"completed"},
    "2026-11-21":{status:"incomplete"},
    "2026-11-19":{status:"skipped"}
  }}];
  const model=heatmap.build({today:"2026-11-21",habits});
  const html=heatmap.renderHabitWeek(model,habits,"en");
  assert.match(html,/>50%<\/strong>/);
  assert.match(html,/>1\/2<\/b>/);
  assert.match(html,/&lt;habit&gt;/);
  assert.doesNotMatch(html,/<habit>/);
  assert.equal((html.match(/class="habit-week-cell /g)||[]).length,7);
  assert.match(html,/2026-11-20 · Completed/);
  assert.match(html,/2026-11-21 · Partial/);
  assert.match(html,/2026-11-19 · No included record/);
  assert.doesNotMatch(html,/2026-11-19 · Partial/);
  assert.match(html,/No included record/);
  assert.match(heatmap.renderHabitWeek(model,[],"ar"),/لا توجد عادات محفوظة/);
});

test("habit tracker shows a fourteen-day matrix and a truthful trend without bridging missing days",()=>{
  const heatmap=createHeatmap();
  const habits=[{id:"same",name:"<Recurring>",records:{
    "2026-11-18":{status:"completed"},
    "2026-11-20":{status:"incomplete"},
    "2026-11-21":{status:"exempt"}
  }}];
  const model=heatmap.build({today:"2026-11-21",habits,days:[
    {date:"2026-11-20",stations:[{habit:true,tasks:[{id:"same",name:"Station",status:"done"}]}]}
  ]});
  const html=heatmap.renderHabitTracker(model,habits,"en",{today:"2026-11-21",selectedDate:"2026-11-20",screen:"activities"});
  assert.equal((html.match(/class="habit-grid-date/g)||[]).length,14);
  assert.equal((html.match(/class="habit-grid-cell /g)||[]).length,28);
  assert.match(html,/&lt;Recurring&gt;/);
  assert.match(html,/>Station<\/strong>/);
  assert.match(html,/data-progress-count="67"/);
  assert.match(html,/habit-grid-cell is-incomplete/);
  assert.match(html,/habit-grid-cell is-complete/);
  assert.match(html,/data-period-date="2026-11-20"[^>]+aria-pressed="true"/);
  assert.doesNotMatch(html,/<line /);
  assert.equal((html.match(/<circle /g)||[]).length,2);
  const empty=heatmap.renderHabitTracker(heatmap.build({today:"2026-11-21"}),[],"en");
  assert.match(empty,/No habits to display/);
  assert.match(empty,/No records to show a trend/);
});

test("navigable rings mark the actual today and selected date independently",()=>{
  const heatmap=createHeatmap();
  const model=heatmap.build({today:"2026-11-21"});
  const html=heatmap.renderWeek(model,"tasks","en",{today:"2026-11-20",selectedDate:"2026-11-19"});
  assert.equal((html.match(/data-tracker-date=/g)||[]).length,7);
  assert.match(html,/data-tracker-date="2026-11-19"[^>]+aria-pressed="true"/);
  assert.match(html,/is-today[\s\S]*?data-tracker-date="2026-11-20"[^>]+Today/);
  assert.match(html,/data-tracker-date="2026-11-21"[^>]+aria-pressed="false"/);
  const local=heatmap.renderWeek(model,"habits","en",{today:"2026-11-20",selectedDate:"2026-11-19",screen:"activities"});
  assert.equal((local.match(/data-period-date=/g)||[]).length,7);
  assert.equal((local.match(/data-period-screen="activities"/g)||[]).length,7);
  assert.match(local,/data-period-date="2026-11-19"[^>]+aria-pressed="true"/);
  assert.match(local,/is-today[\s\S]*?data-period-date="2026-11-20"[^>]+Today/);
  assert.doesNotMatch(local,/data-tracker-date=|activity-progress-total/);
  assert.match(local,/data-local-tracker-date value="2026-11-19"/);
  assert.match(html,/data-tracker-picker value="2026-11-19"/);
});

test("ring values and arc animate to their actual counts, or immediately with reduced motion",()=>{
  const frames=[];
  let reduced=false,arc="";
  const context=vm.createContext({
    matchMedia:()=>({matches:reduced}),
    performance:{now:()=>0},
    requestAnimationFrame:callback=>frames.push(callback)
  });
  vm.runInContext(fs.readFileSync(require.resolve("./progress-heatmap.js"),"utf8"),context);
  const ring={style:{setProperty:(name,value)=>{assert.equal(name,"--progress-value");arc=value;}}};
  const node={dataset:{progressCount:"75"},textContent:"75",isConnected:true,
    hasAttribute:name=>name==="data-progress-ring-percent",closest:()=>ring};
  const root={querySelectorAll:()=>[node]};
  context.MihwerProgressHeatmap.animate(root,"en");
  assert.equal(node.textContent,"0");
  assert.equal(arc,"0%");
  frames.shift()(310);
  assert.ok(Number(node.textContent)>0&&Number(node.textContent)<75);
  frames.shift()(620);
  assert.equal(node.textContent,"75");
  assert.equal(arc,"75%");
  reduced=true;
  node.textContent="0";arc="0%";
  context.MihwerProgressHeatmap.animate(root,"en");
  assert.equal(node.textContent,"75");
  assert.equal(arc,"75%");
  assert.equal(frames.length,0);
});
