import test from 'node:test';
import assert from 'node:assert/strict';
import {sequence,turn,read,play,finish,undo,allocations,rehearsal,fresh,opponents} from '../src/series.ts';
import {unlocked,analyze} from '../src/strategy.ts';
import {names,pool} from '../src/roles.mjs';
const throws=fn=>assert.throws(fn);
function full(s){
  while(read(s).turn){
    const v=read(s), n=unlocked(v,v.turn)[0];
    assert.ok(n);
    s=play(s,n);
  }
  return s;
}
test('draft is five picks and five bans per team',()=>{
  assert.equal(sequence.length,20);
  for(const ch of 'AaBb')assert.equal([...sequence].filter(x=>x===ch).length,5);
});
test('pro sequence including second ban reversal and last red pick',()=>{
  assert.equal(sequence,'ABABABabbaabBABAbaab');
  assert.deepEqual([5,6,11,12,15,16,19].map(i=>turn(0,i).round),[1,2,2,3,3,4,4]);
});
test('opponent-first flips all sides without changing stage',()=>{
  for(let i=0;i<20;i++){
    const t=turn(0,i);assert.deepEqual(turn(1,i),{...t,side:1-t.side});
  }
});
test('turn boundaries reject fractional and completed indices',()=>{
  for(const i of [-1,.5,20,Infinity])assert.equal(turn(1,i),null);
});
test('each team can open a manual series',()=>assert.equal(read(fresh('T1',1)).turn.side,1));
test('a move leaves the input immutable',()=>{
  const s=fresh(), t=play(s,'Azir');
  assert.equal(read(s).used.size,0);assert.deepEqual(read(t).bans,[['Azir'],[]]);
});
test('a duplicate in one game is rejected for both sides',()=>throws(()=>play(play(fresh(),'Gnar'),'Gnar')));
test('unknown champion rejected before export',()=>throws(()=>play(fresh(),'<script>')));
test('prior picks lock both sides',()=>{
  const s=rehearsal(3);for(const n of read(s).locks) throws(()=>play(s,n));
});
test('a prior ban can return next game',()=>{
  const t=full(fresh()),previous=read(t),s=finish(t,0);
  const n=previous.bans[1][0];assert.ok(read(play(s,n)).used.has(n));
});
test('empty state cannot be scored',()=>throws(()=>finish(fresh(),0)));
test('last move ends legal actions',()=>{const t=full(fresh());assert.equal(read(t).turn,null);throws(()=>play(t,'Vi'));});
test('win three stops the series and scoring',()=>{
  let s=fresh();for(let i=0;i<3;i++)s=finish(full(s),1,i%2);
  assert.equal(read(s).done,true);assert.equal(s.games.length,3);throws(()=>finish(s,1));
  assert.equal(read(undo(s)).done,false);
});
test('deciding game consumes 40 prior picks',()=>{
  const s=rehearsal(5);assert.equal(read(s).locks.size,40);assert.deepEqual(read(s).wins,[2,2]);
  assert.equal(read(finish(full(s),0)).done,true);
});
test('undo a current move exactly',()=>{const s=rehearsal(3);assert.deepEqual(undo(play(s,'Rell')),s);});
test('undo a scored game back across the boundary',()=>{
  const t=full(fresh());assert.deepEqual(undo(finish(t,0,1)),t);
});
test('undo on empty is idempotent',()=>assert.deepEqual(undo(fresh()),fresh()));
test('reject a sixth game',()=>{const s=rehearsal(5);s.games.push(s.games.at(-1));throws(()=>read(s));});
test('do not allow an unscored gap',()=>{const s=rehearsal(3);delete s.games[0].winner;throws(()=>read(s));});
test('reject a forged winning side',()=>{const s=rehearsal(3);s.games[0].winner=3;throws(()=>read(s));});
test('reject impossible role assignments',()=>{
  const s=fresh();s.games[0].moves=['Ahri','Vi','Zyra','Gnar','Olaf','Nami','Leona','Zeri','Rell','Braum'];
  throws(()=>read(s));
});
test('flex allocation preserves multiple legal lanes',()=>{
  const list=allocations(['Poppy','Vi']);assert.ok(list.length>=2);assert.ok(list.every(x=>x.Jungle==='Vi'));
});
test('all supported team drills have legal pick counts and unique locks',()=>{
  for(const team of opponents)for(let i=1;i<=5;i++){
    const s=rehearsal(i,team);assert.equal(read(s).locks.size,(i-1)*10);assert.equal(read(s).number,i);
  }
});
test('reject malformed settings',()=>{
  for(const patch of [{depth:0},{depth:21},{depth:3.1},{games:[]},{enemy:'__proto__'},{drill:'true'}])
    throws(()=>read({...fresh(),...patch}));
});
test('reject invalid drill numbers',()=>{for(const n of [0,6,1.4])throws(()=>rehearsal(n));});
test('champion roles consist of distinct known sets',()=>{
  assert.ok(names.length>=150);
  for(const n of names){const r=pool.get(n);assert.ok(r.length);assert.equal(new Set(r).size,r.length);}
});
test('all twenty recommended steps are legal with either opener',()=>{
  for(const first of [0,1]){
    let s=fresh('T1',first);
    for(let i=0;i<20;i++)s=play(s,analyze(s).lines[0].name);
    assert.deepEqual(read(s).picks.map(x=>x.length),[5,5]);
  }
});
