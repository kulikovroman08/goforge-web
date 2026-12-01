'use strict';
// Fail closed: only known educational-media changes may use Fast CI.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const allowed = p => p === 'gym/theory.js' ||
  p === 'gym/tools/build-concurrency-media.cjs' ||
  /^gym\/media\/[a-zA-Z0-9_./-]+\.(gif|png)$/.test(p);
function fullRequired(event, ref, paths) {
  return event !== 'push' || !ref.startsWith('refs/heads/feature/') ||
    !Array.isArray(paths) || !paths.length || paths.some(p => !allowed(p));
}
function changed(base, head) {
  return execFileSync('git',['diff','--no-renames','--name-only','-z',base,head],
    {encoding:'utf8',maxBuffer:8*1024*1024}).split('\0').filter(Boolean);
}
function main() {
  const {EVENT_NAME:event='', REF_NAME:ref='', BEFORE_SHA:before='', HEAD_SHA:head='', GITHUB_OUTPUT:output} = process.env;
  let full=true;
  if(event==='push' && ref.startsWith('refs/heads/feature/')) {
    try {
      if(!/^[0-9a-f]{40}$/.test(before)||/^0+$/.test(before)||! /^[0-9a-f]{40}$/.test(head))throw Error('unknown commit range');
      execFileSync('git',['merge-base','--is-ancestor',before,head],{stdio:'ignore'});
      // Include all branch changes since main, not just the latest push.
      const base=execFileSync('git',['merge-base','refs/remotes/origin/main',head],{encoding:'utf8'}).trim();
      full=fullRequired(event,ref,[...new Set([...changed(before,head),...changed(base,head)])]);
    } catch(e) {
      console.log('Cannot establish safe change range; using Full CI:',e.message);
    }
  }
  console.log('Verification mode:',full?'FULL':'FAST');
  if(!output)throw Error('Missing GITHUB_OUTPUT');
  fs.appendFileSync(output,'full='+full+'\n');
}
function test() {
  const ref='refs/heads/feature/concurrency-theory';
  const cases=[
    ['push',ref,['gym/theory.js'],false],
    ['push',ref,['gym/theory.js','gym/media/concurrency-test.gif','gym/tools/build-concurrency-media.cjs'],false],
    ['push',ref,['gym/media/x.png','gym/catalog.js'],true],
    ['push',ref,['gym/practice/kata_test.go'],true],
    ['push',ref,['gym/runner.js'],true],
    ['push',ref,['gym/core-solutions-check.cjs'],true],
    ['push',ref,['.github/workflows/gym-checks.yml'],true],
    ['push',ref,['sw.js'],true],
    ['push',ref,['gym/media/evil.js'],true],
    ['push',ref,[],true],
    ['push',ref,null,true],
    ['push','refs/heads/main',['gym/theory.js'],true],
    ['push','refs/heads/other',['gym/theory.js'],true],
    ['pull_request',ref,['gym/theory.js'],true],
    ['workflow_dispatch',ref,['gym/theory.js'],true]
  ];
  for(const [event,branch,paths,expected] of cases)
    assert.equal(fullRequired(event,branch,paths),expected,JSON.stringify([event,branch,paths]));
  console.log('CI mode policy: PASS ('+cases.length+' cases)');
}
if(require.main===module){if(process.argv.includes('--test'))test();else main();}
module.exports={allowed,fullRequired,test};
