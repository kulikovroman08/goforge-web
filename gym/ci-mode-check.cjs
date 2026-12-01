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
// Only a completed, successful job with every heavy step executed is a baseline.
const heavySteps = [
  'Run actions/setup-go@v5',
  'Compile Go kata tests (intentionally failing until solved)',
  'Compile every isolated online kata fixture',
  'Run new Core reference solutions and negative fixtures'
];
function isFullJob(job) {
  return job.name === 'verify' && job.status === 'completed' &&
    job.conclusion === 'success' && Array.isArray(job.steps) &&
    heavySteps.every(name => job.steps.some(s => s.name === name &&
      s.status === 'completed' && s.conclusion === 'success'));
}
function isCandidate(run, branch, head) {
  return run.event === 'push' && run.head_branch === branch &&
    run.status === 'completed' && run.conclusion === 'success' &&
    /^[0-9a-f]{40}$/.test(run.head_sha) && run.head_sha !== head &&
    Number.isSafeInteger(run.id) && run.id > 0;
}
async function findBaseline(ref, head, env, api, ancestor, diff) {
  const branch = ref.slice('refs/heads/'.length);
  const runs = await api('actions/workflows/gym-checks.yml/runs?branch=' +
    encodeURIComponent(branch) + '&event=push&status=success&per_page=100');
  if (!Array.isArray(runs.workflow_runs)) throw Error('invalid workflow response');
  for (const run of runs.workflow_runs) {
    if (!isCandidate(run, branch, head) || !ancestor(run.head_sha, head)) continue;
    // A baseline from a different CI implementation cannot certify this one.
    if (diff(run.head_sha, head).some(p => !allowed(p))) continue;
    const jobs = await api('actions/runs/' + run.id + '/jobs?filter=latest&per_page=100');
    if (!Array.isArray(jobs.jobs)) throw Error('invalid jobs response');
    if (jobs.jobs.some(isFullJob)) return run.head_sha;
  }
  return null;
}
function ancestor(base, head) {
  try {
    execFileSync('git',['merge-base','--is-ancestor',base,head],{stdio:'ignore'});
    return true;
  } catch { return false; }
}
async function githubAPI(path) {
  const {GITHUB_API_URL:url, GITHUB_REPOSITORY:repo, GITHUB_TOKEN:token} = process.env;
  if (!url || !repo || !token) throw Error('missing GitHub API configuration');
  const response = await fetch(url + '/repos/' + repo + '/' + path, {
    headers: {Authorization:'Bearer '+token, Accept:'application/vnd.github+json'},
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw Error('GitHub API HTTP '+response.status);
  return response.json();
}
async function main() {
  const {EVENT_NAME:event='', REF_NAME:ref='', BEFORE_SHA:before='', HEAD_SHA:head='', GITHUB_OUTPUT:output} = process.env;
  let full=true;
  if(event==='push' && ref.startsWith('refs/heads/feature/')) {
    try {
      if(!/^[0-9a-f]{40}$/.test(before)||/^0+$/.test(before)||! /^[0-9a-f]{40}$/.test(head))throw Error('unknown commit range');
      execFileSync('git',['merge-base','--is-ancestor',before,head],{stdio:'ignore'});
      const paths = changed(before,head);
      if (!fullRequired(event,ref,paths)) {
        const base = await findBaseline(ref,head,process.env,githubAPI,ancestor,changed);
        if (base) {
          console.log('Successful Full CI baseline:',base);
          full = false;
        } else console.log('No compatible successful Full CI baseline; using FULL');
      }
    } catch(e) {
      console.log('Cannot establish safe change range; using Full CI:',e.message);
    }
  }
  console.log('Verification mode:',full?'FULL':'FAST');
  if(!output)throw Error('Missing GITHUB_OUTPUT');
  fs.appendFileSync(output,'full='+full+'\n');
}
async function test() {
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
  const sha = 'a'.repeat(40), head = 'b'.repeat(40);
  const run = {id:1,event:'push',head_branch:'feature/concurrency-theory',
    status:'completed',conclusion:'success',head_sha:sha};
  const job = {name:'verify',status:'completed',conclusion:'success',
    steps:heavySteps.map(name=>({name,status:'completed',conclusion:'success'}))};
  const checks = [
    [run,job,true,['gym/theory.js'],sha],
    [run,{...job,steps:job.steps.slice(1)},true,['gym/theory.js'],null],
    [run,{...job,steps:job.steps.map(s=>({...s,conclusion:'skipped'}))},true,[],null],
    [run,{...job,conclusion:'failure'},true,[],null],
    [{...run,conclusion:'cancelled'},job,true,[],null],
    [{...run,status:'in_progress'},job,true,[],null],
    [{...run,head_branch:'feature/other'},job,true,[],null],
    [{...run,head_sha:head},job,true,[],null],
    [run,job,false,[],null],
    [run,job,true,['gym/practice/kata.go'],null],
    [run,job,true,['.github/workflows/gym-checks.yml'],null],
    [run,job,true,['gym/ci-mode-check.cjs'],null]
  ];
  for (const [r,j,a,p,expected] of checks) {
    const api = async path => path.startsWith('actions/workflows/') ?
      {workflow_runs:[r]} : {jobs:[j]};
    assert.equal(await findBaseline(ref,head,{},api,()=>a,()=>p),expected);
  }
  await assert.rejects(findBaseline(ref,head,{},async()=>{throw Error('API down');},()=>true,()=>[]));
  assert.equal(await findBaseline(ref,head,{},async()=>({workflow_runs:[]}),()=>true,()=>[]),null);
  console.log('CI mode policy: PASS ('+(cases.length+checks.length+2)+' cases)');
}
if(require.main===module){(process.argv.includes('--test')?test():main()).catch(e=>{console.error(e);process.exitCode=1;});}
module.exports={allowed,fullRequired,test};
