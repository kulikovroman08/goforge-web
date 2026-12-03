const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),M=require('./daily-model.js');
const ctx={window:{}};vm.createContext(ctx);for(const f of ['catalog.js','quiz-bank.js'])vm.runInContext(fs.readFileSync(__dirname+'/'+f,'utf8'),ctx);
const catalog=ctx.window.GOFORGE_GYM_CATALOG,rows=M.pool(catalog,ctx.window.GOFORGE_GYM_QUIZ_BANK);
assert(rows.length>=M.concepts.length);assert.equal(new Set(rows.map(q=>q.id)).size,rows.length);
for(const c of M.concepts)assert(c.task===null||catalog.some(t=>t.id===c.task),'Unknown task: '+c.task);
for(const q of rows){assert(q.options[q.correct]);assert(q.explanation);assert.equal(new Set(q.options).size,q.options.length)}
const state={seen:{},stats:{}},now=100000,first=M.nextQuestions(rows,state,7,now,()=>0.3);assert.equal(first.length,7);assert.equal(new Set(first.map(q=>q.concept)).size,7);
for(const q of first){assert.equal(q.choices.filter(x=>x.correct).length,1);M.record(state,q,true,now)}
const second=M.nextQuestions(rows,state,7,now+1,()=>0.3);assert(second.every(q=>!first.some(f=>f.id===q.id)));
M.record(state,first[0],false,now);assert.equal(state.stats[first[0].concept].theory.streak,0);assert.equal(state.stats[first[0].concept].theory.due,now+10800000);
for(let n=0;n<(M.TEMPLATE_COUNT*83);n++){const e=M.exercise(n);assert(e.code&&e.answer&&e.explanation)}
assert.equal(new Set(Array.from({length:(M.TEMPLATE_COUNT*83)},(_,n)=>M.exercise(n).code)).size,(M.TEMPLATE_COUNT*83));
assert(M.concepts.length>=75);
assert(rows.filter(q=>q.interview).length>=156);
assert.equal(M.TEMPLATE_COUNT,100);
assert(new Set(Array.from({length:M.TEMPLATE_COUNT},(_,n)=>M.exercise(n).concept)).size>=40);
for(const c of M.concepts)assert(rows.filter(q=>q.concept===c.id&&q.interview).length>=2);
const repeatState={seen:{},stats:{},recentConcepts:[]};
const group=rows.filter(q=>q.concept==='slice');
const shown=new Set();
for(let i=0;i<group.length;i++){
 const [q]=M.nextQuestions(group,repeatState,1,now+i,()=>0.3);
 assert(!shown.has(q.id),'Repeated wording before exhaustion');shown.add(q.id);M.markShown(repeatState,q,now+i);
}
assert.equal(M.nextQuestions(group,repeatState,7,now+100).length,1);
repeatState.recentConcepts=first.map(q=>q.concept);
const fresh=M.nextQuestions(rows,repeatState,7,now+100);
assert(fresh.every(q=>!repeatState.recentConcepts.includes(q.concept)));
const practiceState={},templates=new Set();
for(let i=0;i<M.TEMPLATE_COUNT;i++){
 const e=M.nextExercise(practiceState,[],now+i,()=>0.3);
 assert(!templates.has(e.template),'Repeated template before exhaustion');templates.add(e.template);
}
const e=M.nextExercise(practiceState,['slice','channel','map'],now+100);
assert(!['slice','channel','map'].includes(e.concept));
for(let n=0;n<(M.TEMPLATE_COUNT*83);n++){const e=M.exercise(n);assert(M.concepts.some(c=>c.id===e.concept));if(e.options){assert.equal(e.options.filter(o=>o===e.answer).length,1);assert(e.prompt&&e.fixedCode)}}
console.log('Daily model checks: PASS; questions='+rows.length);

for(let k=0;k<M.TEMPLATE_COUNT;k++){const s={stats:{},seen:{},practiceVariants:{},practiceHistory:{}},e=M.exercise(k);for(let n=0;n<3;n++){const r=M.gradePractice(s,e,n,'__wrong__',now+n);assert.equal(r.finished,n===2);assert.equal(Boolean(r.answer),n===2);if(n<2)assert(r.hint)}assert.equal(s.stats[e.concept].practice.streak,0);const retry=M.retryExercise(s,e,now+4);assert.equal(retry.concept,e.concept);assert(retry.code!==e.code);const ok=M.gradePractice(s,retry,0,retry.answer,now+5);assert(ok.ok)}

