'use strict';
const $=s=>document.querySelector(s);
const view=$('#view'), colors=['var(--atlas-line)','var(--pip-line)'], names={A:'Atlas',B:'Pip',tie:'Same speed'};
const reasons={height:'The line is higher.',slope:'The line is steeper.',unsure:'I used a different method.'};
const follow={compare:'Draw two parallel lines with different starting heights. Ask who is ahead and who is faster.',
units:'Compare litres with litres per minute. Ask for the change over the same four minutes.',
delayed:'Tomorrow, compare two plants with different starting heights. Ask which grows faster, without a graph.'};
let step=0,data={},time=6,frame,playing=false;
const button=(a,text,cls='')=>`<button id="${a}" data-action="${a}" class="${cls}">${text}</button>`;
const next=label=>button('next',label+'  →','primary');
const title=(head,sub)=>`<h1 tabindex="-1">${head}</h1><p class="lead">${sub}</p>`;
const choices=(key,opts)=>Object.entries(opts).map(([value,label],i)=>`<button class="option" data-key="${key}" data-value="${value}" aria-pressed="${data[key]===value}"><b>${'ABC'[i]}</b>${label}</button>`).join('');
function syncThemeControl(){
  const btn=$('#theme-toggle');
  if(!btn)return;
  const dark=document.documentElement.dataset.theme==='dark';
  btn.innerHTML=dark?'☀ <span class="theme-label">Light</span>':'☾ <span class="theme-label">Dark</span>';
  btn.setAttribute('aria-pressed',String(dark));
  btn.setAttribute('aria-label',dark?'Switch to light mode':'Switch to dark mode');
  const meta=document.querySelector('meta[name="theme-color"]');
  if(meta)meta.setAttribute('content',dark?'#212121':'#f7f7f8');
}
function toggleTheme(){
  const nextTheme=document.documentElement.dataset.theme==='dark'?'light':'dark';
  document.documentElement.dataset.theme=nextTheme;
  try{localStorage.setItem('cognify-motion-theme',nextTheme);}catch{}
  syncThemeControl();
}
function rover(i){
  return `<svg viewBox="0 0 100 58" width="72" aria-hidden="true">
  <path d="M39 24V9h26m-7 1V3" fill="none" stroke="var(--rover-body)" stroke-width="4"/>
  <rect x="32" y="4" width="30" height="15" rx="6" fill="${colors[i]}"/><circle cx="54" cy="11" r="5" fill="#fff"/><circle cx="56" cy="11" r="2.5" fill="#171717"/>
  <path d="M12 23H79L91 39H9Z" fill="${colors[i]}"/><rect x="21" y="27" width="21" height="5" rx="2" fill="#fff"/>
  ${[22,49,76].map(x=>`<circle cx="${x}" cy="43" r="12" fill="var(--rover-body)"/><circle cx="${x}" cy="43" r="5" fill="var(--rover-hub)"/>`).join('')}</svg>`;
}
function graph(swap,t){
  const x=v=>62+v*24, y=v=>289-v*4.25;
  const p=Motion.position(t,swap),start=Motion.position(0,swap),end=Motion.position(24,swap);
  const ticks=[0,6,12,18,24];
  return `<svg viewBox="0 0 682 348" class="chart" role="img" aria-label="Distance from base against time. Atlas starts at ${start[0]} metres, Pip at ${start[1]}. At ${t} seconds they are at ${p[0]} and ${p[1]} metres.">
  ${[0,12,24,36,48,60].map(v=>`<path d="M62 ${y(v)}H638" stroke="var(--grid)"/><text x="44" y="${y(v)+5}" text-anchor="end">${v}</text>`).join('')}
  ${ticks.map(v=>`<path d="M${x(v)} 34V289" stroke="var(--grid-alt)"/><text x="${x(v)}" y="313" text-anchor="middle">${v}</text>`).join('')}
  <text x="62" y="18">Distance from base (m)</text><text x="350" y="341" text-anchor="middle">Time (seconds)</text>
  <path d="M62 34V289H638" stroke="var(--axis)" fill="none"/>
  <path d="M${x(t)} 33V289" stroke="var(--cursor)" stroke-dasharray="5 5" stroke-width="2"/>
  ${colors.map((color,i)=>`<path d="M62 ${y(start[i])}L638 ${y(end[i])}" stroke="${color}" stroke-width="5" fill="none" stroke-linecap="round" ${i?'stroke-dasharray="11 8"':''}/><circle cx="${x(t)}" cy="${y(p[i])}" r="${p[0]===p[1]&&!i?12:7}" stroke="var(--surface)" stroke-width="3" fill="${color}"/>`).join('')}
  </svg><div class="track">${p.map((d,i)=>`<div><b>${i?'Pip':'Atlas'}</b><div class="lane"><span style="left:${d/60*100}%">${rover(i)}</span></div><strong>${Number(d.toFixed(1))} m</strong></div>`).join('')}</div>`;
}
function panel(swap){
  return `<article class="panel visual"><div class="row"><b class="tag">${swap?'Pip':'Atlas'} starts 12 m ahead</b><span class="clock"></span></div><div id="plot"></div></article>`;
}
function update(){
  const p=Motion.position(time,step>=2);
  $('.clock').textContent=+time.toFixed(1)+' s';
  $('#plot').innerHTML=graph(step>=2,time);
  if(step!==4)return;
  $('#time').value=time;
  $('#gap').textContent=p[0]===p[1]?'Same position · 24 m':`${p[0]>p[1]?'Atlas':'Pip'} leads by ${+Math.abs(p[0]-p[1]).toFixed(1)} m`;
  $('#plus').disabled=time>=24;$('#minus').disabled=time<=0;
}
function play(){
  if(playing){stop();return;}
  if(time>=24)time=0;
  const end=time<12?12:24;
  playing=true;$('#play').textContent='Pause';
  const from=time,clock=performance.now();
  function tick(now){
    time=Math.min(end,Math.round((from+(now-clock)/1000)*10)/10);
    update();
    if(time>=end)stop();else frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
}
function stop(){
  playing=false;cancelAnimationFrame(frame);
  if($('#play'))$('#play').textContent='Play';
}
function rovers(){
  const swap=step>=2;
  const heads=['Which rover is moving faster?','What made you choose?','One change. Same motors.','Who is faster now?','Ahead and faster are different.'];
  const subs=['Both rovers travel away from base. Make a prediction at six seconds.',
    'Keep your first answer. Pick the reason that best explains it.',
    'Move the 12 metre head start from Atlas to Pip. Keep both speeds fixed.',
    'Pip is farther from base at six seconds. Does that settle the question?',
    'Play to the crossing, then advance one second. Compare how far each rover moves.'];
  const firstCorrect=data.first==='A';
  const cards=[
    `<h2>At six seconds</h2>${choices('first',names)}${next('Explain my choice')}`,
    `<h2>You chose ${names[data.first]}</h2>${choices('rule',reasons)}${next('Test my rule')}`,
    `<div class="tag">First prediction · ${firstCorrect?'Correct':'Revisit'}</div><h2>Atlas was faster.</h2><p>In the first graph, Atlas had both the higher line and the steeper line.</p><p class="note">Your reason<br><strong>${reasons[data.rule]}</strong></p><p>Now those clues point in different directions.</p>${next('Predict again')}`,
    `<h2>Second prediction</h2>${choices('second',names)}${next('Reveal the race')}`,
    `<div class="tag">You chose ${names[data.second]}</div><h2 id="gap"></h2><div class="row controls">${button('play','Play')}${button('minus','−1 s')}${button('plus','+1 s')}</div><input id="time" type="range" min="0" max="24" step="0.1" value="6" aria-label="Race time"><div class="metric">Atlas <b>+2 m every second</b></div><div class="metric">Pip <b>+1 m every second</b></div><p>Height gives position. Slope gives speed on this graph.</p>${next('Try a new context')}`
  ];
  return title(heads[step],subs[step])+`<div class="grid">${panel(swap)}<aside class="panel">${cards[step]}</aside></div>`;
}
function transfer(){
  return title('Which tank fills faster?','A new context. Both tanks fill at constant rates for four minutes.')+`<div class="grid"><article class="panel tanks">
    <div class="tag">Water level · litres</div>
    ${[[4,16],[20,24]].map(([a,b],i)=>`<div class="tankrow"><h2>Tank ${i?'B':'A'}</h2>${[a,b].map((v,j)=>`<div><div class="tank"><span style="height:${100*v/28}%;background:${colors[i]}"></span><b>${v} L</b></div><p>${j?'After 4 min':'At start'}</p></div>`).join('<strong>→</strong>')}</div>`).join('')}
    </article><aside class="panel"><h2>Choose, then calculate</h2>${choices('tank',{A:'Tank A',B:'Tank B',tie:'Same rate'})}
    <div class="row rates">${['A','B'].map(n=>`<label>Tank ${n} · L/min<input type="number" min="0" max="999" step="any" id="rate${n}" placeholder="?"></label>`).join('')}</div>${next('Review my reasoning')}</aside></div>`;
}
function planner(){
  const r=Motion.report(data);
  const lesson={
    delayed:['A bean starts at 4 cm and grows 3 cm each week. A sunflower starts at 20 cm and grows 1 cm each week. Which plant grows faster?', 'After eight weeks both are 28 cm tall. What would you measure one week later?', 'The bean is 31 cm and the sunflower is 29 cm. Compare the weekly changes.'],
    compare:['Two trains start 15 km apart and travel in the same direction at 60 km/h. Which one moves faster?', 'Draw the distances after one and two hours. What happens to the gap?', 'The gap stays at 15 km. Both travel 60 km each hour.'],
    units:['Two taps add 12 litres in 4 minutes and 15 litres in 5 minutes. Which tap fills a bucket faster?', 'Find the amount added in a single minute by each tap.', 'Both add 3 litres per minute. The second tap ran for longer.']
  }[r.goal];
  return title('Plan a follow-up lesson','Edit this teaching goal before sharing the exercise.')+
    `<article class="panel plan"><div class="tag">Teaching goal</div><textarea aria-label="Teaching goal" id="goal">${follow[r.goal]}</textarea>
      <h3>Ask first</h3><p>${lesson[0]}</p><h3>Probe the reasoning</h3><p>${lesson[1]}</p>
      <details><summary>Teacher key</summary><p>${lesson[2]}</p></details>
      <div class="row">${button('back','Back to report')}${button('print','Print lesson')}</div></article>`;
}
function review(){
  const r=Motion.report(data);
  const row=(label,value)=>`<div class="metric"><span>${label}</span><b>${value}</b></div>`;
  const link=button('plan','Plan follow-up in Cognify →','primary')+
    (location.pathname.startsWith('/motion/') && location.protocol.startsWith('http') ? `<a class="bridge" href="/?motion=${r.goal}">Open goal in AI classroom ↗</a>`:'');
  return title('What changed in the reasoning?','Teacher report · One attempt gives a clue. Ask the learner to explain it.')+`<div class="grid review">
  <article class="panel"><div class="tag">01 &nbsp; / &nbsp; From prediction to evidence</div><h2>${r.evidence}</h2>
  ${row('First choice',names[r.first]+(r.first==='A'?' · Correct':' · Revisit'))}
  ${row('Stated rule',reasons[r.rule])}${row('After the switch',names[r.second]+(r.second==='A'?' · Correct':' · Revisit'))}
  <p class="note">${r.repeated?'Ask why the higher line predicted the wrong rover when the head start changed.':'Ask how to tell position and speed apart at the crossing.'}</p>
  <div class="row">${button('json','Save report')}${button('print','Print / PDF')}</div></article>
  <article class="panel"><div class="tag">02 &nbsp; / &nbsp; Transfer check</div><h2>${r.tank==='A'&&r.verified?'Rates verified':'Review the calculation'}</h2>
  ${row('Choice',r.tank==='tie'?'Same rate':'Tank '+r.tank)}${row('Rates entered',r.rates.join(' and ')+' L/min')}
  <p>A &nbsp; (16 − 4) ÷ 4 = 3 L/min<br>B &nbsp; (24 − 20) ÷ 4 = 1 L/min</p><h3>Next teaching move</h3><p>${follow[r.goal]}</p>${link}</article></div>`;
}
function gate(){
  const key=['first','rule',null,'second',null,'tank'][step];
  if(!key)return;
  const ok=step!==5||['A','B'].every(n=>{const x=$('#rate'+n);return x.value!==''&&x.validity.valid;});
  $('[data-action=next]').disabled=!data[key]||!ok;
}
function draw(){
  stop();
  $('#steps').innerHTML=['Predict','Explain','Switch','Replay','Transfer','Report'].map((v,i)=>`<li class="${i===[0,1,2,2,3,4,5,5][step]?'active':''}">${i+1} &nbsp;${v}</li>`).join('');
  view.innerHTML=step<5?rovers():step===5?transfer():step===6?review():planner();
  if(step<5)update();
  gate();$('h1').focus({preventScroll:true});window.scrollTo(0,0);
}
view.onclick=e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;
  const {key,value,action}=b.dataset;
  if(key){
    data[key]=value;
    view.querySelectorAll('.option').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));gate();
  }
  if(action==='next'){
    if(step===5)data.rates=[$('#rateA').valueAsNumber,$('#rateB').valueAsNumber];
    step++;draw();
  }
  if(action==='play')play();
  if(action==='plan'){step=7;draw();}
  if(action==='begin'){step=0;draw();}
  if(action==='back'){step=6;draw();}
  if(action==='plus'||action==='minus'){
    stop();time=Math.min(24,Math.max(0,time+(action==='plus'?1:-1)));update();
  }
  if(action==='print')window.print();
  if(action==='json'){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(Motion.report(data),null,2)],{type:'application/json'}));
    a.download='motion-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  }
};
view.oninput=e=>{if(e.target.id==='time'){stop();time=Number(e.target.value);update();}else gate();};
if($('#theme-toggle'))$('#theme-toggle').onclick=toggleTheme;
$('#teacher').onclick=()=>$('#guide').showModal();
$('#restart').onclick=()=>{step=0;time=6;data={};draw();};
syncThemeControl();
if(document.body.hasAttribute('data-standalone')){
  $('#steps').innerHTML='<li class="active">Interactive classroom &nbsp; / &nbsp; Physics</li>';
  view.innerHTML=title('Who is actually faster?','One graph. Two correct answers. Can you tell the reasoning apart?')+
    `<div class="grid"><article class="panel visual"><div class="row"><b class="tag">Motion Lab</b><span class="clock">6 s</span></div>${graph(false,6)}</article>
    <aside class="panel"><div class="tag">Cognify AI &nbsp; / &nbsp; Classroom</div><h2>Test a rule in three minutes.</h2>
    <p>Predict which rover is faster. Explain why. Change the starting positions and see what happens.</p>
    <p class="note">For teachers<br><strong>See the reasoning, a new problem and a follow-up lesson.</strong></p>
    ${button('begin','Open Motion Lab →','primary')}<p>Runs offline · No sign-in</p></aside></div>`;
}else draw();
