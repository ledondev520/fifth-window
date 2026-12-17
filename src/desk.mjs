import db from './results.mjs';
import {roles,pool,names} from './roles.mjs';
import {fresh,rehearsal,read,play,finish,undo,turn,opponents} from './series.ts';
import {analyze,brief,edge,tendencies,safeDepth} from './strategy.ts';

const $=s=>document.querySelector(s);
const main=$('#workspace'), dialog=$('dialog'), panel=$('#panel');
const fmt=(x,digits=1)=>x.toFixed(digits);
const pp=x=>(x>0?'+':x<0?'−':'')+fmt(Math.abs(x),2)+' pp';
const cls=x=>x<0?'down':x>0?'up':'';
const thousands=x=>x.toLocaleString('en-US');
const cap=s=>s[0].toUpperCase()+s.slice(1);
const short=t=>({'Cloud9 Kia':'C9','Team Liquid':'TL','G2 Esports':'G2',FlyQuest:'FLY'}[t]||t);
const key='fifth-window:v1';
let s=rehearsal(3);
try {const saved=JSON.parse(localStorage.getItem(key));if(saved){read(saved);s=saved;}}catch{}
let analysis=analyze(s), side=0, choice='',filter='All',order='shift',toastTimer, expanded=false;
const menu=(a,selected)=>a.map(n=>`<option ${n===selected?'selected':''}>${n}</option>`).join('');
const tag=(text,c='')=>`<span class="tag ${c}">${text}</span>`;
const ico=(role)=>`<svg class="role" viewBox="0 0 24 24" aria-hidden="true"><path d="${[
  'M4 18V4H18L14 8H8V14ZM10 15L15 10L20 15V20H10Z',
  'M12 21L4 12L2 5L10 12L9 3L14 11L21 5L18 15Z',
  'M3 16L16 3H21V8L8 21H3ZM4 4H9L4 9ZM20 15V20H15Z',
  'M6 20H20V6L16 10V16H10ZM4 4H14V9L9 14H4Z',
  'M3 5L9 8L12 4L15 8L21 5L19 12L15 13L12 21L9 13L5 12Z'
][roles.indexOf(role)]}" fill="currentColor"/></svg>`;
const button=(id,title,c='',n='')=>`<button data-do="${id}" class="${c}" data-name="${n}">${title}</button>`;
function toast(msg){clearTimeout(toastTimer);$('#notice').textContent=msg;$('#notice').classList.add('show');
  toastTimer=setTimeout(()=>$('#notice').classList.remove('show'),3600);}
function show(title,body){
  panel.innerHTML=`<h2 id="dlgTitle">${title}</h2>${body}`;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}
