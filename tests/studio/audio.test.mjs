import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mkdir,mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {createStudioAPI} from '../../studio/local/api.mjs';

test('Studio audio saves only valid offsets and rejects concurrent and stale edits',async t=>{
 const root=await mkdtemp(join(tmpdir(),'studio-audio-'));
 const dir=join(root,'art/audio'),file=join(dir,'catalog.json');
 await mkdir(dir,{recursive:true});
 const items=[
  {id:'shot',name:'발사',kind:'sfx',scene:'전투',src:'/art/audio/sfx/shot.wav',original:'/art/audio/raw.wav',db:0,base:-4},
  {id:'title',name:'시작',kind:'bgm',scene:'시작',src:'/art/audio/title.wav',original:null,db:0,base:-9}
 ];
 const original=JSON.stringify({version:1,items});
 await writeFile(file,original);
 const server=createServer((req,res)=>api(req,res,req.url.slice(1)));
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(async()=>{server.close();await rm(root,{recursive:true,force:true,maxRetries:5})});
 const {port}=server.address(),api=createStudioAPI(root,port),base='http://127.0.0.1:'+port;
 let session='v4';
 const post=(action,data={})=>fetch(base+'/'+action,{method:'POST',headers:{
  'Content-Type':'application/json',Origin:base,Referer:base+'/studio/','X-Studio':session
 },body:JSON.stringify(data)});
 session=(await (await post('session')).json()).session;
 const result=await (await post('audio')).json();
 assert.deepEqual(result.items,items);
 const save=gains=>post('audio-save',{revision:result.revision,gains});
 for(const invalid of [null,[],{}, {shot:1,title:6.5},{shot:-18.5},{shot:0.25},{shot:'1'},{constructor:1}]){
  assert.equal((await save(invalid)).status,400);
 }
 assert.equal(await readFile(file,'utf8'),original);
 const replies=await Promise.all([save({shot:-2.5}),save({shot:-2.5})]);
 assert.deepEqual(replies.map(r=>r.status).sort(),[200,409]);
 const saved=await replies.find(r=>r.ok).json();
 items[0].db=-2.5;
 assert.deepEqual(saved.items,items);
 assert.deepEqual(await (await post('audio')).json(),saved);
 assert.deepEqual(JSON.parse(await readFile(file,'utf8')),{version:1,items});
 assert.equal((await save({shot:0})).status,409);
 assert.equal((await post('audio-save',{revision:saved.revision,gains:{shot:-18,title:6}})).status,200);
 assert.deepEqual(await readdir(dir),['catalog.json']);
});
