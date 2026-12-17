import { pool } from './roles.mjs';
import results from './results.mjs';

export type Side = 0 | 1;
export type Game = {first: Side, moves: string[], winner?: Side};
export type Series = {enemy: string, games: Game[], depth: number, drill: boolean};
export const opponents = Object.keys(results.teams).filter(k=>k!=='Cloud9 Kia');
export const sequence = 'ABABABabbaabBABAbaab';
export function turn(first: Side, i: number){
  if (!Number.isInteger(i) || i<0 || i>=20) return null;
  const letter = sequence[i];
  return {side:(letter.toLowerCase()==='a'?first:1-first) as Side,
    kind:letter===letter.toUpperCase()?'ban':'pick', round:i<6?1:i<12?2:i<16?3:4};
}
export function fresh(enemy='LYON', first: Side=0): Series {
  return {enemy, depth:5, games:[{first,moves:[]}], drill:false};
}
// Return every feasible assignment of committed picks. No greedy flex locking.
export function allocations(picks:string[]) {
  let list:Record<string,string>[]=[{}];
  for (const name of picks) {
    const next:Record<string,string>[]=[];
    for (const a of list) for (const r of pool.get(name) || []) if (!a[r]) next.push({...a,[r]:name});
    list=next;
  }
  return list;
}
export function read(s:Series) {
  if (!opponents.includes(s.enemy)||!Number.isInteger(s.depth)||s.depth<1||s.depth>20||
      typeof s.drill!=='boolean'||!Array.isArray(s.games)||s.games.length<1||s.games.length>5)
    throw Error('Invalid series settings');
  const locks=new Set<string>(), wins=[0,0];
  let current;
  for (const [index,g] of s.games.entries()) {
    if (wins.includes(3)||![0,1].includes(g.first)||!Array.isArray(g.moves)||g.moves.length>20)
      throw Error('Invalid game order');
    const picks:string[][]=[[],[]], bans:string[][]=[[],[]], used=new Set(locks);
    for (const [i,n] of g.moves.entries()) {
      if (!pool.has(n)||used.has(n)) throw Error('Champion already used or unknown');
      const t=turn(g.first,i)!;
      (t.kind==='pick'?picks:bans)[t.side].push(n);
      used.add(n);
    }
    if (picks.some(p=>!allocations(p).length)) throw Error('No legal role assignment');
    const last=index===s.games.length-1;
    if (g.winner!==undefined) {
      if (![0,1].includes(g.winner)||g.moves.length!==20) throw Error('Finish the draft before scoring');
      wins[g.winner]++;
    }
    if (!last) {
      if (g.winner===undefined) throw Error('Missing result');
      picks.flat().forEach(n=>locks.add(n));
    } else current={g,picks,bans,used,locks,wins,turn:turn(g.first,g.moves.length),
      teams:['Cloud9 Kia',s.enemy],done:wins.includes(3),number:index+1};
  }
  return current!;
}
export function play(s:Series,n:string):Series {
  const next=structuredClone(s),g=next.games.at(-1)!;
  if (g.moves.length>=20) throw Error('Draft complete');
  g.moves.push(n);
  read(next);
  return next;
}
export function finish(s:Series,won:Side,first:Side=0):Series {
  const next=structuredClone(s),g=next.games.at(-1)!;
  if(g.winner!==undefined||![0,1].includes(won)||![0,1].includes(first)) throw Error('Invalid result');
  g.winner=won;
  if(!read(next).done) next.games.push({first,moves:[]});
  read(next);
  return next;
}
export function undo(s:Series):Series {
  const next=structuredClone(s), last=next.games.at(-1)!;
  if(last.winner!==undefined) delete last.winner;
  else if(last.moves.length) last.moves.pop();
  else if(next.games.length>1) {next.games.pop();delete next.games.at(-1)!.winner;}
  read(next);
  return next;
}
// A designed rehearsal generated from team preferences, never a replay or match result.
export function rehearsal(n=5,enemy='LYON'):Series {
  if(!Number.isInteger(n)||n<1||n>5) throw Error('Choose games 1 to 5');
  const s=fresh(enemy);
  s.drill=true; s.depth=[0,4,5,6,10,13][n];
  const unavailable=new Set<string>();
  for(let k=0;k<n-1;k++){
    const first=(k%2) as Side;
    const draft:Game={first,moves:[],winner:first};
    const p=[0,0], plan=[['Jungle','Bot','Mid','Top','Support'],['Bot','Support','Jungle','Mid','Top']];
    const used=new Set(unavailable);
    const order=Array.from({length:20},(_,i)=>turn(first,i)!);
    const picks=new Map<number,string>();
    // Prefer specialists so later flex choices remain meaningful.
    order.forEach((t,i)=>{
      if(t.kind!=='pick')return;
      const role=plan[t.side][p[t.side]++];
      const field=results.teams[t.side?enemy:'Cloud9 Kia'].all.picks;
      const name=Object.keys(field).find(name=>!used.has(name)&&pool.get(name)?.includes(role))
        || [...pool.keys()].find(name=>!used.has(name)&&pool.get(name).includes(role))!;
      picks.set(i,name);used.add(name);unavailable.add(name);
    });
    order.forEach((t,i)=>{
      const stats=results.teams[t.side?enemy:'Cloud9 Kia'].bans.picks;
      const name=picks.get(i)||[...Object.keys(stats),...pool.keys()].find(m=>pool.has(m)&&!used.has(m))!;
      draft.moves.push(name);used.add(name);
    });
    s.games[k]=draft;
    s.games[k+1]={first:0,moves:[]};
  }
  read(s);
  return s;
}
