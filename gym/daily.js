(()=>{'use strict';
const M=window.GoForgeDaily,host=document.getElementById('daily'),KEY='goforge-daily-v1';
let state={seen:{},stats:{},sessions:0,variant:0,dates:{},recentConcepts:[],practiceHistory:{},practiceVariants:{}},storageOK=true;
try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&s.seen&&s.stats)state={...state,...s}}catch{storageOK=false}
M.migrateStats(state);
function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch{storageOK=false}}
const rows=M.pool(window.GOFORGE_GYM_CATALOG||[],window.GOFORGE_GYM_QUIZ_BANK||{});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const day=()=>new Date().toLocaleDateString('sv-SE');let session=null;const reading=window.GoForgeReading.cards;let topic='';
const inTopic=id=>!topic||window.GoForgeReading.groups[topic]?.includes(id);
const allowed=()=>topic?window.GoForgeReading.groups[topic]:null;
const category=()=>({'PostgreSQL':'PostgreSQL','Kafka и события':'Kafka','Redis':'Redis','System Design':'System Design'})[topic]||null;
// A retry case is not a new independent assessment.
function render(html){host.innerHTML=html+(!storageOK?'<p class="bad">Хранилище недоступно: прогресс может не сохраниться.</p>':'')}
function btn(label,fn,parent=host){const b=document.createElement('button');b.textContent=label;b.className='primary';b.onclick=fn;parent.append(b);return b}
function menuGroup(title,items){const section=document.createElement('section'),h=document.createElement('h3');h.textContent=title;section.append(h);for(const [label,desc,fn] of items){btn(label,fn,section);const p=document.createElement('small');p.className='menu-desc';p.textContent=desc;section.append(p)}host.append(section)}
function home(){session=null;const review=M.reviewSummary(state,Date.now(),'theory',allowed()),pr=M.reviewSummary(state,Date.now(),'practice',allowed());render('<section><h2>Повторение знаний</h2><p>Читай тезисы, ответы и production-разборы независимо от тестов.</p><p>'+reading.length+' расширенных карточек · '+M.concepts.length+' тем в банке · '+rows.length+' тестовых записей</p><p>Завершено смешанных тренировок: '+state.sessions+'</p><p>Теория: слабых '+review.weak+' · пора повторить '+review.due+'</p><p>Практика: слабых '+pr.weak+' · пора повторить '+pr.due+'</p><p>Практика: '+M.TEMPLATE_COUNT+' Go-шаблонов · '+M.SQL_PRACTICE.length+' SQL-разборов · '+M.BACKEND_CASES.length+' backend-сценариев</p><label for="daily-topic">Раздел тренировки</label><select id="daily-topic"><option value="">Все разделы</option>'+Object.keys(window.GoForgeReading.groups).map(g=>'<option value="'+esc(g)+'"'+(topic===g?' selected':'')+'>'+esc(g)+'</option>').join('')+'</select></section>');document.getElementById('daily-topic').onchange=e=>{topic=e.target.value;home()};
menuGroup('Быстрый старт',[
 ['Смешанная тренировка · 10 минут','Теория, тесты и одна практическая задача.',()=>start('daily')]
 ]);
 menuGroup('Изучать',[
 ['Теория','Основные понятия и примеры.',()=>readMode('must',topic)],
 ['Вопросы и ответы собеседований','Готовые ответы и уточняющие вопросы.',()=>readMode('answers',topic)],
 ['Production · разбор проблем','Симптом, причина, диагностика и исправление.',()=>readMode('prod',topic)]
 ]);
 menuGroup('Тренироваться',[
 ['Тесты','До 7 вопросов с вариантами ответов.',()=>start('tests')],
 ['Практические задачи','Go-код и backend-сценарии.',()=>standalonePractice()],
 ['Расследование багов','Самостоятельно предложи план диагностики.',()=>caseTraining('Production')],
 ['Симуляция собеседования · до 5 вопросов','Открытые ответы; новые вопросы и повторение ошибок.',mockInterview]
 ]);
 menuGroup('Закреплять знания',[
 ['Повторить ошибки','Выбери теорию или практику.',()=>reviewMenu('mistakes')],
 ['Повторить по расписанию','Темы, срок повторения которых наступил.',()=>reviewMenu('review')],
 ['Мой прогресс','Раздельная статистика теории и практики.',statistics]
 ])}
