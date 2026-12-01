const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),M=require('./daily-model.js');
const ctx={window:{}};vm.createContext(ctx);for(const f of ['catalog.js','quiz-bank.js'])vm.runInContext(fs.readFileSync(__dirname+'/'+f,'utf8'),ctx);
const catalog=ctx.window.GOFORGE_GYM_CATALOG,rows=M.pool(catalog,ctx.window.GOFORGE_GYM_QUIZ_BANK);
assert(rows.length>=M.concepts.length);assert.equal(new Set(rows.map(q=>q.id)).size,rows.length);
for(const c of M.concepts)assert(catalog.some(t=>t.id===c.task),'Unknown task: '+c.task);
for(const q of rows){assert(q.options[q.correct]);assert(q.explanation);assert.equal(new Set(q.options).size,q.options.length)}
const state={seen:{},stats:{}},now=100000,first=M.nextQuestions(rows,state,7,now,()=>0.3);assert.equal(first.length,7);assert.equal(new Set(first.map(q=>q.concept)).size,7);
for(const q of first){assert.equal(q.choices.filter(x=>x.correct).length,1);M.record(state,q,true,now)}
const second=M.nextQuestions(rows,state,7,now+1,()=>0.3);assert(second.every(q=>!first.some(f=>f.id===q.id)));
M.record(state,first[0],false,now);assert.equal(state.stats[first[0].concept].streak,0);assert.equal(state.stats[first[0].concept].due,now+10800000);
for(let n=0;n<830;n++){const e=M.exercise(n);assert(e.code&&e.answer&&e.explanation)}
assert.equal(new Set(Array.from({length:830},(_,n)=>M.exercise(n).code)).size,830);
assert(M.concepts.length>=40);
assert(rows.filter(q=>q.interview).length>=400);
assert.equal(new Set(Array.from({length:10},(_,n)=>M.exercise(n).concept)).size,9);
console.log('Daily model checks: PASS; questions='+rows.length);
