import http from 'node:http';
import {readFile, readdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {brief} from './src/strategy.ts';
import {read} from './src/series.ts';
import {build} from './build.mjs';
export const prefix='/play/fifth-window/';
export async function server(){
  const version=await build();
  const assets=new Map(await Promise.all((await readdir('dist')).map(async key=>[key,await readFile('dist/'+key)])));
  const mime={html:'text/html',css:'text/css',js:'application/javascript',json:'application/json',svg:'image/svg+xml'};
  return http.createServer(async (req,res)=>{
    const url=new URL(req.url,'http://localhost');
    res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self' data:; font-src 'self'; base-uri 'none'; frame-ancestors 'none'");
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Fifth-Window',version);
    function respond(code,body,type='text/plain'){
      res.writeHead(code,{'content-type':type+'; charset=utf-8'});res.end(body);
    }
    if(url.pathname==='/'){res.writeHead(302,{Location:prefix});return res.end();}
    if(url.pathname==='/favicon.ico')return respond(204,'');
    if(url.pathname==='/api/brief'){
      if(req.method!=='POST')return respond(405,'Send a POST request');
      if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return respond(415,'Expected JSON');
      try{
        let body='';
        for await(const chunk of req){
          body+=chunk.toString();
          if(body.length>16384)return respond(413,'Request too large');
        }
        const {series,selected}=JSON.parse(body);
        read(series);
        return respond(200,JSON.stringify(brief(series,selected)),'application/json');
      }catch{return respond(400,'Invalid or illegal draft');}
    }
    if(!['GET','HEAD'].includes(req.method))return respond(405,'Method not allowed');
    const path=url.pathname.slice(prefix.length)||'index.html';
    if(!url.pathname.startsWith(prefix)||!assets.has(path))return respond(404,'Missing resource');
    respond(200,assets.get(path),mime[path.split('.').at(-1)]);
  });
}
if(pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const app=await server();
  app.listen(Number(process.env.PORT||4377),'127.0.0.1',()=>console.log('http://127.0.0.1:'+app.address().port+prefix));
}
