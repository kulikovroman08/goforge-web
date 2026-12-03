// Execute deterministic output templates and corrected concurrency examples.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process'),assert=require('node:assert/strict'),M=require('./daily-model.js');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'daily-go-'));
try {
 const imports=new Set(['fmt']),blocks=[],expected=[];
 for(const variant of [0,41,82])for(let kind=0;kind<M.TEMPLATE_COUNT;kind++){
  const e=M.exercise(kind+variant*M.TEMPLATE_COUNT);
  for(const p of e.imports||[])imports.add(p);
  const code=e.options?e.fixedCode:e.code;
  const answer=e.options?({mutex:'true false',waitgroup:'done',context:'done',closeowner:String(10+variant)})[e.concept]:e.answer;
  assert(code&&answer);
  // A function boundary ensures deferred output appears before the marker.
  blocks.push('func(){\n'+code+'\n}()\nfmt.Println("DAILY-END")');
  expected.push(answer.trim().replace(/\s+/g,' '));
 }
 for(const v of [0,41,82])for(const k of [26,28]){
 const e=M.alternateExercise(k+v*30);
 for(const p of e.imports||[])imports.add(p);
 blocks.push('func(){\n'+e.fixedCode+'\n}()\nfmt.Println("DAILY-END")');
 expected.push(e.fixedAnswer);
 }
 // Execute actual retry outputs/corrections, not just the initial templates.
 for(const v of [0,41,82])for(let k=0;k<M.TEMPLATE_COUNT;k++){
  const initial=M.exercise(k+v*M.TEMPLATE_COUNT);
  const state={practiceVariants:{[k]:v+1},practiceHistory:{}};
  const e=M.retryExercise(state,initial);
  for(const p of e.imports||[])imports.add(p);
  const code=e.options?e.fixedCode:e.code;
  const answer=e.options?(e.fixedAnswer||({mutex:'true false',waitgroup:'done',context:'done',closeowner:String(Number(e.fixedCode.match(/i<(\d+)/)?.[1]))})[e.concept]):e.answer;
  assert(code&&answer);
  blocks.push('func(){\n'+code+'\n}()\nfmt.Println("DAILY-END")');
  expected.push(answer.trim().replace(/\s+/g,' '));
 }
 const source='package main\nimport (\n'+[...imports].map(x=>JSON.stringify(x)).join('\n')+'\n)\nfunc main(){\n'+blocks.join('\n')+'\n}\n';
 const file=path.join(dir,'main.go');fs.writeFileSync(file,source);
 const out=execFileSync('go',['run','-race',file],{encoding:'utf8',timeout:180000});
 const actual=out.split('DAILY-END').map(x=>x.trim().replace(/\s+/g,' '));assert.equal(actual.pop(),'');assert.deepEqual(actual,expected);
 console.log('Daily Go examples: PASS; '+expected.length+' executed');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
