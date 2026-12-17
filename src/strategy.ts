import results from './results.mjs';
import {roles,pool,names} from './roles.mjs';
import {pinch} from './pinch.mjs';
import {allocations,read,turn} from './series.ts';
import type {Series} from './series.ts';

type View=ReturnType<typeof read>;
type Action=NonNullable<ReturnType<typeof turn>>;
export const percent=(x:number)=>100/(1+Math.exp(-x));
const rounded=(x:number)=>Math.round(x*100)/100;
const stage=(v:View)=>v.number<3?'early':'late';
const share=(b:{n:number,picks:Record<string,number>},n:string)=>(b.picks[n]||0)/(b.n||1);
export function edge(a:string,b:string,same=false){
  const key=a<b?a+'|'+b:b+'|'+a;
  const d=(same?results.together:results.against)[key];
  if(!d) return {n:0,wins:0,value:0};
  const [n,w]=d, wins=same||a<b?w:n-w;
  return {n,wins,value:(wins-.5*n)/(n+40)};
}
export function signal(v:View,side:number,name:string){
  const [n,w]=results.champions[name]||[0,0], data=results.teams[v.teams[side]];
  const form=.5*share(data.all,name)+.25*share(data.recent,name)+.25*share(data[stage(v)],name);
  return {n,w,form,prior:(w-.5*n)/(n+60),seen:data.all.picks[name]||0,
    value:.85*(w-.5*n)/(n+60)+.65*form};
}
// Preserve all possible flex assignments until evaluating each team's working pool.
export function cover(v:View,side:number,depth:number) {
  const data=results.teams[v.teams[side]].all.picks;
  const candidates=Object.keys(data).filter(n=>pool.has(n));
  const boards=allocations(v.picks[side]).map(assignment=>{
    const open=roles.filter(r=>!assignment[r]);
    const lanes=roles.map(role=>{
      const list=candidates.filter(n=>pool.get(n).includes(role)).slice(0,depth);
      return {role,locked:assignment[role],list,free:list.filter(n=>!v.used.has(n))};
    });
    const working=lanes.filter(l=>!l.locked);
    const cards=[...new Set(working.flatMap(l=>l.free))].map(name=>({
      name,roles:working.filter(l=>l.free.includes(name)).map(l=>l.role)
    }));
    const solved=pinch(open,cards);
    const quality=1000*Number(solved.feasible)-100*solved.critical.length+
      working.reduce((a,l)=>a+Math.min(l.free.length,4),0);
    return {...solved,lanes,quality};
  }).sort((a,b)=>b.quality-a.quality);
  const best=boards[0];
  // A ban is truly fatal only if every feasible allocation fails after it.
  const critical=best.critical.filter((n:string)=>boards.every(b=>!b.feasible||b.critical.includes(n)));
  return {...best,critical,flex:boards.length};
}
export function safeDepth(v:View, side:number, depth:number) {
  for(let k=depth;k<=20;k++){
    const g=cover(v,side,k);
    if(g.feasible&&!g.critical.length)return k;
  }
  return null;
}
export function unlocked(v:View,t:Action){
  const options=allocations(v.picks[t.side]);
  return names.filter(n=>!v.used.has(n)&&(t.kind==='ban'||
    options.some(a=>pool.get(n).some((r:string)=>!a[r]))));
}
function impact(v:View,t:Action,n:string){
  const s=t.side, other=1-s, own=signal(v,s,n);
  if(t.kind==='ban'){
    const rival=signal(v,other,n);
    return {base:.6*(rival.form-own.form),link:0,duel:0};
  }
  const sum=(list:string[],same:boolean)=>list.reduce((z,m)=>z+edge(n,m,same).value,0);
  return {base:own.value,link:.8*sum(v.picks[s],true),duel:.65*sum(v.picks[other],false)};
}
export function position(v:View) {
  let score=0;
  for(const s of [0,1]){
    const sign=s? -1:1;
    v.picks[s].forEach((n,i)=>{
      score+=sign*signal(v,s,n).value;
      for(const m of v.picks[s].slice(0,i))score+=sign*.8*edge(n,m,true).value;
      if(!s) for(const m of v.picks[1])score+=.65*edge(n,m,false).value;
    });
    for(const n of v.bans[s])score+=sign*.6*(signal(v,1-s,n).form-signal(v,s,n).form);
  }
  return score;
}
// Exhaustive two-action search. Precompute independent terms and add the only
// cross-action interaction in the inner loop. Consecutive turns maximize together.
export function analyze(s:Series){
  const v=read(s), now=v.turn, base=position(v), odds=percent(base);
  const guards=[cover(v,0,s.depth),cover(v,1,s.depth)];
  const next=turn(v.g.first,v.g.moves.length+1);
  const lines:any[]=[];
  let nodes=0;
  if(now){
    const options=(t:Action)=>unlocked(v,t).map(name=>{
      const parts=impact(v,t,name);
      const sign=t.side?-1:1;
      return {name,parts,change:sign*(parts.base+parts.link+parts.duel)};
    });
    const responses=next?options(next):[];
    const double=next&&next.kind==='pick'&&now.kind==='pick'&&now.side===next.side;
    for(const a of options(now)){
      const post=base+a.change;
      let leaf=post, reply='', count=0;
      const possible=double?allocations([...v.picks[now.side],a.name]):[];
      for(const b of responses){
        if(!next||b.name===a.name)continue;
        if(double&&!possible.some(z=>pool.get(b.name).some((r:string)=>!z[r])))continue;
        let value=post+b.change;
        if(now.kind==='pick'&&next.kind==='pick'){
          value+=(now.side?-1:1)*(double?.8:.65)*edge(a.name,b.name,!!double).value;
        }
        if(!reply||(next.side===0?value>leaf:value<leaf)){leaf=value;reply=b.name;}
        count++;
      }
      if(next&&!count)continue;
      nodes+=count||1;
      lines.push({name:a.name,reply,after:rounded(percent(post)),projected:rounded(percent(leaf)),
        delta:rounded(percent(leaf)-odds),parts:a.parts,count,
        risk:now.kind==='ban'&&guards[now.side].critical.includes(a.name),
        deny:guards[1-now.side].critical.includes(a.name)});
    }
    lines.sort((a,b)=>(now.side?-1:1)*(b.projected-a.projected)||a.name.localeCompare(b.name,'en'));
  }
  return {v,guards,odds:rounded(odds),next,lines,nodes};
}
export function tendencies(team:string) {
  const d=results.teams[team];
  return Object.keys(d.all.picks).map(name=>({name,early:d.early.picks[name]||0,late:d.late.picks[name]||0,
    shift:rounded(100*(share(d.late,name)-share(d.early,name))),n:d.all.picks[name],
    complete:!!(d.early.picks[name]&&d.late.picks[name])}));
}
export function brief(s:Series,selected=''){
  const {v,guards,odds,lines,nodes,next}=analyze(s);
  const line=lines.find(x=>x.name===selected)||lines[0];
  const team=results.teams[s.enemy];
  const plans=lines.filter(x=>!x.risk).slice(0,3);
  const fallback=v.teams.map((_,i)=>safeDepth(v,i,s.depth));
  const report={fallback,format:'fifth-window/1',series:s,locks:[...v.locks],score:v.wins,current:v.turn,next,
    odds,side:'Cloud9 Kia',choice:line||null,alternatives:plans,guards,nodes,revision:results.revision,
    sourceGames:results.games,opponent:team,warning:'Rehearsal estimate only. Historic associations do not establish causal effects.'};
  const display=(l:any)=>l.name+(l.reply?' → '+l.reply:'')+' · '+l.projected.toFixed(2)+'% C9 · '+ (l.delta>0?'+':'')+l.delta.toFixed(2)+' pp'+(l.risk?' · SELF-PINCH':'');
  const text=['# Fifth Window | Game '+v.number+' · Cloud9 Kia vs '+s.enemy,
    (s.drill?'Practice scenario':'Coach board')+' · BO5 · '+v.wins.join('–')+' · '+v.locks.size+' locked',
    '## Decision',v.turn?v.teams[v.turn.side]+' to '+v.turn.kind+' · '+display(line):'Draft closed',
    'Current C9 estimate '+odds.toFixed(1)+'% · '+nodes+' outcomes searched',report.warning,
    '## Alternatives',...plans.map(l=>'- '+display(l)),
    '## Role reserve · depth '+s.depth,
    ...guards.flatMap((g,i)=>['### '+v.teams[i],g.feasible?(g.critical.length?'Protect '+g.critical.join(', '):'One-ban cover intact.'):'Widen the shortlist before drafting.',
      fallback[i]?'One-ban cover at depth '+fallback[i]:'Add a new role option outside the pool.',
      ...g.lanes.map(l=>'- '+l.role+' — '+(l.locked?'picked '+l.locked:l.free.join(', ')||'empty'))]),
    '## Scouting notes',...['early','late','recent','bans'].map(b=>'- '+b+' ('+team[b].n+' games) · '+
      Object.entries(team[b].picks).slice(0,5).map(([k,n])=>k+' × '+n).join(', ')),
    '## Series',...s.games.map((g,k)=>'G'+(k+1)+' · '+g.moves.map((n,i)=>{
      const t=turn(g.first,i)!;return v.teams[t.side]+' '+t.kind+' '+n;}).join(' / ')),
    'GRID · '+results.games+' complete games · '+results.revision,'Counts below two hidden. See DATA.md for limits.'];
  return {report,markdown:text.join('\n\n')+'\n'};
}