for(const k of [26,28]){const e=M.exercise(k),s={practiceVariants:{[k]:1},practiceHistory:{}};const r=M.retryExercise(s,e);assert(r.concept===e.concept);assert(r.code!==e.code);assert(M.retryExercise(s,r).code!==r.code)}

for(let k=0;k<M.TEMPLATE_COUNT;k++){const e=M.exercise(k);assert(e.hints.length===2);assert(e.walkthrough.length>=3);if(k>=30)assert(!e.options)}

const H=3600000,clock=1000000,rs={seen:{},stats:{}},p0=M.exercise(0);
const miss=M.gradePractice(rs,p0,0,'wrong',clock);
assert(!miss.finished);assert.equal(rs.stats.slice.practice.weak,true);assert.equal(rs.stats.slice.practice.attempts,0);
const assisted=M.gradePractice(rs,p0,1,p0.answer,clock+1);
assert(assisted.ok&&assisted.assisted);assert.equal(rs.stats.slice.practice.streak,0);assert.equal(rs.stats.slice.practice.due,clock+3*H);
const later=rs.stats.slice.practice.due;
M.gradePractice(rs,p0,0,p0.answer,clock+2);
assert.equal(rs.stats.slice.practice.streak,0);assert.equal(rs.stats.slice.practice.due,later);
const p1=M.retryExercise(rs,p0,clock+3);
assert(p1.assistedRetry);
M.gradePractice(rs,p1,0,p1.answer,clock+4,p1.assistedRetry);
assert.equal(rs.stats.slice.practice.streak,0);assert.equal(rs.stats.slice.practice.due,later);
rs.recentConcepts=['slice'];
const sq=rows.find(q=>q.concept==='slice');
assert.equal(M.skillStats(rs,'slice','theory'),undefined);
M.record(rs,sq,true,later);
M.record(rs,sq,true,later+24*H);
assert.equal(rs.stats.slice.theory.streak,2);
assert.equal(rs.stats.slice.practice.weak,true);
assert.equal(rs.stats.slice.practice.streak,0);
assert.equal(M.nextExercise(rs,[],later,()=>0.3,'review').concept,'slice');
assert.equal(M.nextExercise({stats:{}},[],later,()=>0.3,'review'),null);
assert.equal(M.nextExercise(rs,['slice'],later,()=>0.3).concept,'slice');
M.gradePractice(rs,p0,0,p0.answer,later);
assert.equal(rs.stats.slice.practice.streak,1);assert(rs.stats.slice.practice.weak);assert.equal(rs.stats.slice.practice.due,later+24*H);
M.gradePractice(rs,p0,0,p0.answer,later+1);
assert.equal(rs.stats.slice.practice.streak,1);
M.gradePractice(rs,p0,0,p0.answer,later+24*H);
assert.equal(rs.stats.slice.practice.streak,2);assert.equal(rs.stats.slice.practice.weak,false);assert.equal(rs.stats.slice.practice.due,later+96*H);
const legacy={seen:{},stats:{map:{streak:0,attempts:2,correct:0,due:clock}}};
assert.equal(M.reviewStatus(M.skillStats(legacy,'map','practice'),clock),'weak-due');assert.equal(M.reviewSummary(legacy,clock).weak,1);
M.record(legacy,{id:'practice:3',concept:'map'},true,clock);
assert(legacy.stats.map.practice.weak&&legacy.stats.map.practice.streak===1);
assert.equal(legacy.stats.map.legacy.attempts,2);
assert.equal(legacy.stats.map.theory.streak,0);
assert.equal(M.skillStats(JSON.parse(JSON.stringify(legacy)),'map','practice').streak,1);
console.log('Daily spaced review: PASS');

