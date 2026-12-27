import {pathToFileURL} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {initial} from '../../core/maps/stages.mjs';
import {apply} from '../../core/battle/rules.mjs';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
await mkdir('test-output',{recursive:true});
const old=spawnSync('git',['show','9fedb07:src/effects.mjs'],{encoding:'utf8'});assert.equal(old.status,0);
const baseline=old.stdout
 .replace("import {DIRS,mapOf} from './data.mjs';","import {DIRS} from '../core/battle/data.mjs';import {mapOf} from '../core/maps/stages.mjs';")
 .replace("from './sprites.mjs'","from '../web/src/mechs/sprites.mjs'")
 .replace("from './rules.mjs'","from '../core/battle/rules.mjs'")
 .replaceAll("from './","from '../web/src/effects/");
await writeFile('test-output/effects-before.mjs',baseline);
const browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:1440,height:1080}}),errors=[];
page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));
await page.addInitScript(()=>{const s=sessionStorage.getItem('hit-fixture');if(s){sessionStorage.removeItem('hit-fixture');localStorage.setItem('aegis-front:v1',s);}});
const idle=()=>page.waitForFunction(()=>document.body.dataset.busy==='false');
const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1')));
const fixtures=['shot','melee','bash','blocked','shield-break','defeat','beam-multi'].map(kind=>{
 const s=initial();s.autoApproach=false;let id='a3',target='e3',type='attack';
 Object.assign(s.units.a3,{x:3,y:4});Object.assign(s.units.e3,{x:6,y:4});
 if(kind==='melee'){id='a2';Object.assign(s.units.a2,{x:5,y:4});}
 if(kind==='bash'){id='a1';Object.assign(s.units.a1,{x:5,y:4});}
 if(kind==='defeat')s.units.e3.hp=1;
 if(['blocked','shield-break','beam-multi'].includes(kind)){
  id='a4';type='beam';Object.assign(s.units.a4,{x:2,y:2});target='e2';Object.assign(s.units.e2,{x:4,y:2});
  if(kind==='blocked'){s.units.a4.moved=true;s.units.a4.charged=false;s.units.e2.guarding=true;}
  if(kind==='beam-multi'){s.units.e2.hp=0;s.units.e2.shieldHp=0;target='e3';Object.assign(s.units.e3,{x:4,y:2});Object.assign(s.units.e5,{x:6,y:2});}
 }
 s.selected=id;const command={id,type,target,dir:'E'},result=apply(s,command);return {kind,s,command,event:result.events[0],expected:result.state};
});
try{
 await page.goto('http://127.0.0.1:4179');await idle();
 // Same machine, fixtures, assets and DOM. Baseline is the previously committed effect.
 const timings=await page.evaluate(async fixtures=>{
  const current=await import('/web/src/effects/effects.mjs'),baseline=await import('/test-output/effects-before.mjs'),{icon}=await import('/web/src/mechs/sprites.mjs');
  const box=document.createElement('div');box.style.cssText='position:fixed;left:0;top:0;width:960px;height:720px;background:#112433;z-index:100';
  box.innerHTML='<svg viewBox="0 0 960 720" width="960" height="720"><g class="actors"></g></svg><div class="effects" style="position:absolute;inset:0"></div>';document.body.append(box);
  const actors=box.querySelector('.actors'),host=box.querySelector('.effects'),results=[];
  for(const f of fixtures){const row={kind:f.kind};for(const [name,module] of [['before',baseline],['after',current]]){
   const samples=[];for(let run=0;run<3;run++){
    actors.innerHTML=Object.values(f.s.units).filter(u=>u.hp>0).map(u=>`<g data-unit="${u.id}" transform="translate(${u.x*80+40} ${u.y*80+37})">${icon(u,[],null,'E','boost')}</g>`).join('');
    const raw=JSON.stringify(f.s),start=performance.now();await module.playEffect(f.event,f.s,{actors,host,allowMotion:true});samples.push(performance.now()-start);if(JSON.stringify(f.s)!==raw)throw Error('Effect mutated battle');
   }row[name]=Math.round(samples.reduce((a,b)=>a+b)/samples.length);
  }results.push(row);}box.remove();return results;
 },fixtures);
 for(const row of timings)assert.ok(row.after<=row.before+100,JSON.stringify(row));console.log('MEASURED ms',JSON.stringify(timings));await writeFile('test-output/hit-feedback-timings.json',JSON.stringify(timings,null,2));

 for(const f of fixtures){
  await page.evaluate(s=>sessionStorage.setItem('hit-fixture',JSON.stringify(s)),f.s);await page.reload();await idle();
  const target=f.s.units[f.command.target];await page.locator(`.cell[data-x="${target.x}"][data-y="${target.y}"]`).click();await idle();
  await page.evaluate(()=>{
   window.hitEvents=[];window.hitSamples=[];window.busyStarted=0;window.busyMs=0;
   let wasBusy=false;new MutationObserver(()=>{const busy=document.body.dataset.busy==='true';if(busy&&!wasBusy)window.busyStarted=performance.now();else if(!busy&&wasBusy)window.busyMs=performance.now()-window.busyStarted;wasBusy=busy;}).observe(document.body,{attributes:true,attributeFilter:['data-busy']});
   window.hitWatch=new MutationObserver(records=>{
    for(const r of records){if(r.attributeName!=='data-hit-response'||r.oldValue!==null)continue;const e=r.target,type=e.dataset.hitResponse;if(!type)continue;
     const group=e.closest('[data-unit]'),id=group.dataset.unit,hold=Number(e.dataset.hitHold||0);
     window.hitEvents.push({id,type,hold,time:performance.now()});
     if(hold){const other=document.querySelector('[data-unit="a1"] .hover-air');const target=group.querySelector('.hover-air');window.hitSamples.push({targetPaused:target.getAnimations().some(a=>a.playState==='paused'),otherRunning:other===target||other.getAnimations().some(a=>a.playState==='running')});}
    }
   });window.hitWatch.observe(document.getElementById('board'),{attributes:true,attributeOldValue:true,subtree:true,attributeFilter:['data-hit-response']});
  });
  const start=performance.now();await page.locator(`[data-context-mode="${f.command.type==='beam'?'beam':'attack'}"]`).click();
  await page.waitForFunction(()=>window.hitEvents.some(e=>e.hold>0));
  if(f.kind==='shield-break')await page.screenshot({path:'test-output/hit-feedback-break.png',fullPage:true});
  await idle();const elapsed=Math.round(performance.now()-start),n=await state(),events=await page.evaluate(()=>window.hitEvents),samples=await page.evaluate(()=>window.hitSamples);
  for(const [id,u] of Object.entries(f.expected.units)){assert.equal(n.units[id].hp,u.hp);assert.equal(n.units[id].shieldHp,u.shieldHp);}
  assert.ok(samples.every(s=>s.targetPaused&&s.otherRunning),JSON.stringify(samples));
  if(f.kind==='shot'||f.kind==='defeat'){assert.deepEqual(events.map(e=>e.type),['tap','tap',f.kind==='defeat'?'defeat':'hit']);assert.equal(events.filter(e=>e.hold>0).length,1);}
  if(['blocked','shield-break'].includes(f.kind))assert.equal(events.at(-1).type,f.kind);
  if(f.kind==='beam-multi')assert.equal(events.filter(e=>e.hold>0).length,2);
  assert.equal(await page.locator('[data-hit-response],[data-hit-hold],[data-hit-accent]').count(),0);
  assert.ok(elapsed<1500,`${f.kind} blocked input for ${elapsed}ms`);console.log(`PASS ${f.kind}: busy ${Math.round(await page.evaluate(()=>window.busyMs))}ms, victim-only freeze, final damage matches rules, clean completion`,events.map(e=>`${e.type}:${e.hold}`).join(','));
 }
 // Real interaction during an ongoing attack: choose another ally and navigate the minimap.
 const f=fixtures[0];await page.evaluate(s=>sessionStorage.setItem('hit-fixture',JSON.stringify(s)),f.s);await page.reload();await idle();
 await page.locator('.cell[data-x="6"][data-y="4"]').click();await page.locator('[data-context-mode="attack"]').click();await page.waitForFunction(()=>document.body.dataset.busy==='true');
 const revision=(await state()).revision;await page.keyboard.press('Control+Enter');assert.equal((await state()).revision,revision);
 await page.locator('.cell[data-x="2"][data-y="6"]').click();assert.equal((await state()).selected,'a2');
 await page.locator('#minimap').click({position:{x:130,y:70}});const camera=(await state()).draft.camera;await idle();const n=await state();assert.equal(n.selected,'a2');assert.equal(n.units.e3.hp,4);assert.deepEqual(n.draft.camera,camera);
 console.log('PASS actual ally selection and minimap navigation during attack, manual selection/camera wins, no duplicate damage');
 await page.evaluate(s=>sessionStorage.setItem('hit-fixture',JSON.stringify(s)),f.s);await page.reload();await idle();await page.locator('.cell[data-x="6"][data-y="4"]').click();await page.locator('[data-context-mode="attack"]').click();await page.waitForFunction(()=>document.body.dataset.busy==='true');await page.reload();await idle();assert.equal((await state()).units.e3.hp,4);assert.equal((await state()).units.a3.acted,true);assert.equal(await page.locator('[data-hit-response]').count(),0);
 console.log('PASS reload during attack preserves exactly one committed damage result and restores responsive controls');
 await page.emulateMedia({reducedMotion:'reduce'});await page.evaluate(s=>sessionStorage.setItem('hit-fixture',JSON.stringify(s)),f.s);await page.reload();await idle();await page.locator('.cell[data-x="6"][data-y="4"]').click();await page.locator('[data-context-mode="attack"]').click();await idle();assert.equal((await state()).units.e3.hp,4);assert.equal(await page.locator('[data-hit-response]').count(),0);
 await page.goto('http://127.0.0.1:4179/walk-preview.html');await page.locator('#hit-feedback').click();assert.equal(await page.locator('#hit-feedback').getAttribute('aria-pressed'),'false');await page.locator('#hit-feedback').click();
 await page.setViewportSize({width:390,height:836});await page.screenshot({path:'test-output/hit-feedback-studio-mobile.png',fullPage:true});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.deepEqual(errors,[]);console.log('PASS reduced-motion same result, comparison switch and 390px studio without overflow or browser errors');
}catch(e){console.log('BROWSER ERRORS',errors);await page.screenshot({path:'test-output/hit-feedback-failure.png',fullPage:true});throw e;}finally{await browser.close();}