function current(){return analysis.lines.find(x=>x.name===choice)||analysis.lines[0];}
function update(next,msg){
  read(next);s=next;choice='';expanded=false;analysis=analyze(s);
  try{localStorage.setItem(key,JSON.stringify(s));}catch{toast('Browser storage unavailable. Export before leaving.');}
  dialog.close();render();if(msg)toast(msg);
}
function score(){
  const {v}=analysis;
  return `<section class="score">
    <div><div class="eyebrow">${s.drill?'Practice scenario':'Coach board'} &nbsp; / &nbsp; BO5 &nbsp; · &nbsp; Fearless</div>
    <div class="versus">Cloud9 Kia <strong>${v.wins.join(' : ')}</strong> <button data-do="setup" title="Choose opponent" class="team">${s.enemy} <span>⌄</span></button></div></div>
    <div class="games">${Array.from({length:5},(_,i)=>`<button data-do="inspectGame" data-name="${i+1}" aria-label="Game ${i+1}" class="${v.number===i+1?'active':''}" ${i+1>v.number?'disabled':''}>G${i+1} <b class="${['up','down'][s.games[i]?.winner]||''}">${['W','L'][s.games[i]?.winner]|| (i+1===v.number?'●':'·')}</b></button>`).join('')}</div>
    <div class="presets"><label for="drill">Load a drill</label><select id="drill"><option value="">Practice…</option>${[1,3,5].map(n=>`<option value="${n}">Game ${n} · ${(n-1)*10} locked</option>`).join('')}</select></div>
    </section>`;
}
function chart(line){
  const {odds,next,v}=analysis;
  const ticks=[odds,line.after,line.projected],min=Math.min(...ticks),max=Math.max(...ticks);
  const scale=Math.max(2.3,max-min);
  const points=ticks.map((y,i)=>[30+i*150,84-(y-(min+max)/2)*72/scale]);
  const [[x,y],[x2,y2],[x3,y3]]=points;
  const d=`M${x} ${y} C105 ${y} 105 ${y2} ${x2} ${y2} S260 ${y3} ${x3} ${y3}`;
  return `<svg class="curve" role="img" aria-label="C9 model win estimate before and after each move" viewBox="0 0 360 174">
    <defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#d8fb7c" stop-opacity=".26"/><stop offset="1" stop-color="#d8fb7c" stop-opacity="0"/></linearGradient></defs>
    ${[34,67,100,133].map(i=>`<path d="M8 ${i}H352" stroke="#a9d0cc" stroke-opacity=".16" stroke-dasharray="3 5"/>`).join('')}
    <path fill="url(#fill)" d="${d}V144H30Z"/><path fill="none" stroke="#dafa7a" stroke-width="3" d="${d}"/>
    ${points.map(([cx,cy],i)=>`<g text-anchor="middle"><circle cx="${cx}" cy="${cy}" r="5" fill="#e1ff8a" stroke="#11383a" stroke-width="2"/>
    <text x="${cx}" y="${cy-14}" fill="#fafef8" font-size="15" font-weight="700">${fmt(ticks[i],2)}%</text><text x="${cx}" y="162" fill="#b6d4ca" font-size="12">${['Now',short(v.teams[v.turn.side])+' '+v.turn.kind,next?short(v.teams[next.side])+' '+next.kind:'Final'][i]}</text></g>`).join('')}
    </svg>`;
}
function hero(){
  const {v,odds,lines,next,nodes}=analysis,t=v.turn,l=current();
  if(!l)return `<div class="hero closed"><div class="eyebrow">Game ${v.number} · ${v.done?'Series complete':'Draft complete'}</div>
    <h1>${v.done?v.teams[v.wins.indexOf(3)]+' wins':'Call the result'}</h1><p>${fmt(odds)}% C9 model estimate · Actual result entered by the coach.</p>
    ${v.done?button('new','New series','lime'):`<p>First pick next game &nbsp; <select id="first">${menu(v.teams,v.teams[0])}</select></p>`+v.teams.map((n,i)=>button('finish',n+' won','lime',i)).join(' ')}</div>`;
  const name=short(v.teams[t.side]), post=short(v.teams[1-t.side]), l2=db.teams[v.teams[t.kind==='ban'?1-t.side:t.side]].all;
  return `<div class="hero"><div class="heroTop">
  <span class="eyebrow"><i></i> Game 0${v.number} &nbsp; / &nbsp; ${name} to ${t.kind} &nbsp; · &nbsp; ${String(v.g.moves.length+1).padStart(2,'0')} of 20</span>
  <span class="model">${thousands(nodes)} outcomes &nbsp; / &nbsp; ${next?'2-ply':'1-ply'}</span></div>
  <div class="call"><div><h1>${cap(t.kind)} <em>${l.name}</em></h1>
  <p>${l.reply?(next.side===t.side?'Follow with ':short(v.teams[next.side])+' may '+next.kind+' ')+'<b>'+l.reply+'</b>. ':''}${l.risk?'This breaks your reserve.':l.deny?'Closes a rival role.':next?.kind==='ban'&&next.side!==t.side&&analysis.guards[t.side].critical.includes(l.reply)?'That reply breaks '+name+' coverage.':(t.kind==='ban'?post:name)+' picked '+l.name+' '+(l2.picks[l.name]||'&lt;2')+' times in '+l2.n+' games.'}</p>
  <div class="cta">${button('commit',(l.risk?'Review':'Lock')+' '+t.kind+' &nbsp; →','lime',l.name)}${button('search','All options &nbsp; <kbd>/</kbd>','ghost')}</div></div>
  <div class="graph"><div class="eyebrow">C9 win estimate <b>${pp(l.delta)}</b></div>${chart(l)}</div></div>
  </div>
  <div class="table"><div class="tr head"><span>Compare ${t.kind}s</span><span>${next?.side===t.side?'Follow-up':'Best reply'}</span><span>C9 after</span><span>Net change</span></div>
  ${[...lines.slice(0,expanded?8:3),...(lines.indexOf(l)>=(expanded?8:3)?[l]:[])].map(x=>`<button data-do="select" data-name="${x.name}" aria-pressed="${l===x}" class="tr ${x===l?'chosen':''}"><span><i></i>${x.name} ${x.risk?'!':''}</span><span>${x.reply||'—'}</span><span>${fmt(x.projected,2)}%</span><span class="${cls(x.delta)}">${pp(x.delta)}</span></button>`).join('')}
  <div class="tableFoot">${button('expand',expanded?'Show fewer ↑':'Compare eight ↓','link')}${button('evidence','Why this line? ↗','link')}</div>
  </div>`;
}
function pressure(){
  const {v,guards}=analysis,g=guards[side], warn=g.critical;
  const rescue=safeDepth(v,side,s.depth);
  const status=!g.feasible?'Out of cover':warn.length?'Pinch warning':'Covered';
  return `<aside class="card pressure"><div class="row"><h2>Role reserve</h2><div class="toggle">${v.teams.map((n,i)=>button('side',short(n),i===side?'on':'',i)).join('')}</div></div>
    <div class="row sub"><span>Shortlist depth per role</span><div class="step">${button('less','−','')}<b>${s.depth}</b>${button('more','+','')}</div></div>
    <div class="lanes">${g.lanes.map(l=>`<button data-do="lane" data-name="${l.role}" class="lane"><span>${ico(l.role)} ${l.role}</span><div class="stripes ${l.free.length<=1?'tight':''}">${l.locked?'<b>'+l.locked+'</b>':l.list.map(n=>`<i class="${l.free.includes(n)?'on':''}" title="${n}"></i>`).join('')}</div><strong>${l.locked?'In':l.free.length}</strong><span>›</span></button>`).join('')}</div>
    <div class="alert ${status==='Covered'?'good':''}"><div class="eyebrow">${status}</div><p>${!g.feasible?'No complete lineup within this shortlist. Widen the pool or pick outside it.':warn.length?'Losing <b>'+warn.join('</b> or <b>')+'</b> breaks five-role coverage.':'Every open role survives any one ban in this pool.'}</p>
    ${warn.slice(0,3).map(n=>button('inspect',n+' ↗','chip',n)).join('')}${rescue&&rescue!==s.depth?button('coverDepth','Widen to '+rescue+' →','chip',rescue):''}</div>
    <div class="tableFoot">${button('coverage','View matching ↗','link')}<span>${v.locks.size} series locks</span></div></aside>`;
}
function board(){
  const {v}=analysis;
  return `<section class="card board"><div class="row"><h2>Draft order</h2><div class="row small">
  ${v.turn?button('search','Find champion','light'):''}${button('undo','↶ Undo','light')}</div></div>
  <div class="track">${Array.from({length:20},(_,i)=>{const t=turn(v.g.first,i),n=v.g.moves[i];
    return `<button data-do="${n?'inspect':'search'}" data-name="${n||''}" class="slot s${t.side} ${v.g.moves.length===i?'now':''}" ${!n&&v.g.moves.length!==i?'disabled':''}><small>${i+1} · ${short(v.teams[t.side])}</small><b>${n||cap(t.kind)}</b></button>`;}).join('')}</div></section>`;
}
function scout(){
  const d=db.teams[s.enemy],all=tendencies(s.enemy).filter(x=>x.complete);
  all.sort((a,b)=>order==='count'?b.n-a.n:order==='decline'?a.shift-b.shift:b.shift-a.shift);
  const lead=all[0]||tendencies(s.enemy)[0];
  const ratio=[lead.early/d.early.n,lead.late/d.late.n];
  const scale=Math.max(...ratio)*1.12;
  function list(id,title){return `<div class="card list"><div class="row"><h2>${title}</h2>${tag(d[id].n+' games')}</div>
    ${Object.entries(d[id].picks).slice(0,5).map(([n,k])=>`<button class="bar" data-do="inspect" data-name="${n}"><b>${n}</b><span><i style="width:${100*k/d[id].n}%"></i></span><strong>${k}/${d[id].n}</strong></button>`).join('')}</div>`;}
  return `<section class="feature focus"><div><div class="eyebrow">Opponent file &nbsp; / &nbsp; ${d.all.n} games &nbsp; · &nbsp; 2025–26</div>
    <h1>${s.enemy} ${order==='count'?'returns to':lead.shift>0?'leans into':'moves off'} <em>${lead.name}</em></h1>
    <p>Picked in ${lead.early} of ${d.early.n} early games and ${lead.late} of ${d.late.n} late games. ${analysis.v.used.has(lead.name)?'Already unavailable.':'Check the cost of denying it.'}</p>
    ${button('inspect','Explore '+lead.name+' &nbsp; →','lime',lead.name)}</div>
    <div class="split"><div class="eyebrow">${lead.name} · share of games</div>
    ${ratio.map((r,i)=>`<div><span>${i?'G3–5':'G1–2'}</span><div><i style="width:${r/scale*100}%"></i></div><b>${fmt(r*100)}%</b></div>`).join('')}
    <p>${pp(lead.shift)} between samples</p></div></section>
  <div class="grid scout"><section class="card trends"><div class="row"><h2>Pick shifts</h2><select id="order" aria-label="Sort shifts"><option value="shift">Largest rise</option><option value="decline" ${order==='decline'?'selected':''}>Largest drop</option><option value="count" ${order==='count'?'selected':''}>Most picked</option></select></div>
  <div class="tr head"><span>Champion</span><span>G1–2 · ${d.early.n}</span><span>G3–5 · ${d.late.n}</span><span>Change</span></div>
  ${all.slice(0,9).map(x=>`<button class="tr" data-do="inspect" data-name="${x.name}"><span>${x.name}</span><span>${fmt(100*x.early/d.early.n)}%</span><span>${fmt(100*x.late/d.late.n)}%</span><span class="${cls(x.shift)}">${pp(x.shift)}</span></button>`).join('')}
  <p class="note">At least two picks per split. Late games are a smaller, selected sample. Differences are descriptive.</p></section>
  <div class="stack">${list('bans','Recent bans')}${list('recent','Recent picks')}</div></div>`;
}
function ledger(){
  const {v}=analysis;
  return `<section class="feature"><div class="eyebrow">Series ledger &nbsp; / &nbsp; ${s.drill?'Generated practice':'Coach input'}</div><h1>${v.locks.size} out. <em>${names.length-v.used.size} available.</em></h1><p>Both teams lose prior picks. Each game resets ordinary bans. First pick is independent of map side.</p></section>
  <div class="ledger records">${s.games.map((g,k)=>`<div class="card"><div class="row"><h2>Game ${k+1}</h2>${tag(g.winner===undefined?'Active':short(v.teams[g.winner])+' won')}</div>
    ${v.teams.map((team,i)=>`<div class="record"><b>${team} ${i===g.first?'· first':''}</b>
    <div>${g.moves.filter((n,j)=>{const t=turn(g.first,j);return t.side===i&&t.kind==='pick';}).map(n=>button('inspect',n,'chip',n)).join('')||'No picks yet'}</div></div>`).join('')}
    ${button('inspectGame','All picks & bans ↗','link',k+1)}</div>`).join('')}
    <div class="card runway"><div class="row"><h2>Fearless locks</h2>${tag('At game start')}</div>
    ${Array.from({length:5},(_,i)=>`<div class="bar"><b>Game ${i+1}</b><span><i style="width:${i*25}%"></i></span><strong>${i*10}</strong></div>`).join('')}</div></div>`;
}
function method(){
  return `<section class="feature"><div class="eyebrow">Method &nbsp; / &nbsp; Offline by design</div><h1>Follow the <em>evidence.</em></h1>
    <p>Pre-match rehearsal only. No live client, opponent lookup or in-game automation.</p></section>
  <div class="metrics">${[[thousands(db.games),'Complete games'],[db.series,'Series'],[db.patches,'Patches'],[thousands(Object.keys(db.together).length),'Allied pairs'],[thousands(Object.keys(db.against).length),'Matchups']].map(([n,t])=>`<div><strong>${n}</strong>${t}</div>`).join('')}</div>
  <div class="ledger explainer">${[
  ['01 / Source','GRID 2025–26. Only valid, finished games with ten distinct active champions and a known winner. Team IDs survive renames. Recent bans use the last six series per team with complete ten-ban drafts.'],
  ['02 / Scarcity','Game 3 removes twenty previous picks. Game 5 removes forty. The role list is editorial. The reserve uses the most frequent team picks per role. It tests all flex layouts and removes each available name in turn.'],
  ['03 / Pair evidence','For pairs with ten or more games, the model shrinks win counts toward 50%. Ally effects are symmetric. Reversing a matchup reverses its sign. Missing or rare pairs contribute zero.'],
  ['04 / Search','Each legal action faces every legal response. Cloud9 maximizes its estimate and the opponent minimizes it. When one team picks twice, it controls both actions. Red flags stay visible even for highly ranked lines.'],
  ['05 / Calibration','The percentage is a logistic scenario score. It combines draft history, team usage, pair results and ban denial. No out-of-sample calibration. No causal interpretation. Team skill, player changes and patch shifts can confound it.'],
  ['06 / Boundaries','Drills generate legal example boards from pooled preferences. The scoreline is illustrative. Counts below two are hidden. This independent hackathon prototype uses no publisher art or team logos.']
  ].map(([t,p])=>`<article class="card"><h2>${t}</h2><p>${p}</p></article>`).join('')}</div>
  <p class="note">Fifth Window isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.</p>`;
}
function render(){
  clearTimeout(toastTimer);$('#notice').classList.remove('show');
  const page=location.hash.slice(1) || 'desk';
  for(const link of document.querySelectorAll('nav a')) link.setAttribute('aria-current',link.hash==='#'+page?'page':'false');
  main.innerHTML=score()+(page==='scout'?scout():page==='series'?ledger():page==='method'?method():
    `<div class="grid"><section class="card decision">${hero()}</section>${pressure()}</div>${board()}`);
  const target=main.querySelector('.slot.now');
  if(target)target.parentNode.scrollLeft=Math.max(0,target.offsetLeft-target.parentNode.clientWidth*.48);
}
function inspect(n){
  const {v,lines,guards}=analysis, l=lines.find(x=>x.name===n);
  const [games,wins]=db.champions[n]||[];
  const team=short(v.teams[v.turn?.side??0]);
  const details=v.teams.flatMap((t,i)=>v.picks[i].filter(x=>x!==n).map(m=>{
    const same=(v.turn?.side??0)===i;
    const e=edge(n,m,same);
    return `<div class="detail"><b>${same?'With':'Into'} ${m}</b><span>${e.n?e.wins+' wins / '+e.n+' games':'Under 10 games'}</span></div>`;
  })).join('');
  show(n,`<p>${pool.get(n)?.join('  /  ')||'Outside the planning pool'} · ${games?wins+' wins in '+games+' games':'Under five games'}</p>
    ${v.teams.map((t,i)=>{const d=db.teams[t];return `<div class="detail"><b>${t}</b><span>${d.all.picks[n]||'&lt;2'} picks / ${d.all.n} games ${guards[i].critical.includes(n)?tag('Critical','hot'):''}</span></div>`;}).join('')}
    ${details?'<h3>Pair evidence · '+team+' perspective</h3>'+details:''}
    ${l?`<h3>What if ${team} ${v.turn.kind}s ${n}?</h3>
    <p>After this move <b>${fmt(l.after,2)}%</b> C9. ${l.reply?'After '+l.reply+' <b>'+fmt(l.projected,2)+'%</b> ('+pp(l.delta)+').':''}</p>
    ${l.risk?'<div class="alert">A self-pinch leaves an open role without a legal shortlist assignment.</div>':''}
    ${button('compare','Compare on desk →','ink',n)} ${button('commit',cap(v.turn.kind)+' '+n,'light',n)}`:
    tag(v.locks.has(n)?'Fearless locked':v.used.has(n)?'Used this game':!v.turn?'Draft closed':'No open role')}`);
}
function listOptions(){
  const q=$('#query').value.trim().toLowerCase();
  const hits=analysis.lines.filter(l=>l.name.toLowerCase().includes(q)&&(filter==='All'||pool.get(l.name).includes(filter)));
  $('#hits').innerHTML=hits.map(l=>`<button class="detail" data-do="compare" data-name="${l.name}"><b>${l.name} ${l.risk?tag('Pinch','hot'):''}</b><span>${pool.get(l.name).join(' · ')}</span><strong>${fmt(l.projected,2)}%</strong></button>`).join('')||'<p>No legal option. Check locked picks in Series.</p>';
}
function search(){
  filter='All';
  show('Compare a champion',`<label class="label" for="query">Search the legal pool</label><div class="row"><input id="query" type="search" aria-label="Champion" autocomplete="off" placeholder="Type a name…"><select id="role" aria-label="Role">${menu(['All',...roles],filter)}</select></div>
    <p class="note">Select a row to preview the move. Percentages show C9 after the reply.</p><div id="hits"></div>`);
  listOptions();$('#query').focus();
}
function exportBrief(){
  const l=current(),{v,guards,odds}=analysis;
  show('Pre-match brief',`<div class="preview"><div class="eyebrow">Game ${v.number} · ${v.wins.join('–')} · ${v.locks.size} locked</div><h3>Cloud9 Kia vs ${s.enemy}</h3><p>${l?short(v.teams[v.turn.side])+' '+v.turn.kind+' '+l.name+(l.reply?' → '+l.reply:'')+' · '+pp(l.delta):'Draft closed'}<br>C9 now · ${fmt(odds)}% model estimate</p>
  ${guards.map((g,i)=>`<div class="detail"><b>${v.teams[i]}</b><span>${!g.feasible?'Expand shortlist':g.critical.length?'Protect '+g.critical.join(', '):'Covered'}</span></div>`).join('')}</div>
  <p>Includes the series, alternatives, reserve match, sample sizes and model limits.</p>
  <div class="actions">${button('md','Markdown ↓','ink')}${button('json','JSON ↓','light')}</div>`);
}
function commit(n,confirmed=false){
  const l=analysis.lines.find(x=>x.name===n);
  if(!l)return;
  if(l.risk&&!confirmed){
    show('Pinch warning',`<p>Banning <b>${n}</b> breaks five-role coverage for ${analysis.v.teams[analysis.v.turn.side]} at depth ${s.depth}. You can pick beyond this shortlist.</p>
      ${button('close','Keep '+n,'ink')} ${button('force','Ban anyway','light',n)}`);return;
  }
  const t=analysis.v.turn; update(play(s,n),short(analysis.v.teams[t.side])+' '+(t.kind==='ban'?'banned ':'picked ')+n);
}
function settings(setup){
  show(setup?'Opponent & order':'Start a series',`<p>${setup?'Keep the current moves and rescore against another opponent.':'Replace this practice board with an empty best of five.'}</p>
  <label class="label">Opponent<select id="enemy">${menu(opponents,s.enemy)}</select></label>
  <label class="label">First pick<select id="goes" ${setup&&analysis.v.g.moves.length?'disabled':''}>${menu(['Cloud9 Kia','Opponent'],setup&&analysis.v.g.first?'Opponent':'Cloud9 Kia')}</select></label>
  ${button(setup?'apply':'start',setup?'Apply changes':'Start game 1','ink')}</p>`);
}
function inspectGame(k){
  const g=s.games[k-1];
  if(!g)return;
  show('Game '+k+' · '+g.moves.length+'/20',`<p>${k<s.games.length?'Picks are locked for both teams. Ordinary bans have reset.':'Current board · '+(s.drill?'practice scenario':'manual input')}</p>`+
    g.moves.map((n,i)=>{const t=turn(g.first,i);return `<div class="detail"><span>${i+1} · ${short(analysis.v.teams[t.side])} ${t.kind}</span><b>${n}</b></div>`;}).join(''));
}
function desk(){if(location.hash!=='#desk')location.hash='desk';else render();}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-do]');if(!b)return;
  const act=b.dataset.do,n=b.dataset.name,{v,guards}=analysis;
  const g=guards[side];
  switch(act){
    case 'close':dialog.close();break;
    case 'select':choice=n;render();if(innerWidth<580)main.querySelector('.hero').scrollIntoView();break;
    case 'compare':choice=n;dialog.close();desk();window.scrollTo(0,0);break;
    case 'side':side=Number(n);render();break;
    case 'undo':if(s.games.length===1&&!v.g.moves.length)return toast('Nothing to undo');update(undo(s),'Last step undone');break;
    case 'commit':case 'force':commit(n,act==='force');break;
    case 'new':case 'setup':settings(act==='setup');break;
    case 'start':case 'apply':{
      const enemy=$('#enemy').value,first=$('#goes').selectedIndex;
      const next=act==='start'?fresh(enemy,first):structuredClone(s);next.enemy=enemy;next.games.at(-1).first=first;
      if(act==='start')side=0;update(next);desk();break;}
    case 'finish':update(finish(s,Number(n),$('#first').selectedIndex));break;
    case 'load':side=0;update(rehearsal(Number(n),s.enemy));desk();break;
    case 'coverDepth':{const pinned=choice; update({...s,depth:Number(n)});choice=pinned;render();toast('One-ban cover restored');break;}
    case 'more':case 'less':{
      const depth=Math.max(1,Math.min(20,s.depth+(act==='more'?1:-1)));
      if(depth===s.depth)return toast('Choose one to twenty per role');
      const old=choice;update({...s,depth});choice=old;render();break;}
    case 'expand':expanded=!expanded;render();break;
    case 'search':search();break;
    case 'evidence':inspect(current().name);break;
    case 'inspect':inspect(n);break;
    case 'inspectGame':inspectGame(Number(n));break;
    case 'lane':{
      const l=g.lanes.find(t=>t.role===n);
      show(n+' · '+v.teams[side],`<p>${l.locked?'Already filled by '+l.locked:l.free.length+' of '+l.list.length+' still available'} · ordered by team usage</p>`+
        l.list.map(m=>`<button class="detail" data-do="inspect" data-name="${m}"><b>${m}</b>${tag(v.locks.has(m)?'Fearless locked':v.used.has(m)?'Used':g.critical.includes(m)?'Critical':'Free',g.critical.includes(m)?'hot':'')}</button>`).join(''));break;}
    case 'coverage':show(g.feasible?'One feasible five':'Incomplete shortlist',`<p>${v.teams[side]} · ${g.flex} possible layout${g.flex===1?'':'s'} of committed picks. A critical champion is indispensable across all feasible layouts.</p>`+
      g.lanes.map(l=>`<div class="detail"><b>${l.role}</b><span>${l.locked||g.assignment[l.role]||'No complete match'} ${tag(l.locked?'Picked':'Reserve')}</span></div>`).join(''));break;
    case 'brief':exportBrief();break;
    case 'md':case 'json':{
      const f=brief(s,choice),a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([act==='md'?f.markdown:JSON.stringify(f.report,null,2)],{type:act==='md'?'text/markdown':'application/json'}));
      a.download='Fifth-Window-G'+v.number+'.'+act;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);break;}
  }
});
document.addEventListener('input',e=>{if(e.target.id==='query')listOptions();});
document.addEventListener('change',e=>{
  const {id,value}=e.target;
  if(id==='drill'&&value){
    e.target.value='';
    show('Load game '+value+'?',`<p>This replaces the current board with a legal practice draft based on pooled preferences. The score and moves illustrate a rehearsal.</p>${button('load','Load practice board','ink',value)} ${button('close','Cancel','light')}`);
  }
  if(id==='role'){filter=value;listOptions();}
  if(id==='order'){order=value;render();}
});
window.addEventListener('keydown',e=>{
  if(e.key==='/'&&!dialog.open&&analysis.v.turn&&!e.metaKey&&!e.ctrlKey&&e.target.tagName!=='SELECT'){e.preventDefault();search();}
});
window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0);});
render();
