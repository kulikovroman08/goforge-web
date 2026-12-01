// Offline integration check for the browser source assembler.
// Run: node gym/runner-check.cjs
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const {concurrency,pool,go} = require('./fixture-pool.cjs');
const runner = require('./runner.js');
const baseDir = __dirname;
const source = fs.readFileSync(path.join(baseDir, 'practice/kata.go'), 'utf8');
const tests = fs.readFileSync(path.join(baseDir, 'practice/kata_test.go'), 'utf8');
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(baseDir, 'catalog.js'), 'utf8'), context);
const catalog = context.window.GOFORGE_GYM_CATALOG;
const app = fs.readFileSync(path.join(baseDir, 'app.js'), 'utf8');
const namesMatch = app.match(/const testNames=([^\n]+);/);
if (!namesMatch) throw new Error('Cannot discover per-task Go test names');
const testNames = JSON.parse(namesMatch[1]);
// Regression: a function returning chan struct{} must be removed in full.
const signatureStub='func DoneExample() <-chan struct{} { return nil }';
if(runner.stripTargetDeclarations(signatureStub+'\nfunc Other() {}',signatureStub).trim()!=='func Other() {}')throw Error('channel result signature parsing regression');
// Never count a failed test or a successful HTTP response as solved.
const pass=runner.summarize({IsTest:true,Status:0,TestsFailed:0,Errors:'',Events:[{Message:'--- PASS: TestFoo (0.00s)\nPASS\n'}]});
const fail=runner.summarize({IsTest:true,Status:1,TestsFailed:1,Errors:'',Events:[{Message:'--- FAIL: TestFoo (0.00s)\nFAIL\n'}]});
if(!pass.passed||fail.passed)throw new Error('Incorrect PASS/FAIL classification');
async function main(){
 const limit=concurrency();
 console.log('Compiling '+catalog.length+' starter fixtures with '+limit+' workers');
 const results=await pool(catalog,limit,async task=>{
  const testName=testNames[task.id];
  if(!testName)throw Error('Missing test name: '+task.id);
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'goforge-browser-'));
  try{
   const archive=runner.buildSource(task,task.starter,testName,source,tests);
   const delimiter='\n-- solution.go --\n',idx=archive.indexOf(delimiter);
   if(idx<0)throw Error('Invalid txtar sections for '+task.id);
   fs.writeFileSync(path.join(temp,'prog_test.go'),archive.slice(0,idx));
   fs.writeFileSync(path.join(temp,'solution.go'),archive.slice(idx+delimiter.length));
   await go(['test','-run','^$','.'],{cwd:temp,env:{...process.env,GO111MODULE:'off'},timeout:90000});
   console.log('OK',task.id);
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
 });
 let failed=0;
 results.forEach((r,i)=>{if(!r.ok){failed++;console.error('FAIL',catalog[i].id,String(r.error.stderr||r.error.message).slice(0,1400));}});
 console.log('Starter fixtures completed: '+results.length+'; failed: '+failed);
 if(failed)process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1;});
