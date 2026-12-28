import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {mkdtemp,rm,mkdir,copyFile,readFile,writeFile} from 'node:fs/promises';
import {createStudioAPI} from '../../studio/local/api.mjs';

test('Studio V4 API restricts origins, actions, paths and stale writes and restores local JSON',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'studio-api-'));
 const name='godot/alpha2/game/story/dialogue.ko.json',file=join(dir,name);
 await mkdir(dirname(file),{recursive:true});await copyFile(name,file);
 const original=await readFile(file,'utf8');
 const server=createServer((req,res)=>api(req,res,req.url.slice(1)));
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(async()=>{server.close();await rm(dir,{recursive:true,force:true,maxRetries:5})});
 const {port}=server.address(),api=createStudioAPI(dir,port),base='http://127.0.0.1:'+port;
 let session='v4';
 const post=(action,data={},headers={})=>fetch(base+'/'+action,{method:'POST',headers:{
  'Content-Type':'application/json',Origin:base,Referer:base+'/studio/','X-Studio':session,...headers
 },body:JSON.stringify(data)});
 assert.equal((await fetch(base+'/session')).status,405);
 assert.equal((await post('session',{}, {Origin:'https://example.org'})).status,403);
 assert.equal((await post('session',{}, {Referer:base+'/'})).status,403);
 assert.equal((await post('read')).status,403);
 session=(await (await post('session')).json()).session;
 assert.ok(session);
 assert.equal((await post('constructor')).status,404);
 assert.equal((await post('run',{id:'not-allowed'})).status,400);
 assert.equal((await post('read',{id:'../server.mjs'})).status,404);
 const id='dialogue',target=await (await post('read',{id})).json();
 const change={id,revision:target.revision,values:{'06_ask':'변경 전후 검수'}};
 const preview=await (await post('validate',change)).json();
 assert.equal(preview.changes[0].before,target.values['06_ask']);
 assert.equal(await readFile(file,'utf8'),original);
 const saved=await (await post('save',change)).json();
 assert.equal(saved.values['06_ask'],'변경 전후 검수');
 assert.equal((await post('save',change)).status,409);
 const restore={id,revision:saved.revision,backup:saved.backups[0].id};
 assert.equal((await (await post('previewRestore',restore)).json()).changes[0].after,target.values['06_ask']);
 assert.equal((await post('restore',restore)).status,200);
 assert.equal(await readFile(file,'utf8'),original);
 await writeFile(file,original+'\n');
 assert.equal((await post('save',change)).status,409);
});
