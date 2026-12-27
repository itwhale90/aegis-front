import {pathToFileURL} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {initial} from '../../core/maps/stages.mjs';
import {apply} from '../../core/battle/rules.mjs';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
const browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:1440,height:1080}}),errors=[];
page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));await mkdir('test-output',{recursive:true});
await page.addInitScript(()=>{
 const s=sessionStorage.getItem('audio-fixture');if(s){sessionStorage.removeItem('audio-fixture');localStorage.setItem('aegis-front:v1',s);}
 // Observe the real master output without changing the user's system volume.
 const connect=AudioNode.prototype.connect;
 AudioNode.prototype.connect=function(destination,...args){
  const result=connect.call(this,destination,...args);
  if(destination===this.context.destination){
   const analyser=this.context.createAnalyser(),capture=this.context.createMediaStreamDestination();analyser.fftSize=2048;connect.call(this,analyser);connect.call(analyser,capture);
   const probe={analyser,capture,max:0,energy:0,frames:0};window.audioProbe=probe;
   setInterval(()=>{const samples=new Float32Array(2048);analyser.getFloatTimeDomainData(samples);let energy=0;for(const x of samples){probe.max=Math.max(probe.max,Math.abs(x));energy+=x*x;}probe.energy+=energy/samples.length;probe.frames++;},10);
  }return result;
 };
});
const idle=()=>page.waitForFunction(()=>document.body.dataset.busy==='false');
const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1')));
const sound=()=>page.evaluate(async()=>{const {audio}=await import('/web/src/effects/audio.mjs');return audio.inspect();});
const fixtures=['shot','melee','bash','blocked','break','defeat','multi','multi-defeat','wreck'].map(kind=>{
 const s=initial();s.autoApproach=false;let id='a3',target='e3',type='attack';Object.assign(s.units.a3,{x:3,y:4});Object.assign(s.units.e3,{x:6,y:4});
 if(kind==='melee'){id='a2';Object.assign(s.units.a2,{x:5,y:4});}if(kind==='bash'){id='a1';Object.assign(s.units.a1,{x:5,y:4});}if(kind==='defeat')s.units.e3.hp=1;
 if(['blocked','break','multi','multi-defeat'].includes(kind)){
  id='a4';target='e2';type='beam';Object.assign(s.units.a4,{x:2,y:2});Object.assign(s.units.e2,{x:4,y:2});
  if(kind==='blocked'){s.units.a4.moved=true;s.units.a4.charged=false;s.units.e2.guarding=true;}
  if(kind.startsWith('multi')){Object.assign(s.units.e2,{hp:0,shieldHp:0});target='e3';Object.assign(s.units.e3,{x:4,y:2});Object.assign(s.units.e5,{x:6,y:2});if(kind==='multi-defeat'){s.units.e3.hp=2;s.units.e5.hp=2;}}
 }if(kind==='wreck'){id='a4';type='beam';Object.assign(s.units.a4,{x:2,y:3});Object.assign(s.units.e3,{x:6,y:3});}s.selected=id;const command={id,type,target,dir:'E'};return {kind,s,command,expected:apply(s,command).state};
});
async function startRecording(){await page.evaluate(()=>{const p=window.audioProbe;p.max=0;p.energy=0;p.frames=0;p.chunks=[];p.recorder=new MediaRecorder(p.capture.stream,{mimeType:'audio/webm;codecs=opus'});p.recorder.ondataavailable=e=>p.chunks.push(e.data);p.recorder.start();});}
async function finishRecording(name){
 const capture=await page.evaluate(async()=>{const p=window.audioProbe;await new Promise(resolve=>{p.recorder.onstop=resolve;p.recorder.stop();});return {data:Array.from(new Uint8Array(await new Blob(p.chunks).arrayBuffer())),peak:p.max,rms:Math.sqrt(p.energy/Math.max(1,p.frames))};});
 await writeFile(`test-output/audio-${name}.webm`,Buffer.from(capture.data));delete capture.data;return capture;
}
try{
 await page.goto('http://127.0.0.1:4179');await idle();assert.equal((await sound()).state,'locked');assert.equal((await sound()).history.length,0);
 const initialState=JSON.stringify(await state());await page.locator('.sound-volume').focus();await page.keyboard.press('End');await page.waitForFunction(()=>window.audioProbe);assert.equal(await page.locator('.sound-level').innerText(),'100%');assert.equal(JSON.stringify(await state()),initialState);
 const reports=[];
 for(const f of fixtures){
  await page.evaluate(s=>sessionStorage.setItem('audio-fixture',JSON.stringify(s)),f.s);await page.reload();await idle();
  const target=f.s.units[f.command.target];await page.locator(`.cell[data-x="${target.x}"][data-y="${target.y}"]`).click();await idle();
  await page.waitForFunction(async()=>{const {audio}=await import('/web/src/effects/audio.mjs');return audio.inspect().state==='running';});
  const weapon=page.locator(`[data-context-mode="${f.command.type==='beam'?'beam':'attack'}"]`);await weapon.hover();assert.equal((await sound()).history.length,0);
  const raw=JSON.stringify(await state());await page.locator('.sound-volume').focus();await page.keyboard.press('ArrowLeft');await page.keyboard.press('End');assert.equal(await page.locator('#context-menu').isVisible(),true);assert.equal(JSON.stringify(await state()),raw);
  await startRecording();await page.evaluate(()=>{window.audioBusyMs=0;let started=0,old=false;new MutationObserver(()=>{const busy=document.body.dataset.busy==='true';if(busy&&!old)started=performance.now();if(!busy&&old)window.audioBusyMs=performance.now()-started;old=busy;}).observe(document.body,{attributes:true,attributeFilter:['data-busy']});});
  await weapon.click();if(f.kind==='wreck')await page.locator('.cell[data-x="3"][data-y="3"]').click();await idle();await page.waitForTimeout(120);const stats=await sound(),capture=await finishRecording(f.kind),n=await state(),names=stats.history.map(h=>h.name);
  for(const [id,u] of Object.entries(f.expected.units)){assert.equal(n.units[id].hp,u.hp);assert.equal(n.units[id].shieldHp,u.shieldHp);}
  assert.ok(capture.peak>.0001&&capture.peak<.7,JSON.stringify(capture));assert.ok(stats.peakVoices<=6);assert.equal(stats.active,0);
  if(f.kind==='shot'){assert.equal(names.filter(x=>x==='shot').length,3);assert.equal(names.filter(x=>x==='hit').length,3);const shots=stats.history.filter(h=>h.name==='shot');assert.ok(shots[2].gain>shots[0].gain);}
  if(f.kind==='blocked')assert.ok(names.includes('block')&&!names.includes('break'));
  if(f.kind==='wreck')assert.ok(names.includes('block')&&!names.includes('hit'));
  if(f.kind==='break')assert.ok(names.includes('block')&&names.includes('break'));
  if(f.kind==='defeat')assert.equal(names.filter(x=>x==='defeat').length,1);
  if(f.kind==='multi')assert.equal(names.filter(x=>x==='hit').length,1);
  if(f.kind==='multi-defeat')assert.equal(names.filter(x=>x==='defeat').length,1);
  const busy=Math.round(await page.evaluate(()=>window.audioBusyMs));assert.ok(busy<1000);
  reports.push({kind:f.kind,names,peakVoices:stats.peakVoices,...capture,busy});console.log('PASS actual battle audio',JSON.stringify(reports.at(-1)));
 }
 await writeFile('test-output/audio-report.json',JSON.stringify(reports,null,2));
 // Mute/volume are independent of battle and stop ongoing and scheduled voices.
 await page.locator('.sound-mute').click();assert.equal((await sound()).active,0);await page.locator('.sound-volume').focus();await page.keyboard.press('Home');assert.equal(await page.locator('.sound-level').innerText(),'0%');
 await page.reload();await idle();assert.equal(await page.locator('.sound-mute').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('.sound-volume').inputValue(),'0');assert.equal((await sound()).state,'locked');
 await page.locator('.sound-mute').click();assert.equal(await page.locator('.sound-level').innerText(),'35%');
 await page.locator('.sound-volume').focus();await page.keyboard.press('End');
 await startRecording();await page.evaluate(async()=>{const {audio,SOUNDS}=await import('/web/src/effects/audio.mjs');for(let i=0;i<30;i++)for(const name of Object.keys(SOUNDS))audio.play(name);for(let i=0;i<100;i++)audio.impact('defeat');});await page.waitForTimeout(300);const stress=await sound(),stressCapture=await finishRecording('stress');assert.ok(stress.peakVoices<=6);assert.ok(stress.dropped>0);assert.ok(stressCapture.peak<.7);
 await page.evaluate(async()=>{const {audio}=await import('/web/src/effects/audio.mjs');audio.play('beam');audio.schedule(()=>audio.play('defeat'),80);});await page.locator('.sound-mute').click();const mutedHistory=(await sound()).history.length;await page.waitForTimeout(140);assert.equal((await sound()).history.length,mutedHistory);
 const silentPeak=await page.evaluate(()=>{const samples=new Float32Array(2048);window.audioProbe.analyser.getFloatTimeDomainData(samples);return Math.max(...samples.map(Math.abs));});assert.ok(silentPeak<.00001);
 await page.locator('.sound-mute').click();await page.evaluate(async()=>{const {audio}=await import('/web/src/effects/audio.mjs');audio.setVisible(false);audio.play('beam');audio.schedule(()=>audio.play('defeat'),30);});const hiddenHistory=(await sound()).history.length;await page.waitForTimeout(70);assert.equal((await sound()).history.length,hiddenHistory);await page.evaluate(async()=>{const {audio}=await import('/web/src/effects/audio.mjs');audio.setVisible(true);});
 console.log('PASS voice overload hard cap 6, priority/drop, no clipping, mute cancels pending sound, settings restore, background has no queued replay',stressCapture);
 const volumePeaks=[];for(const percent of [100,25]){
  await page.locator('.sound-volume').evaluate((e,value)=>{e.value=value;e.dispatchEvent(new Event('input',{bubbles:true}));},String(percent));await page.waitForTimeout(220);
  await page.evaluate(async()=>{window.audioProbe.max=0;const {audio}=await import('/web/src/effects/audio.mjs');audio.play('hit');});await page.waitForTimeout(140);volumePeaks.push(await page.evaluate(()=>window.audioProbe.max));
 }assert.ok(volumePeaks[1]/volumePeaks[0]>.17&&volumePeaks[1]/volumePeaks[0]<.35,JSON.stringify(volumePeaks));console.log('PASS actual output silence and volume attenuation',volumePeaks);
 for(const width of [546,390]){await page.setViewportSize({width,height:836});await page.screenshot({path:`test-output/audio-controls-${width}.png`,fullPage:true});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);const r=await page.locator('#audio-controls').boundingBox();assert.ok(r.x>=0&&r.x+r.width<=width);}
 await page.emulateMedia({reducedMotion:'reduce'});const f=fixtures[0];await page.evaluate(s=>sessionStorage.setItem('audio-fixture',JSON.stringify(s)),f.s);await page.reload();await idle();await page.locator('.cell[data-x="6"][data-y="4"]').click();await page.locator('[data-context-mode="attack"]').click();await idle();await page.waitForTimeout(160);assert.equal((await state()).units.e3.hp,4);assert.ok((await sound()).history.some(h=>h.name==='hit'));
 await page.locator('.sound-mute').click();await page.evaluate(s=>sessionStorage.setItem('audio-fixture',JSON.stringify(s)),f.s);await page.reload();await idle();await page.locator('.cell[data-x="6"][data-y="4"]').click();await page.locator('[data-context-mode="attack"]').click();await idle();await page.waitForTimeout(100);assert.equal((await state()).units.e3.hp,4);assert.equal((await sound()).history.length,0);
 const unsupported=await browser.newPage();unsupported.on('pageerror',e=>errors.push(e.message));await unsupported.addInitScript(s=>{localStorage.setItem('aegis-front:v1',JSON.stringify(s));Object.defineProperty(window,'AudioContext',{value:undefined});Object.defineProperty(window,'webkitAudioContext',{value:undefined});},f.s);await unsupported.goto('http://127.0.0.1:4179');assert.equal(await unsupported.locator('.sound-mute').isDisabled(),true);await unsupported.locator('.cell[data-x="6"][data-y="4"]').click();await unsupported.locator('[data-context-mode="attack"]').click();await unsupported.waitForFunction(()=>document.body.dataset.busy==='false');assert.equal(await unsupported.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1')).units.e3.hp),4);await unsupported.close();
 assert.deepEqual(errors,[]);console.log('PASS 390/546 visible controls, no horizontal overflow, reduced motion and no AudioContext preserve battle results without browser errors');
}catch(e){console.log('BROWSER ERRORS',errors);await page.screenshot({path:'test-output/audio-failure.png',fullPage:true});throw e;}finally{await browser.close();}
