import test from 'node:test';
import assert from 'node:assert/strict';
import {available,studioHealth,studioStatus,studioURL} from '../../studio/services.mjs';

test('Studio distinguishes a reusable API from stale, foreign and offline servers',async t=>{
 let answer;
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  assert.equal(url,studioURL+'health.json');
  assert.equal(options.redirect,'error');
  if(answer instanceof Error)throw answer;
  return Response.json(answer);
 });
 answer={app:'aegis-front-studio'};
 assert.equal(await studioStatus(),'incompatible');
 assert.equal(await available(studioURL),false);
 answer={...studioHealth,api:studioHealth.api+1};
 assert.equal(await studioStatus(),'incompatible');
 answer=studioHealth;
 assert.equal(await available(studioURL),true);
 answer={app:'another-server'};
 assert.equal(await studioStatus(),'occupied');
 answer=new Error('timed out');
 assert.equal(await studioStatus(),'occupied');
 answer=new Error('failed',{cause:{code:'ECONNREFUSED'}});
 assert.equal(await studioStatus(),'offline');
});

test('Studio test port changes only its own loopback endpoint',async()=>{
 const initial=process.env.AEGIS_STUDIO_PORT;
 try{
  process.env.AEGIS_STUDIO_PORT='24301';
  const custom=await import('../../studio/services.mjs?local');
  assert.equal(custom.studioURL,'http://127.0.0.1:24301/studio/');
  assert.equal(custom.alphaURL,'http://127.0.0.1:4390/');
  assert.equal(custom.alpha2URL,'http://127.0.0.1:4392/');
  for(const [i,port] of ['4390','4392','0','65536','4179@host','4179/path'].entries()){
   process.env.AEGIS_STUDIO_PORT=port;
   await assert.rejects(import('../../studio/services.mjs?bad='+i),/AEGIS_STUDIO_PORT/);
  }
 }finally{
  if(initial===undefined)delete process.env.AEGIS_STUDIO_PORT;
  else process.env.AEGIS_STUDIO_PORT=initial;
 }
});
