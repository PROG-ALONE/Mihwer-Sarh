"use strict";

const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");

test("local activities render one navigable calendar week for tasks and habits",()=>{
  const state={stations:[
    {id:"s",tasks:[{id:"t",name:"Task",time:10,status:"done"}]},
    {id:"h",habit:true,tasks:[{id:"h1",name:"Habit",time:20,status:"pending"}]}
  ],activities:[]};
  const context=vm.createContext({
    selectedDate:"2026-11-18",activityFilter:"tasks",language:"en",
    days:new Map([["2026-11-18",state]]),livingState:()=>state,
    zoneDate:()=>"2026-11-20",header:()=>"",pt:key=>key,lt:key=>key,
    esc:value=>String(value),activityRow:()=>"entry",extendedSection:()=>"",
    recurringSection:()=>"<section>recurring</section>"
  });
  vm.runInContext(fs.readFileSync(require.resolve("./progress-heatmap.js"),"utf8"),context);
  const source=fs.readFileSync(require.resolve("./paths-lab.js"),"utf8");
  const start=source.indexOf("function activitiesView() {");
  const end=source.indexOf('\ndocument.addEventListener("click",event=>{',start);
  assert.ok(start>=0&&end>start);
  vm.runInContext(source.slice(start,end),context);
  for(const category of ["tasks","habits"]){
    context.activityFilter=category;
    const html=context.activitiesView();
    assert.equal((html.match(/data-period-date=/g)||[]).length,category==="tasks"?7:28);
    assert.equal((html.match(/<section class="activity-progress-card(?: |")/g)||[]).length,1);
    assert.match(html,/data-period-date="2026-11-18"[^>]+aria-pressed="true"/);
    assert.match(html,/is-today[\s\S]*?data-period-date="2026-11-20"/);
    assert.doesNotMatch(html,/data-local-week|tracker-week-nav/);
    assert.match(html,/class="activity-progress-card(?: |")[\s\S]*class="tracker-date-picker"/);
    assert.match(html,/data-local-tracker-date value="2026-11-18"/);
    assert.doesNotMatch(html,/activity-week-strip|activity-overview|data-tracker-date/);
    assert.match(html,category==="tasks"?/data-progress-count="100"/:/habit-grid-cell is-incomplete/);
  }
});
