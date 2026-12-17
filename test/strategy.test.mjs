import test from 'node:test';
import assert from 'node:assert/strict';
import {pinch} from '../src/pinch.mjs';
import {cover,safeDepth,edge,signal,position,unlocked,analyze,percent,brief,tendencies} from '../src/strategy.ts';
import {read,play,fresh,rehearsal} from '../src/series.ts';
import {names,pool} from '../src/roles.mjs';
import db from '../src/results.mjs';
const s=rehearsal(3),v=read(s),a=analyze(s);
function exhaustive(roles,pool){
  if(!roles.length)return true;
  return pool.some((c,i)=>c.roles.includes(roles[0])&&exhaustive(roles.slice(1),pool.filter((_,j)=>j!==i)));
}
test('Junie matching and every critical deletion agree with brute force for all 3 by 4 graphs',()=>{
  const roles=['T','J','M'];
  for(let mask=0;mask<4096;mask++){
    const p=Array.from({length:4},(_,i)=>({name:String(i),roles:roles.filter((_,j)=>mask&(1<<(3*i+j)))}));
    const m=pinch(roles,p), ok=exhaustive(roles,p);
    assert.equal(m.feasible,ok);
    assert.deepEqual(m.critical,ok?p.filter(x=>!exhaustive(roles,p.filter(y=>x!==y))).map(x=>x.name):[]);
    if(ok){
      assert.equal(new Set(Object.values(m.assignment)).size,3);
      for(const role of roles)assert.ok(p[+m.assignment[role]].roles.includes(role));
    }
  }
});
test('GRID game denominator & patch scope',()=>{
  assert.equal(Object.values(db.years).reduce((x,y)=>x+y),db.games);
  assert.equal(db.games,1694);assert.equal(db.series,728);assert.equal(db.feeds,35);
});
test('aggregates omit rare rows and impossible counts',()=>{
  for(const group of [db.together,db.against])for(const [key,[n,w]] of Object.entries(group)){
    const [a,b]=key.split('|');assert.ok(a<b&&n>=10&&w<=n&&w>=0);
  }
});
test('all team counts have valid denominators and editorial role coverage',()=>{
  for(const team of Object.values(db.teams)){
    assert.equal(team.early.n+team.late.n,team.all.n);
    for(const bucket of Object.values(team))for(const [name,n] of Object.entries(bucket.picks)){
      assert.ok(n>=2&&n<=bucket.n);assert.ok(pool.has(name),name);
    }
  }
});
test('ally pair is symmetric',()=>{
  for(const pair of Object.keys(db.together)){
    const [x,y]=pair.split('|');assert.deepEqual(edge(x,y,true),edge(y,x,true));
  }
});
test('opposition is antisymmetric',()=>{
  for(const pair of Object.keys(db.against)){
    const [x,y]=pair.split('|'),one=edge(x,y),two=edge(y,x);
    assert.equal(one.wins+two.wins,one.n);assert.equal(one.value+two.value,0);
  }
});
test('missing pair has zero weight',()=>assert.equal(edge('Ahri','unknown').value,0));
test('shrinkage moves observed ally rate toward half',()=>{
  const [x,y]=Object.keys(db.together).find(k=>db.together[k][0]!==2*db.together[k][1]).split('|');
  const p=edge(x,y,true);assert.ok(Math.abs(p.value)<Math.abs(p.wins/p.n-.5));
});
test('team history changes form without altering global prior',()=>{
  const p=signal(v,0,'Corki'),q=signal(v,1,'Corki');assert.equal(p.prior,q.prior);assert.notEqual(p.form,q.form);
});
test('early and late scouting split stays denominated',()=>{
  const siv=tendencies('LYON').find(x=>x.name==='Sivir');
  assert.equal(siv.shift,11.83);assert.equal(siv.early,2);assert.equal(siv.late,4);
});
test('shortlist warning identifies both critical picks',()=>{
  const g=cover(v,0,6);assert.deepEqual(g.critical,['Jhin','Orianna']);assert.ok(g.feasible);
});
test('wider pool restores one-ban cover with the smallest possible increment',()=>{
  const k=safeDepth(v,0,6);assert.equal(k,10);assert.ok(cover(v,0,k-1).critical.length);
  assert.deepEqual(cover(v,0,k).critical,[]);
});
test('a flagged ban actually breaks coverage',()=>{
  const row=a.lines.find(x=>x.name==='Orianna');assert.equal(row.risk,true);
  assert.equal(cover(read(play(s,row.name)),0,6).feasible,false);
});
test('removed champion never appears in either ply',()=>{
  for(const x of a.lines){assert.ok(!v.used.has(x.name)&&!v.used.has(x.reply));assert.notEqual(x.name,x.reply);}
});
test('two-ply ban search counts every ordered pair',()=>{
  const n=names.length-v.used.size;assert.equal(a.nodes,n*(n-1));
});
test('neutral position yields 50 percent',()=>assert.equal(percent(position(v)),50));
test('minimax responds from the other side and reproduces both positions',()=>{
  const l=a.lines[0],next=play(s,l.name),m=read(next);
  const scores=unlocked(m,m.turn).map(n=>percent(position(read(play(next,n)))));
  assert.equal(l.after,+percent(position(m)).toFixed(2));assert.equal(l.projected,+Math.min(...scores).toFixed(2));
});
test('consecutive picks optimize for one side with a legal second choice',()=>{
  let t=fresh();
  for(let i=0;i<7;i++)t=play(t,analyze(t).lines[0].name);
  const q=analyze(t),l=q.lines[0],next=play(t,l.name),m=read(next);
  assert.equal(q.v.turn.side,q.next.side);
  const scores=unlocked(m,m.turn).map(n=>percent(position(read(play(next,n)))));
  assert.equal(l.projected,+Math.min(...scores).toFixed(2));
});
test('selected leaf recomputes independently on every round',()=>{
  let t=rehearsal(5);
  while(read(t).turn){
    const z=analyze(t),l=z.lines[0];t=play(t,l.name);
    const leaf=l.reply?play(t,l.reply):t;
    assert.ok(Math.abs(percent(position(read(leaf)))-l.projected)<.00501);
  }
});
test('final pick uses one ply, then no further actions',()=>{
  let t=fresh();for(let j=0;j<19;j++)t=play(t,analyze(t).lines[0].name);
  const z=analyze(t);assert.equal(z.next,null);assert.ok(z.lines.every(x=>!x.reply));
  assert.equal(analyze(play(t,z.lines[0].name)).lines.length,0);
});
test('stable order and monotonic estimates for either team',()=>{
  const b=analyze(play(s,'Rell'));
  for(const z of [a,b])assert.ok(z.lines.every((x,i)=>x.projected>0&&x.projected<100&&
    (!i||(z.v.turn.side?1:-1)*(x.projected-z.lines[i-1].projected)>=0)));
  assert.deepEqual(analyze(s).lines,a.lines);
});
test('brief carries the selected line and exact board',()=>{
  const out=brief(s,'Jinx');assert.equal(out.report.choice.name,'Jinx');assert.deepEqual(out.report.series,s);
  assert.match(out.markdown,/Jinx → Orianna/);assert.match(out.markdown,/20 locked/);assert.ok(out.report.warning);
});
test('files contain only aggregate keys',()=>{
  assert.doesNotMatch(JSON.stringify(db),/player_id|started_at|game_id|series_id|stateDelta|team_id/);
});
