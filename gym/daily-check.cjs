const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),M=require('./daily-model.js');
const ctx={window:{}};vm.createContext(ctx);for(const f of ['catalog.js','quiz-bank.js'])vm.runInContext(fs.readFileSync(__dirname+'/'+f,'utf8'),ctx);
const catalog=ctx.window.GOFORGE_GYM_CATALOG,rows=M.pool(catalog,ctx.window.GOFORGE_GYM_QUIZ_BANK);
assert(rows.length>=M.concepts.length);assert.equal(new Set(rows.map(q=>q.id)).size,rows.length);
for(const c of M.concepts)assert(c.task===null||catalog.some(t=>t.id===c.task),'Unknown task: '+c.task);
for(const q of rows){assert(q.options[q.correct]);assert(q.explanation);assert.equal(new Set(q.options).size,q.options.length)}
const state={seen:{},stats:{}},now=100000,first=M.nextQuestions(rows,state,7,now,()=>0.3);assert.equal(first.length,7);assert.equal(new Set(first.map(q=>q.concept)).size,7);
for(const q of first){assert.equal(q.choices.filter(x=>x.correct).length,1);M.record(state,q,true,now)}
const second=M.nextQuestions(rows,state,7,now+1,()=>0.3);assert(second.every(q=>!first.some(f=>f.id===q.id)));
M.record(state,first[0],false,now);assert.equal(state.stats[first[0].concept].streak,0);assert.equal(state.stats[first[0].concept].due,now+10800000);
for(let n=0;n<(M.TEMPLATE_COUNT*83);n++){const e=M.exercise(n);assert(e.code&&e.answer&&e.explanation)}
assert.equal(new Set(Array.from({length:(M.TEMPLATE_COUNT*83)},(_,n)=>M.exercise(n).code)).size,(M.TEMPLATE_COUNT*83));
assert(M.concepts.length>=75);
assert(rows.filter(q=>q.interview).length>=400);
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

for(let k=0;k<M.TEMPLATE_COUNT;k++){const s={stats:{},seen:{},practiceVariants:{},practiceHistory:{}},e=M.exercise(k);for(let n=0;n<3;n++){const r=M.gradePractice(s,e,n,'__wrong__',now+n);assert.equal(r.finished,n===2);assert.equal(Boolean(r.answer),n===2);if(n<2)assert(r.hint)}assert.equal(s.stats[e.concept].streak,0);const retry=M.retryExercise(s,e,now+4);assert.equal(retry.concept,e.concept);assert(retry.code!==e.code);const ok=M.gradePractice(s,retry,0,retry.answer,now+5);assert(ok.ok)}

for(const k of [26,28]){const e=M.exercise(k),s={practiceVariants:{[k]:1},practiceHistory:{}};const r=M.retryExercise(s,e);assert(r.concept===e.concept);assert(r.code!==e.code);assert(M.retryExercise(s,r).code!==r.code)}

for(let k=30;k<M.TEMPLATE_COUNT;k++){const e=M.exercise(k);assert(e.hints.length===2);assert(e.walkthrough.length>=3);assert(!e.options)}
