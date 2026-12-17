import {stripTypeScriptTypes} from 'node:module';
import {readFile, writeFile, rename, rm, mkdtemp} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
export async function build(out='dist'){
  const staging=await mkdtemp('.static-');
  const digest=createHash('sha256');
  try{
    for(const [folder,list] of [['src',['pinch.mjs','results.mjs','roles.mjs','series.ts','strategy.ts','desk.mjs']],
        ['public',['index.html','design.css','mark.svg']]]){
      for (const name of list) {
        let body=await readFile(folder+'/'+name,'utf8');
        if(name.endsWith('.ts'))body=stripTypeScriptTypes(body);
        body=body.replaceAll(".ts'",".js'").replaceAll(".mjs'",".js'");
        digest.update(name).update(body);
        await writeFile(staging+'/'+name.replace(/\.(mjs|ts)$/,'.js'),body);
      }
    }
    const version=digest.digest('hex').slice(0,16);
    await writeFile(staging+'/version.json',JSON.stringify({version})+'\n');
    if(out!=='dist')throw Error('Unsupported output');
    await rm('dist',{recursive:true,force:true});
    await rename(staging,'dist');
    return version;
  } finally {await rm(staging,{recursive:true,force:true});}
}
if(pathToFileURL(resolve(process.argv[1])).href===import.meta.url)console.log('Static release',await build());
