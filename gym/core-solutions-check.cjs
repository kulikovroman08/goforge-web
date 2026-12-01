'use strict';
const fs=require('fs'),os=require('os'),path=require('path'),vm=require('vm'),child=require('child_process');
const {concurrency,pool,go,testOutcome}=require('./fixture-pool.cjs');
const runner=require('./runner.js'),dir=__dirname,read=p=>fs.readFileSync(path.join(dir,p),'utf8');
const ctx={window:{}};for(const p of ['catalog.js','guided-content.js'])vm.runInNewContext(read(p),ctx);
const names=JSON.parse(read('app.js').match(/const testNames=([^\n]+);/)[1]);
const tasks=ctx.window.GOFORGE_GYM_CATALOG.filter(t=>t.id.startsWith('core-') || t.id.startsWith('advanced-') || t.id.startsWith('concurrency-') || ['errors','typednil','activity-methods','defer-cleanup','generic-unique'].includes(t.id));
const fixtures=tasks.flatMap(task=>{
 const guide=ctx.window.GOFORGE_GUIDES[task.id];
 if(!guide||!names[task.id])throw Error('Missing guide or test name: '+task.id);
 return [['solution',task.solution],['partial',guide.partial],['bug',guide.bug]].map(([kind,draft])=>({task,kind,draft}));
});
const source=read('practice/kata.go'),tests=read('practice/kata_test.go');
async function main(){
 const limit=concurrency();
 console.log('Verifying '+fixtures.length+' fixtures across '+tasks.length+' tasks with '+limit+' workers');
 const results=await pool(fixtures,limit,async ({task,kind,draft})=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'goforge-solutions-'));
  try{
   const archive=runner.buildSource(task,draft,names[task.id],source,tests);
   const delimiter='\n-- solution.go --\n',idx=archive.indexOf(delimiter);if(idx<0)throw Error('invalid archive');
   fs.writeFileSync(path.join(temp,'prog_test.go'),archive.slice(0,idx));fs.writeFileSync(path.join(temp,'solution.go'),archive.slice(idx+delimiter.length));
   const opts={cwd:temp,env:{...process.env,GO111MODULE:'off'},timeout:90000};
   await go(['test','-run','^$','.'],opts);
   const race=kind==='solution'&&task.id.startsWith('concurrency-');
   let result,exit=0;
   try{result=await go(['test','-json',...(race?['-race']:[]),'-count=1','-timeout=5s','-run','^'+names[task.id]+'$','.'],opts);}
   catch(e){if(e.code!==1||e.killed||e.signal)throw e;result=e;exit=1;}
   const pass=testOutcome(result,names[task.id]);
   if(pass!==(kind==='solution')||exit!==(pass?0:1))throw Error('unexpected test result: '+pass+'; exit='+exit);
   console.log('OK',task.id,kind);
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
 });
 const failed=results.reduce((n,r,i)=>{if(r.ok)return n;const f=fixtures[i];console.error('FAIL',f.task.id,f.kind,String(r.error.stderr||r.error.message).slice(0,1500));return n+1;},0);
 console.log('Fixtures completed: '+results.length+'; failed: '+failed);
 if(failed)process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1;});