function reviewMenu(mode){render('<section><h2>'+ (mode==='review'?'Повторение по расписанию':'Повторение ошибок')+'</h2><p>Выбери тип тренировки.</p></section>');btn('Теория',()=>start(mode));btn('Практика',()=>standalonePractice(mode));btn('На главную',home)}

function readMode(mode,group='',selected=''){
 const labels={must:'Обязательные знания',answers:'Собеседования',prod:'Production'};
 state.readingHistory ||= {};const hist=state.readingHistory[mode] ||= {};
 const sorted=reading.filter(c=>!group||c.group===group).sort((a,b)=>(hist[a.id]??-1)-(hist[b.id]??-1));
 function show(i){const c=sorted[i];hist[c.id]=Date.now();save();
 let content=mode==='must'?'<h3>Что помнить</h3><ul>'+c.points.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':mode==='answers'?'<h3>'+esc(c.question)+'</h3><p>'+esc(c.answer)+'</p><h3>Уточняющие вопросы</h3>'+c.followups.map(([q,a])=>'<details><summary>'+esc(q)+'</summary><p>'+esc(a)+'</p></details>').join('')+'<h3>Типичная ошибка</h3><p>'+esc(c.mistake)+'</p>':'<h3>Проблема</h3><p>'+esc(c.problem)+'</p><h3>Диагностика и решение</h3><p>'+esc(c.solution)+'</p><h3>Чего не делать</h3><p>'+esc(c.mistake)+'</p>';
 const rich=window.GoForgeReading.rich[c.id];
 if(rich&&(mode==='must'||mode==='prod')){
 const figures=rich.sections.map(s=>'<figure><h3>'+esc(s.title)+'</h3><p>'+esc(s.body)+'</p>'+(s.still?'<img loading="lazy" src="'+esc(s.still)+'" alt="'+esc(s.alt)+'"><figcaption>'+esc(s.alt)+'</figcaption><details><summary>Анимация механизма</summary><img loading="lazy" src="'+esc(s.animation)+'" alt="'+esc(s.alt)+'"></details>':'')+'</figure>').join('');
 if(mode==='prod')content='<h3>Симптом</h3><p>'+esc(rich.symptom)+'</p><h3>Причина</h3><p>'+esc(rich.cause)+'</p>'+figures+'<h3>Диагностика</h3><ol>'+rich.diagnosis.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol><h3>Исправление</h3><p>'+esc(rich.fix)+'</p>';
 else content+=figures;
 content+='<h3>Пример кода</h3><pre>'+esc(rich.code)+'</pre><h3>На собеседовании</h3><p>'+esc(rich.interview)+'</p><h3>Чего не делать</h3><p>'+esc(c.mistake)+'</p>';
 }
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
function standalonePractice(queue='all'){session={mode:'practice',queue,qs:[],index:0,correct:0,shown:[]};practice()}
function statistics(){
 const now=Date.now(),summary=M.reviewSummary(state,now,'theory',allowed());
 const labels={new:'Ещё не проверено',weak:'Слабая тема','weak-due':'Слабая тема · пора повторить',due:'Пора повторить',learning:'По расписанию'};
 render('<section><h2>Знания по темам</h2><p>Слабых: '+summary.weak+' · Пора повторить: '+summary.due+' · Не проверено: '+summary.new+'</p>'+M.concepts.filter(c=>inTopic(c.id)).map(c=>{
  const line=(skill,label)=>{const s=M.skillStats(state,c.id,skill),status=M.reviewStatus(s,now);return '<p>'+label+': '+labels[status]+(s?' · '+s.correct+' / '+s.attempts+' верно · серия: '+s.streak+' · следующее: '+new Date(s.due).toLocaleString('ru-RU'):'')+'</p>'};
  const old=state.stats[c.id]?.legacy;
  return '<h3>'+esc(c.title)+'</h3>'+line('theory','Теория')+(M.practiceConcepts().has(c.id)?line('practice','Практика'):'<p>Практика: шаблон пока отсутствует</p>')+(old?'<p class="muted">Прежняя общая статистика: '+esc(old.correct)+' / '+esc(old.attempts)+' верно (без разделения навыков)</p>':'');
 }).join('')+'</section>');btn('На главную',home)
}
function theory(cs,next){render('<section><h2>Обязательно знать</h2>'+cs.map(c=>'<h3>'+esc(c.title)+'</h3><p>'+esc(c.rule)+'</p><small><a href="'+esc(c.source)+'">Источник</a>'+(c.task?' · <a href="./?task='+encodeURIComponent(c.task)+'&tab=learn">Полный урок</a>':'')+'</small>').join('')+'</section>');btn('Продолжить',next);btn('На главную',home)}
function start(mode){
 const available=rows.filter(q=>inTopic(q.concept));
 const candidates=mode==='interview'?available.filter(q=>q.interview):mode==='mistakes'?available.filter(q=>['weak','weak-due'].includes(M.reviewStatus(M.skillStats(state,q.concept,'theory')))):mode==='review'?available.filter(q=>['weak-due','due'].includes(M.reviewStatus(M.skillStats(state,q.concept,'theory')))):available;
 if(!candidates.length){render('<section>'+(mode==='review'?'Пока нет тем, срок повторения которых наступил.':'Пока нет слабых тем для повторения.')+'</section>');btn('На главную',home);return}
 const qs=M.nextQuestions(candidates,state,['daily','tests'].includes(mode)?7:5);
 session={mode,qs,index:0,correct:0,shown:[]};
 if(mode==='daily'){const cs=[...new Set(qs.slice(0,3).map(q=>q.concept))].map(id=>M.concepts.find(c=>c.id===id));theory(cs,question)}else question();
}
function question(){
 const s=session;if(s.index>=s.qs.length){if(s.mode==='daily')practice();else finish();return}
 const q=s.qs[s.index];M.markShown(state,q);s.shown.push(q.concept);state.recentConcepts=[...new Set([...s.shown,...(state.recentConcepts||[])])].slice(0,8);save();render('<small>Вопрос '+(s.index+1)+' / '+s.qs.length+' · '+esc(M.concepts.find(c=>c.id===q.concept)?.title||'')+'</small><progress max="'+s.qs.length+'" value="'+s.index+'"></progress><section><h2>'+esc(q.question)+'</h2><div id="choices"></div><div id="feedback" aria-live="polite"></div></section>');
 const area=document.getElementById('choices');
 for(const choice of q.choices){const b=document.createElement('button');b.textContent=choice.label;b.onclick=()=>{for(const x of area.querySelectorAll('button'))x.disabled=true;const ok=choice.correct;s.correct+=Number(ok);M.record(state,q,ok);save();document.getElementById('feedback').innerHTML='<p class="'+(ok?'good':'bad')+'">'+(ok?'Верно':'Неверно. Ответ: '+esc(q.options[q.correct]))+'</p><p>'+esc(q.explanation)+'</p>';btn('Следующий вопрос',()=>{s.index++;question()})};area.append(b)}
}
function caseTraining(type){
 const e=M.nextDailyExercise(state,[],Date.now(),Math.random,'all',allowed(),type);
 if(!e){render('<section>Нет кейсов для этого направления. Выбери все разделы.</section>');btn('На главную',home);return}
 session={mode:'practice',queue:'all',qs:[],index:0,correct:0,shown:[]};backendPractice(e)
}
function mockInterview(){
 const qs=M.nextInterview(M.interviewPool(reading).filter(q=>inTopic(q.concept)),state,5);
 if(!qs.length){home();return}
 let i=0,score=0,assisted=0;
 function show(){
  if(i===qs.length){render('<section><h2>Собеседование завершено</h2><p>Самооценка: '+score+' / '+qs.length+' · с подсказкой: '+assisted+'</p><p>История собеседований сохраняется отдельно. Результат не меняет статистику автоматических тестов.</p></section>');btn('Новое собеседование',mockInterview);btn('На главную',home);return}
  const q=qs[i];let revealed=false,done=false,help=false;
  render('<section><small>Вопрос '+(i+1)+' / '+qs.length+'</small><h2>'+esc(q.question)+'</h2><p>Ответь своими словами, объясни почему и назови ограничения.</p><textarea id="interview-answer" rows="5" placeholder="Твой ответ"></textarea><div id="interview-feedback" aria-live="polite"></div></section>');
  const reveal=btn('Сверить с эталоном',()=>{if(revealed)return;revealed=true;help=!document.getElementById('interview-answer').value.trim();document.getElementById('interview-answer').disabled=true;reveal.disabled=true;document.getElementById('interview-feedback').innerHTML='<h3>Ориентир ответа</h3><p>'+esc(q.answer)+'</p>';
   const mark=ok=>{if(done)return;done=true;score+=Number(ok&&!help);assisted+=Number(help);M.recordInterview(state,q,ok,Date.now(),help);save();i++;show()};
   btn('Ответил самостоятельно и по сути',()=>mark(true));btn('Не ответил или допустил ошибку',()=>mark(false));
  });btn('На главную',home)
 }show()
}
function backendPractice(e){
 if(!e){render('<section>Нет SQL-задач для выбранного повторения.</section>');btn('На главную',home);return}
 save();let revealed=false,assisted=false,done=false;
 render('<section><small>'+esc(e.category||'PostgreSQL')+' · '+esc(e.title)+'</small><h2>Реши задачу и объясни результат</h2><p>'+esc(e.prompt)+'</p>'+(e.code?'<pre>'+esc(e.code)+'</pre>':'')+(e.verify?'<p>Контрольный запрос:</p><pre>'+esc(e.verify)+'</pre>':'')+'<label for="sql-answer">Твой прогноз</label><textarea id="sql-answer" rows="3" spellcheck="false"></textarea><div id="sql-feedback" aria-live="polite"></div>'+(e.sqlId?'<p><a href="./sql/?task='+encodeURIComponent(e.sqlId)+'">Углублённая практика в PostgreSQL через Docker</a></p>':'')+'</section>');
 const feedback=document.getElementById('sql-feedback');
 const hint=btn('Подсказка',()=>{assisted=true;feedback.textContent=e.hints.join(' ');hint.disabled=true});
 const reveal=btn('Показать результат и разбор',()=>{if(revealed)return;if(!document.getElementById('sql-answer').value.trim())assisted=true;revealed=true;hint.disabled=true;reveal.disabled=true;document.getElementById('sql-answer').disabled=true;
 feedback.innerHTML='<h3>Ожидаемый результат</h3><pre>'+esc(e.answer)+'</pre><ol>'+e.walkthrough.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol><p>Самопроверка: сравни свой прогноз с результатом. Это самооценка, автоматического выполнения нет.</p>';
 const mark=ok=>{if(done)return;done=true;M.record(state,e,ok,Date.now(),assisted);save();session.practice=ok;finish()};
 btn('Мой прогноз верный',()=>mark(true));btn('Ошибся или не знал',()=>mark(false));
 });
 btn('На главную',home)
}
function practice(retry=null){
 const e=retry||M.nextDailyExercise(state,session.qs.map(q=>q.concept),Date.now(),Math.random,session.queue||'all',allowed(),category());if(e?.backend){backendPractice(e);return}if(!e){render('<section>Нет практических задач для выбранного повторения.</section>');btn('На главную',home);return}state.recentConcepts=[...new Set([e.concept,...(state.recentConcepts||[])])].slice(0,8);save();
 const imports=['fmt',...(e.imports||[])].join(', ');
 render('<section><h2>Быстрая задача · '+(e.options?'найди исправление':'предскажи вывод')+'</h2><p>Фрагмент внутри main; импорты: '+esc(imports)+'.</p><p id="attempt">Попытка 1 из 3</p><pre>'+esc(e.code)+'</pre><details><summary>Как читать код</summary><ol><li>Отметь исходные значения и владельцев данных.</li><li>Проследи операции в порядке выполнения, отдельно отложенные вызовы и синхронизацию.</li><li>Запиши вывод или проверь предложенное исправление.</li></ol></details>'+(e.prompt?'<p>'+esc(e.prompt)+'</p><div id="practice-choices"></div>':'<label for="answer">Твой ответ</label><textarea id="answer" autocomplete="off" spellcheck="false" placeholder="Вывод программы" rows="3"></textarea>')+'<div id="result" aria-live="polite"></div></section>');
 let attempts=0,finished=false,controls=[];
 function grade(value){if(finished||!String(value).trim())return;
 const result=M.gradePractice(state,e,attempts,value,Date.now(),Boolean(e.assistedRetry));attempts=result.attempt;save();
 const area=document.getElementById('result');
 if(!result.finished){area.innerHTML='<p class="bad">Неверно. Осталось попыток: '+(3-attempts)+'</p><p>'+esc(result.hint)+'</p>';document.getElementById('attempt').textContent='Попытка '+(attempts+1)+' из 3';return}
 finished=true;controls.forEach(x=>x.disabled=true);session.practice=result.ok;
 area.innerHTML='<p class="'+(result.ok?'good':'bad')+'">'+(result.ok?'Верно':'Три ошибки. Точный ответ:')+'</p><pre>'+esc(e.answer)+'</pre><h3>Пошаговый разбор</h3><ol>'+e.walkthrough.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>'+(e.fixedCode?'<h3>Пример исправления</h3><pre>'+esc(e.fixedCode)+'</pre>':'');
 if(result.ok&&result.assisted)area.innerHTML+='<p>Решено после обучения. Тема остаётся в очереди повторения: нужен самостоятельный ответ по расписанию.</p>';
 if(!result.ok)btn('Решить похожую задачу',()=>practice(M.retryExercise(state,e)));
 else btn('Завершить тренировку',finish);
 }
 if(e.options){const area=document.getElementById('practice-choices');for(const option of e.choices){const b=document.createElement('button');b.textContent=option;b.onclick=()=>grade(option);controls.push(b);area.append(b)}}
 else{const input=document.getElementById('answer');controls.push(input,btn('Проверить',()=>grade(input.value)))}
 btn('На главную',home);
}
function finish(){const s=session;if(s.mode==='daily'){state.sessions++;state.dates[day()]=(state.dates[day()]||0)+1;save()}render('<section><h2>Тренировка завершена</h2>'+(s.qs.length?'<p>Тест: '+s.correct+' / '+s.qs.length+'</p>':'')+(['daily','practice'].includes(s.mode)?'<p>Задача: '+(s.practice?'верно':'нужно повторить')+'</p>':'')+'<p>Сначала возвращаем темы, срок повторения которых наступил, затем новые. Правильные ответы после подсказок не увеличивают серию самостоятельных повторений.</p></section>');btn('Новая тренировка',()=>s.mode==='practice'?standalonePractice(s.queue):start(s.mode));btn('На главную',home)}
home();if('serviceWorker'in navigator)navigator.serviceWorker.register('../sw.js').catch(()=>{});
})();