// Equivalent prompts in one concept are deduplicated without dropping cross-topic coverage.
const normQuestion=q=>q.question.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
assert.equal(new Set(rows.map(q=>q.concept+'|'+normQuestion(q)+'|'+q.options[q.correct].trim().toLowerCase())).size,rows.length);
const same=[{...rows[0],id:'duplicate-a',concept:'slice'},{...rows[0],id:'duplicate-b',concept:'map'}];
assert.equal(M.nextQuestions(same,{stats:{}},2,now,()=>0.3).length,1);

// SQL practice uses existing concept IDs and independent practice statistics.
assert.equal(M.SQL_PRACTICE.length,30);
for(const t of M.SQL_PRACTICE){assert(M.concepts.some(c=>c.id===t.concept));assert(t.answer&&t.hints.length===2&&t.walkthrough.length>=3)}
const sqlState={stats:{},seen:{}},sqlSeen=new Set();
for(let i=0;i<30;i++){const e=M.nextSqlExercise(sqlState,'all',now+i,()=>0.3);assert(!sqlSeen.has(e.sqlId));sqlSeen.add(e.sqlId)}
const sqle=M.sqlExercise('mvcc');M.record(sqlState,sqle,false,now);assert(M.skillStats(sqlState,'mvcc','practice').weak);assert.equal(M.skillStats(sqlState,'mvcc','theory'),undefined);
assert.equal(M.nextSqlExercise(sqlState,'review',now+10800000,()=>0.3).concept,'mvcc');
assert.equal(M.nextExercise({},[],now,()=>0.3,'all',[]),null);

assert.equal(M.BACKEND_CASES.length,38);
for(const t of M.BACKEND_CASES){assert(M.concepts.some(c=>c.id===t.concept));assert(t.answer&&t.hints.length===2&&t.walkthrough.length>=3)}
const mixed={stats:{},seen:{}},seenPractice=new Set();
for(let i=0;i<168;i++){const e=M.nextDailyExercise(mixed,[],now+i,()=>0.3);const key=e.sqlId?'sql:'+e.sqlId:e.caseId?'case:'+e.caseId:'go:'+e.template;assert(!seenPractice.has(key),key);seenPractice.add(key)}
const weakBackend={stats:{},seen:{}};M.record(weakBackend,M.backendExercise('redis-lock'),false,now);
assert.equal(M.nextDailyExercise(weakBackend,[],now+10800000,()=>0.3,'review').concept,'stampede');
assert.equal(M.nextDailyExercise(weakBackend,[],now+10800000,()=>0.3,'review',null,'Kafka'),null);
assert.equal(M.nextDailyExercise({},[],now,()=>0.3,'all',null,'PostgreSQL').backend,true);

const R=require('./daily-reading.js');assert.equal(R.groups["System Design"].length,10);for(const id of R.groups["System Design"]){assert(M.concepts.some(c=>c.id===id));assert(R.cards.some(c=>c.id===id&&c.followups.length===2));assert(rows.filter(q=>q.concept===id).length>=2)}
assert.equal(M.BACKEND_CASES.filter(c=>c.category==='Production').length,12);
assert.equal(M.nextDailyExercise({},[],now,()=>0.3,'all',null,'System Design').category,'System Design');

// Daily must never import contextless Guided Coding fragments or newly added, unreviewed questions.
assert(rows.every(q=>!q.question.includes('___')));
assert(!rows.some(q=>q.question==='return ___'));
const poisoned=[{id:'dedupe',quiz:[['Unreviewed fragment?',['a','b'],0,'x']]}];assert(!M.pool(poisoned,{}).some(q=>q.question==='Unreviewed fragment?'));
assert(rows.some(q=>q.question.includes('limit := 20')&&q.options[q.correct]==='20'));
const oral=M.interviewPool(R.cards);assert(oral.length>=264);assert(oral.every(q=>q.answer&&q.question&&!q.question.includes('___')));const oralState={};const oralA=M.nextInterview(oral,oralState,5,now,()=>0.3);for(const q of oralA)M.recordInterview(oralState,q,true,now);const oralB=M.nextInterview(oral,oralState,5,now+1,()=>0.3);assert(oralB.every(q=>!oralA.some(a=>a.id===q.id)));assert.equal(M.skillStats(oralState,oralA[0].concept,'theory'),undefined);
