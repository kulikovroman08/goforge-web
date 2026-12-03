'use strict';
(async()=>{
 const $=id=>document.getElementById(id);
 try {
 const responses=await Promise.all([fetch('./tasks.json'),fetch('./seed.sql')]);
 if(responses.some(r=>!r.ok))throw Error('Не удалось загрузить материалы');
 const tasks=await responses[0].json();
 $('seed').textContent=(await responses[1].text()).split('CREATE ROLE')[0];
 for(const t of tasks){const option=document.createElement('option');option.value=t.id;option.textContent=(t.mode==='experiment'?'Лаборатория · ':t.mode==='write'?'Запись · ':'Чтение · ')+t.title;$('task').append(option)}
 function show(){
 const t=tasks.find(t=>t.id===$('task').value);
 for(const d of document.querySelectorAll('section:nth-of-type(2) details'))d.open=false;
 $('title').textContent=t.title;$('prompt').textContent=t.prompt;$('answer').value='';
 $('command').textContent=t.mode==='experiment'?'python3 experiments.py '+t.id:'python3 check.py '+t.id+' solution.sql';
 $('answer').placeholder=t.mode==='experiment'?'Запиши свой прогноз до запуска эксперимента':'Напиши SQL';
 $('expected').textContent=(t.verify?'Контрольный запрос после выполнения:\n'+t.verify+'\n\n':'')+t.expected.map(r=>r.join(' | ')).join('\n');
 $('hint1').textContent=t.hints[0];$('hint2').textContent=t.hints[1];$('solution').textContent=t.mode==='experiment'?t.solution:t.solution.replace(/;?$/,';');
 $('steps').replaceChildren(...t.walkthrough.map(s=>{const li=document.createElement('li');li.textContent=s;return li}));
 }
 const requested=new URLSearchParams(location.search).get('task');if(tasks.some(t=>t.id===requested))$('task').value=requested;
 $('task').onchange=show;show();
 }catch(e){$('error').textContent=e.message}
})();
