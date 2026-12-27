import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AUDIO_KEY,SOUNDS,readAudioSettings,soundSamples,impactBatch,createAudio} from '../../web/src/effects/audio.mjs';
test('오디오 설정만 전용 버전 키에 저장하며 손상·미지원 저장에도 동작한다',()=>{
 const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 values.set('aegis-front:v1','battle');const audio=createAudio({storage});audio.setVolume(.8);audio.setMuted(true);
 assert.deepEqual(readAudioSettings(storage),{version:1,volume:.8,muted:true});assert.equal(values.get('aegis-front:v1'),'battle');
 values.set(AUDIO_KEY,'broken');assert.equal(readAudioSettings(storage).volume,.35);
 values.set(AUDIO_KEY,JSON.stringify({version:2,volume:.8,muted:true}));assert.equal(readAudioSettings(storage).muted,false);
 const denied=createAudio({storage:{getItem(){throw Error();},setItem(){throw Error();}}});assert.doesNotThrow(()=>denied.setMuted(true));assert.equal(denied.settings.muted,true);
});
test('합성 효과음은 짧고 유한하며 끝이 감쇠하고 서로 다른 파형이다',()=>{
 const signatures=new Set();for(const name of Object.keys(SOUNDS)){
  const samples=soundSamples(name,24000);assert.ok(samples.length<=6000);assert.equal(samples[0],0);let energy=0;
  for(const n of samples){assert.ok(Number.isFinite(n)&&Math.abs(n)<=.851);energy+=n*n;}
  assert.ok(energy>1);assert.ok(Math.abs(samples.at(-1))<.01);assert.deepEqual(soundSamples(name,24000),samples);
  signatures.add(samples.slice(100,110).join(','));
 }assert.equal(signatures.size,Object.keys(SOUNDS).length);
});
test('동시 피격은 차단과 중요한 결과를 최대 두 소리로 요약한다',()=>{
 assert.deepEqual(impactBatch({hit:true}),['hit']);
 assert.deepEqual(impactBatch({hit:true,block:true}),['block']);
 assert.deepEqual(impactBatch({hit:true,break:true}),['break']);
 assert.deepEqual(impactBatch({hit:true,block:true,break:true}),['block','break']);
 assert.deepEqual(impactBatch({hit:true,block:true,break:true,defeat:true}),['block','defeat']);
});
test('음소거·0 음량·백그라운드·오디오 미지원은 지연 없이 안전하게 소리를 건너뛴다',async()=>{
 let attempts=0;const audio=createAudio({contextFactory:()=>{attempts++;throw Error('Unavailable');}});
 audio.setMuted(true);assert.equal(await audio.unlock(),false);assert.equal(attempts,0);
 audio.setMuted(false);audio.setVolume(0);assert.equal(await audio.unlock(),false);assert.equal(attempts,0);
 audio.setVolume(1);audio.setVisible(false);assert.equal(await audio.unlock(),false);assert.equal(attempts,0);
 audio.setVisible(true);assert.equal(await audio.unlock(),false);assert.equal(attempts,1);assert.equal(audio.play('shot'),false);assert.doesNotThrow(()=>audio.impact('defeat'));assert.equal(audio.inspect().active,0);
});
