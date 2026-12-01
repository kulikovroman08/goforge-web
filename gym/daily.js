(()=>{'use strict';
const M=window.GoForgeDaily,host=document.getElementById('daily'),KEY='goforge-daily-v1';
let state={seen:{},stats:{},sessions:0,variant:0,dates:{},recentConcepts:[],practiceHistory:{},practiceVariants:{}},storageOK=true;
try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&s.seen&&s.stats)state={...state,...s}}catch{storageOK=false}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch{storageOK=false}}
const rows=M.pool(window.GOFORGE_GYM_CATALOG||[],window.GOFORGE_GYM_QUIZ_BANK||{});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const day=()=>new Date().toLocaleDateString('sv-SE');let session=null;
function render(html){host.innerHTML=html+(!storageOK?'<p class="bad">Хранилище недоступно: прогресс может не сохраниться.</p>':'')}
function btn(label,fn){const b=document.createElement('button');b.textContent=label;b.className='primary';b.onclick=fn;host.append(b);return b}
function home(){session=null;render('<section><h2>Сегодня: '+(state.dates[day()]||0)+' / 3 тренировки</h2><p>Всего завершено: '+state.sessions+'</p><p>'+M.concepts.length+' обязательных тем · '+rows.length+' вопросов</p><p>Прогресс хранится в этом браузере.</p></section>');btn('Начать тренировку · 10 минут',()=>start('daily'));btn('Вопросы с собеседований · тест',()=>start('interview'));btn('Повторить ошибки',()=>start('mistakes'));btn('Must Know · краткая теория',()=>theory(M.concepts,home));btn('Статистика по темам',statistics)}
function statistics(){render('<section><h2>Знания по темам</h2>'+M.concepts.map(c=>{const s=state.stats[c.id];return '<h3>'+esc(c.title)+'</h3><p>'+(s?s.correct+' / '+s.attempts+' верно · '+s.streak+' подряд · повтор '+new Date(s.due).toLocaleString('ru-RU'):'Ещё не проверено')+'</p>'}).join('')+'</section>');btn('На главную',home)}
function theory(cs,next){render('<section><h2>Обязательно знать</h2>'+cs.map(c=>'<h3>'+esc(c.title)+'</h3><p>'+esc(c.rule)+'</p><small><a href="'+esc(c.source)+'">Источник</a>'+(c.task?' · <a href="./?task='+encodeURIComponent(c.task)+'&tab=learn">Полный урок</a>':'')+'</small>').join('')+'</section>');btn('Продолжить',next);btn('На главную',home)}
function start(mode){
 const candidates=mode==='interview'?rows.filter(q=>q.interview):mode==='mistakes'?rows.filter(q=>state.stats[q.concept]&&state.stats[q.concept].streak===0):rows;
 if(!candidates.length){render('<section>Пока нет слабых тем для повторения.</section>');btn('На главную',home);return}
 const qs=M.nextQuestions(candidates,state,mode==='daily'?7:5);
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
function finish(){const s=session;if(s.mode==='daily'){state.sessions++;state.dates[day()]=(state.dates[day()]||0)+1;save()}render('<section><h2>Тренировка завершена</h2><p>Тест: '+s.correct+' / '+s.qs.length+'</p>'+(s.mode==='daily'?'<p>Задача: '+(s.practice?'верно':'нужно повторить')+'</p>':'')+'<p>Следующая сессия по возможности выбирает другие темы, а при повторении темы — давно не показанные вопросы.</p></section>');btn('Новая тренировка',()=>start(s.mode));btn('На главную',home)}
home();if('serviceWorker'in navigator)navigator.serviceWorker.register('../sw.js').catch(()=>{});
})();
