import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mkdir,mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {createStudioAPI} from '../../studio/local/api.mjs';

test('Studio voices validates mix settings, preserves lines and rejects conflicting saves',async t=>{
 const root=await mkdtemp(join(tmpdir(),'studio-voices-'));
 const dir=join(root,'art/audio/voices'),file=join(dir,'catalog.json');
 await mkdir(dir,{recursive:true});
 const lines=[{id:'intro',text:'테스트'},{id:'chorus',text:'합창'}];
 const mix={cast:'A',crowd:'large',voiceDb:0,crowdDb:0,space:true};
 const original=JSON.stringify({...mix,lines});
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
 const {revision,...catalog}=await (await post('voices')).json();
 assert.deepEqual(catalog,{...mix,lines});
 const save=patch=>post('voices-save',{revision,...mix,...patch});
 for(const invalid of [{cast:'D'},{crowd:'medium'},{voiceDb:6.5},{crowdDb:-18.5},
                         {voiceDb:0.25},{crowdDb:'1'},{space:0},{space:undefined}]){
  assert.equal((await save(invalid)).status,400);
 }
 assert.equal(await readFile(file,'utf8'),original);
 const next={cast:'C',crowd:'small',voiceDb:-18,crowdDb:6,space:false};
 const replies=await Promise.all([save({...next,lines:[]}),save({...next,lines:[]})]);
 assert.deepEqual(replies.map(r=>r.status).sort(),[200,409]);
 const saved=await replies.find(r=>r.ok).json();
 assert.notEqual(saved.revision,revision);
 assert.deepEqual(saved,{...next,lines,revision:saved.revision});
 assert.deepEqual(await (await post('voices')).json(),saved);
 assert.deepEqual(JSON.parse(await readFile(file,'utf8')),{...next,lines});
 assert.equal((await save({cast:'B'})).status,409);
 assert.equal((await save({revision:saved.revision,cast:'B',voiceDb:-0.5})).status,200);
 assert.deepEqual(await readdir(dir),['catalog.json']);
 await writeFile(file,JSON.stringify({...mix,lines:[lines[0],lines[0]]}));
 assert.equal((await post('voices')).status,500);
});
