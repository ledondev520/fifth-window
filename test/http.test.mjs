import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {server,prefix} from '../serve.mjs';
import {rehearsal} from '../src/series.ts';
import {brief} from '../src/strategy.ts';
import {readdir} from 'node:fs/promises';
let app,host;
before(async()=>{app=await server();await new Promise(ok=>app.listen(0,'127.0.0.1',ok));host='http://127.0.0.1:'+app.address().port;});
after(()=>{app.closeAllConnections();app.close();});
const api=(body,type='application/json')=>fetch(host+'/api/brief',{method:'POST',headers:{'Content-Type':type},body});
test('local root redirects to exact static prefix',async()=>{
  const r=await fetch(host);assert.equal(r.url,host+prefix);assert.equal(r.status,200);
});
test('every static file is reachable, typed and served by the same build',async()=>{
  const {version}=await (await fetch(host+prefix+'version.json')).json();
  for(const path of await readdir('dist')){
    const r=await fetch(host+prefix+path);assert.equal(r.status,200);
    assert.equal(r.headers.get('x-fifth-window'),version);
    assert.ok(r.headers.get('content-type'));assert.ok((await r.text()).length);
  }
});
test('built modules expose the same engine as the server',async()=>{
  const {brief:client}=await import('../dist/strategy.js');
  assert.deepEqual(client(rehearsal(5)),brief(rehearsal(5)));
});
test('static prefix cannot read source or local files',async()=>{
  for(const file of ['../package.json','src/roles.mjs','test','/','%2e%2e/package.json']){
    assert.equal((await fetch(host+prefix+file)).status,404);
  }
});
test('POST result exactly matches client brief',async()=>{
  const series=rehearsal(3),r=await api(JSON.stringify({series,selected:'Jinx'}));
  assert.equal(r.status,200);assert.deepEqual(await r.json(),JSON.parse(JSON.stringify(brief(series,'Jinx'))));
});
test('malformed requests rejected',async()=>{
  for (const data of ['{"','{}','{"series":{"games":[]}}'])assert.equal((await api(data)).status,400);
});
test('reuse of a locked champion rejected by API',async()=>{
  const series=rehearsal(5);series.games[4].moves.push(series.games[0].moves[6]);
  assert.equal((await api(JSON.stringify({series}))).status,400);
});
test('bounded body, method and MIME type',async()=>{
  assert.equal((await api('x'.repeat(17000))).status,413);
  assert.equal((await api('{}','text/plain')).status,415);
  assert.equal((await fetch(host+'/api/brief')).status,405);
});
test('page has no off-site executable or remote styles',async()=>{
  const r=await fetch(host+prefix);
  assert.match(r.headers.get('content-security-policy'),/script-src 'self'/);
  assert.doesNotMatch(await r.text(),/(src|href)="https?:/);
});
