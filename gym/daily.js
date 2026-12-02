(()=>{'use strict';
const M=window.GoForgeDaily,host=document.getElementById('daily'),KEY='goforge-daily-v1';
let state={seen:{},stats:{},sessions:0,variant:0,dates:{},recentConcepts:[],practiceHistory:{},practiceVariants:{}},storageOK=true;
try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&s.seen&&s.stats)state={...state,...s}}catch{storageOK=false}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch{storageOK=false}}
const rows=M.pool(window.GOFORGE_GYM_CATALOG||[],window.GOFORGE_GYM_QUIZ_BANK||{});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const day=()=>new Date().toLocaleDateString('sv-SE');let session=null;const reading=window.GoForgeReading.cards;
function render(html){host.innerHTML=html+(!storageOK?'<p class="bad">Хранилище недоступно: прогресс может не сохраниться.</p>':'')}
function btn(label,fn){const b=document.createElement('button');b.textContent=label;b.className='primary';b.onclick=fn;host.append(b);return b}
function home(){session=null;render('<section><h2>Повторение знаний</h2><p>Читай тезисы, ответы и production-разборы независимо от тестов.</p><p>'+reading.length+' расширенных карточек · '+M.concepts.length+' тем в банке · '+rows.length+' тестовых записей</p><p>Завершено смешанных тренировок: '+state.sessions+'</p></section>');
btn('Обязательные знания · 10 минут',()=>readMode('must'));btn('Собеседования · вопросы и ответы',()=>readMode('answers'));btn('Production · проблемы и решения',()=>readMode('prod'));btn('Тесты · отдельная тренировка',()=>start('tests'));btn('Практические задачи · отдельно',standalonePractice);btn('Повторить ошибки',()=>start('mistakes'));btn('Статистика по темам',statistics);btn('Смешанная тренировка (прежний режим)',()=>start('daily'))}
function readMode(mode,group='',selected=''){
 const labels={must:'Обязательные знания',answers:'Собеседования',prod:'Production'};
 state.readingHistory ||= {};const hist=state.readingHistory[mode] ||= {};
 const sorted=reading.filter(c=>!group||c.group===group).sort((a,b)=>(hist[a.id]??-1)-(hist[b.id]??-1));
 function show(i){const c=sorted[i];hist[c.id]=Date.now();save();
 const content=mode==='must'?'<h3>Что помнить</h3><ul>'+c.points.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':mode==='answers'?'<h3>'+esc(c.question)+'</h3><p>'+esc(c.answer)+'</p><h3>Уточняющие вопросы</h3>'+c.followups.map(([q,a])=>'<details><summary>'+esc(q)+'</summary><p>'+esc(a)+'</p></details>').join('')+'<h3>Типичная ошибка</h3><p>'+esc(c.mistake)+'</p>':'<h3>Проблема</h3><p>'+esc(c.problem)+'</p><h3>Диагностика и решение</h3><p>'+esc(c.solution)+'</p><h3>Чего не делать</h3><p>'+esc(c.mistake)+'</p>';
 render('<section><small>'+labels[mode]+' · '+(i+1)+' / '+sorted.length+'</small><h2>'+esc(c.title)+'</h2>'+content+'<small><a href="'+esc(c.source)+'">Источник для углубления</a></small></section>');
 btn('Следующая карточка',()=>show((i+1)%sorted.length));btn('Выбрать тему',()=>chooseReading(mode,group));btn('На главную',home);
 }
 show(Math.max(0,sorted.findIndex(c=>c.id===selected)));
}
function chooseReading(mode,group=''){
 render('<section><h2>Выбор темы</h2><label for="reading-group">Раздел</label><select id="reading-group"><option value="">Все разделы</option>'+Object.keys(window.GoForgeReading.groups).map(g=>'<option value="'+esc(g)+'"'+(g===group?' selected':'')+'>'+esc(g)+'</option>').join('')+'</select><label for="reading-topic">Карточка</label><select id="reading-topic"></select></section>');
 const groupSelect=document.getElementById('reading-group'),topicSelect=document.getElementById('reading-topic');
 function update(){topicSelect.innerHTML='<option value="">Продолжить по порядку повторения</option>'+reading.filter(c=>!groupSelect.value||c.group===groupSelect.value).map(c=>'<option value="'+esc(c.id)+'">'+esc(c.title)+'</option>').join('')}
 groupSelect.onchange=update;update();btn('Открыть',()=>readMode(mode,groupSelect.value,topicSelect.value));btn('На главную',home);
}
function standalonePractice(){session={mode:'practice',qs:[],index:0,correct:0,shown:[]};practice()}
function statistics(){render('<section><h2>Знания по темам</h2>'+M.concepts.map(c=>{const s=state.stats[c.id];return '<h3>'+esc(c.title)+'</h3><p>'+(s?s.correct+' / '+s.attempts+' верно · '+s.streak+' подряд · повтор '+new Date(s.due).toLocaleString('ru-RU'):'Ещё не проверено')+'</p>'}).join('')+'</section>');btn('На главную',home)}
function theory(cs,next){render('<section><h2>Обязательно знать</h2>'+cs.map(c=>'<h3>'+esc(c.title)+'</h3><p>'+esc(c.rule)+'</p><small><a href="'+esc(c.source)+'">Источник</a>'+(c.task?' · <a href="./?task='+encodeURIComponent(c.task)+'&tab=learn">Полный урок</a>':'')+'</small>').join('')+'</section>');btn('Продолжить',next);btn('На главную',home)}
function start(mode){
 const candidates=mode==='interview'?rows.filter(q=>q.interview):mode==='mistakes'?rows.filter(q=>state.stats[q.concept]&&state.stats[q.concept].streak===0):rows;
 if(!candidates.length){render('<section>Пока нет слабых тем для повторения.</section>');btn('На главную',home);return}
 const qs=M.nextQuestions(candidates,state,['daily','tests'].includes(mode)?7:5);
 session={mode,qs,index:0,correct:0,shown:[]};
 if(mode==='daily'){const cs=[...new Set(qs.slice(0,3).map(q=>q.concept))].map(id=>M.concepts.find(c=>c.id===id));theory(cs,question)}else question();
}
function question(){
 const s=session;if(s.index>=s.qs.length){if(s.mode==='daily')practice();else finish();return}
 const q=s.qs[s.index];M.markShown(state,q);s.shown.push(q.concept);state.recentConcepts=[...new Set([...s.shown,...(state.recentConcepts||[])])].slice(0,8);save();render('<small>Вопрос '+(s.index+1)+' / '+s.qs.length+'</small><progress max="'+s.qs.length+'" value="'+s.index+'"></progress><section><h2>'+esc(q.question)+'</h2><div id="choices"></div><div id="feedback" aria-live="polite"></div></section>');
 const area=document.getElementById('choices');
 for(const choice of q.choices){const b=document.createElement('button');b.textContent=choice.label;b.onclick=()=>{for(const x of area.querySelectorAll('button'))x.disabled=true;const ok=choice.correct;s.correct+=Number(ok);M.record(state,q,ok);save();document.getElementById('feedback').innerHTML='<p class="'+(ok?'good':'bad')+'">'+(ok?'Верно':'Неверно. Ответ: '+esc(q.options[q.correct]))+'</p><p>'+esc(q.explanation)+'</p>';btn('Следующий вопрос',()=>{s.index++;question()})};area.append(b)}
}
function practice(){
 const e=M.nextExercise(state,session.qs.map(q=>q.concept));state.recentConcepts=[...new Set([e.concept,...(state.recentConcepts||[])])].slice(0,8);save();
 const imports=['fmt',...(e.imports||[])].join(', ');
 render('<section><h2>Быстрая задача · '+(e.options?'найди исправление':'предскажи вывод')+'</h2><p>Фрагмент внутри main; доступные импорты: '+esc(imports)+'.</p><pre>'+esc(e.code)+'</pre>'+(e.prompt?'<p>'+esc(e.prompt)+'</p><div id="practice-choices"></div>':'<label for="answer">Твой ответ</label><input id="answer" autocomplete="off" spellcheck="false" placeholder="Вывод программы">')+'<div id="result" aria-live="polite"></div></section>');
 let answered=false;
 function grade(value){if(answered)return;answered=true;const norm=x=>x.trim().replace(/\s+/g,' ');const ok=norm(value)===norm(e.answer);M.record(state,e,ok);session.practice=ok;save();document.getElementById('result').innerHTML='<p class="'+(ok?'good':'bad')+'">'+(ok?'Верно':'Ответ: '+esc(e.answer))+'</p><p>'+esc(e.explanation)+'</p>'+(e.fixedCode?'<h3>Пример исправления</h3><pre>'+esc(e.fixedCode)+'</pre>':'');btn('Завершить тренировку',finish)}
 if(e.options){const area=document.getElementById('practice-choices');for(const option of e.choices){const b=document.createElement('button');b.textContent=option;b.onclick=()=>{for(const x of area.querySelectorAll('button'))x.disabled=true;grade(option)};area.append(b)}}
 else{const b=btn('Проверить',()=>{const input=document.getElementById('answer');if(!input.value.trim())return;input.disabled=true;b.disabled=true;grade(input.value)})}
}
function finish(){const s=session;if(s.mode==='daily'){state.sessions++;state.dates[day()]=(state.dates[day()]||0)+1;save()}render('<section><h2>Тренировка завершена</h2><p>Тест: '+s.correct+' / '+s.qs.length+'</p>'+(['daily','practice'].includes(s.mode)?'<p>Задача: '+(s.practice?'верно':'нужно повторить')+'</p>':'')+'<p>Следующая сессия по возможности выбирает другие темы, а при повторении темы — давно не показанные вопросы.</p></section>');btn('Новая тренировка',()=>s.mode==='practice'?standalonePractice():start(s.mode));btn('На главную',home)}
home();if('serviceWorker'in navigator)navigator.serviceWorker.register('../sw.js').catch(()=>{});
})();
