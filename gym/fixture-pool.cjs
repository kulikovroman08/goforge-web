'use strict';
const os=require('node:os');
const {execFile}=require('node:child_process');
const assert=require('node:assert/strict');
// Bounded process pool. Each caller owns a separate temporary fixture directory.
function concurrency(env=process.env, cpus=os.availableParallelism?.()||os.cpus().length){
 const value=env.GOFORGE_TEST_WORKERS;
 if(value!==undefined && !/^[1-8]$/.test(value))throw Error('GOFORGE_TEST_WORKERS must be 1..8');
 return value===undefined?Math.max(1,Math.min(4,cpus)):Number(value);
}
async function pool(items,limit,run){
 if(!Number.isInteger(limit)||limit<1)throw Error('invalid pool size');
 let next=0;
 const results=new Array(items.length);
 await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{
  while(next<items.length){
   const index=next++;
   try{await run(items[index],index);results[index]={ok:true};}
   catch(error){results[index]={ok:false,error};}
  }
 }));
 return results;
}
function go(args,opts){
 return new Promise((resolve,reject)=>execFile('go',args,{...opts,maxBuffer:4*1024*1024},(error,stdout,stderr)=>{
  if(error){error.stdout=stdout;error.stderr=stderr;reject(error);}
  else resolve({stdout,stderr});
 }));
}
// Require actual named test execution and failure, not a compiler error, panic
// before the test starts, or an infrastructure failure masquerading as a negative.
function testOutcome(result,name){
 const lines=String(result.stdout||'').split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line));
 const events=lines.filter(e=>e.Test===name);
 if(!events.some(e=>e.Action==='run'))throw Error('named test did not run: '+name);
 const terminal=events.filter(e=>['pass','fail','skip'].includes(e.Action));
 if(terminal.length!==1||terminal[0].Action==='skip')throw Error('invalid test outcome: '+name);
 return terminal[0].Action==='pass';
}
async function selfTest(){
 assert.equal(concurrency({},1),1);assert.equal(concurrency({},16),4);
 assert.equal(concurrency({GOFORGE_TEST_WORKERS:'2'},16),2);
 assert.throws(()=>concurrency({GOFORGE_TEST_WORKERS:'0'},16));
 let active=0,peak=0,seen=[];
 const items=Array.from({length:23},(_,i)=>i);
 const results=await pool(items,3,async i=>{
  active++;peak=Math.max(peak,active);seen.push(i);
  await new Promise(r=>setImmediate(r));active--;
  if(i===7)throw Error('expected');
 });
 assert.equal(peak,3);assert.deepEqual(seen.sort((a,b)=>a-b),items);
 assert.equal(results.filter(r=>!r.ok).length,1);assert.equal(results[7].ok,false);
 const sample=(action)=>({stdout:[{Test:'TestX',Action:'run'},{Test:'TestX',Action:action}].map(JSON.stringify).join('\n')});
 assert.equal(testOutcome(sample('pass'),'TestX'),true);
 assert.equal(testOutcome(sample('fail'),'TestX'),false);
 assert.throws(()=>testOutcome(sample('skip'),'TestX'));
 assert.throws(()=>testOutcome({stdout:'{"Action":"fail"}'},'TestX'));
 console.log('Fixture pool self-test: PASS');
}
module.exports={concurrency,pool,go,testOutcome};
if(require.main===module)selfTest().catch(e=>{console.error(e);process.exitCode=1;});
