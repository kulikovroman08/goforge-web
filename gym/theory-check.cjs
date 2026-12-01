// Check catalog/theory integrity and the media referenced by expanded lessons.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const context=vm.createContext({window:{}});
for(const f of ['catalog.js','theory.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context,{filename:f});
const {GOFORGE_GYM_CATALOG:catalog,GOFORGE_GYM_THEORY:theory}=context.window;
const ids=items=>items.map(x=>x.id);
assert.equal(new Set(ids(catalog)).size,catalog.length,'Duplicate catalog IDs');
assert.equal(new Set(ids(theory)).size,theory.length,'Duplicate theory IDs');
assert.deepEqual([...ids(theory)].sort(),[...ids(catalog)].sort(),'Theory/catalog IDs differ');
function media(ref,ext){
 assert.equal(typeof ref,'string');
 assert(ref.startsWith('./media/')&&ref.endsWith(ext)&&!ref.split('/').includes('..'),'Invalid media path: '+ref);
 return fs.readFileSync(path.join(__dirname,ref));
}
const {specs}=require('./tools/build-concurrency-media.cjs');
const specIDs=new Set(specs.map(s=>s.id));
assert.equal(specIDs.size,specs.length,'Duplicate concurrency media specs');
const usedSpecs=new Set();
function officialSource(url){
 try{const u=new URL(url);return u.protocol==='https:'&&(
  u.hostname==='go.dev'||u.hostname==='pkg.go.dev'||
  (u.hostname==='github.com'&&u.pathname.startsWith('/golang/go/')));
 }catch{return false}
}
let count=0;
for(const t of theory){
 assert(Array.isArray(t.theory)&&t.theory.length>=5,'Missing detailed theory: '+t.id);
 for(const [title,body,example] of t.theory){
  const label=t.id+' / '+title;
  assert(typeof title==='string'&&title.trim()&&typeof body==='string'&&body.trim(),'Empty section: '+label);
  if(!example)continue;
  for(const key of ['animation','still','alt','practice','code','production'])assert(typeof example[key]==='string'&&example[key].trim(),'Missing '+key+': '+label);
  assert(Number.isInteger(example.height)&&example.height>0,'Invalid height: '+label);
  const gif=media(example.animation,'.gif'),png=media(example.still,'.png');
  assert(gif.length>=13&&/^GIF8[79]a$/.test(gif.toString('ascii',0,6))&&gif[gif.length-1]===0x3b,'Invalid GIF: '+label);
  assert(png.length>=33&&png.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&png.toString('ascii',12,16)==='IHDR','Invalid PNG: '+label);
  // Expanded Concurrency lessons must have corresponding shared generator specs.
  if(t.id.startsWith('concurrency-')){
   assert(Array.isArray(t.sources)&&t.sources.some(officialSource),'Missing official Go source: '+t.id);
   const stem=example.animation.match(/^\.\/media\/concurrency-(.+)\.gif$/);
   assert(stem,'Invalid concurrency media name: '+label);
   const candidates=[stem[1],...(stem[1].startsWith('start-')?[stem[1].slice(6)]:[])].filter(id=>specIDs.has(id));
   assert.equal(candidates.length,1,'Missing or ambiguous generator spec: '+label);
   assert(!usedSpecs.has(candidates[0]),'Duplicate generator spec reference: '+label);
   usedSpecs.add(candidates[0]);
   assert.equal(example.still,example.animation.replace(/\.gif$/,'-still.png'),label);
   assert.equal(example.height,300,label);
   assert.equal(gif.readUInt16LE(6),600,label);
   assert.equal(gif.readUInt16LE(8),example.height,label);
   assert.equal(png.readUInt32BE(16),600,label);
   assert.equal(png.readUInt32BE(20),example.height,label);
  }
  count++;
 }
}
assert.equal(usedSpecs.size,specs.length,'Unreferenced concurrency generator specs');
console.log('Official source links and generator coverage: PASS ('+usedSpecs.size+' specs; link presence, not semantic verification)');
console.log('Theory media: PASS ('+theory.length+' lessons, '+count+' visual sections)');
