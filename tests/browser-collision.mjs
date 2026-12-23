import {pathToFileURL} from 'node:url';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {initial} from '../src/stages.mjs';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
const browser=await chromium.launch({headless:true,channel:'msedge'}),page=await browser.newPage({viewport:{width:1440,height:1080}}),errors=[];
await page.addInitScript(()=>{const fixture=sessionStorage.getItem('collision-fixture');if(fixture){sessionStorage.removeItem('collision-fixture');localStorage.setItem('aegis-front:v1',fixture);}});
page.on('pageerror',e=>errors.push(e.message));await mkdir('test-output',{recursive:true});
const idle=()=>page.waitForFunction(()=>document.body.dataset.busy==='false');
const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1')));
try{
 await page.goto('http://127.0.0.1:4179');await idle();
 for(const kind of ['wreck','enemy','ally','shield','defeated','reduced']){
  await page.setViewportSize(kind==='ally'?{width:390,height:836}:{width:1440,height:1080});
  const s=initial();s.autoApproach=false;
  Object.assign(s.units.a1,{x:3,y:3});Object.assign(s.units.e3,{x:4,y:3});
  let blocker=null;
  if(kind!=='wreck'){
   Object.assign(s.units.a1,{x:5,y:2});Object.assign(s.units.e3,{x:6,y:2});
   blocker=kind==='ally'?'a3':kind==='shield'?'e2':'e5';Object.assign(s.units[blocker],{x:7,y:2});
  }
  if(kind==='defeated'){s.units.e3.hp=3;s.units[blocker].hp=1;}
  await page.evaluate(s=>sessionStorage.setItem('collision-fixture',JSON.stringify(s)),s);
  await page.emulateMedia({reducedMotion:kind==='reduced'?'reduce':'no-preference'});await page.reload();await idle();
  await page.locator(`.cell[data-x="${s.units.e3.x}"][data-y="${s.units.e3.y}"]`).click();await idle();
  const button=page.locator('[data-context-mode="attack"]');assert.match(await button.innerText(),/피해 3 \(기본 2 \+ 충돌 1\)/);
  if(kind==='ally')assert.match(await page.locator('#context-menu').innerText(),/⚠ 아군.*충돌 피해 1/);
  if(kind==='wreck')assert.match(await page.locator('#context-menu').innerText(),/잔해 충돌/);
  const raw=JSON.stringify(await state());await button.hover();assert.equal(JSON.stringify(await state()),raw);
  assert.equal(await page.locator('[data-unit="e3"] .predicted-damage').getAttribute('data-after'),String(Math.max(0,s.units.e3.hp-3)));
  if(blocker)assert.equal(await page.locator(`[data-unit="${blocker}"] .predicted-damage`).getAttribute('data-after'),String(s.units[blocker].hp+s.units[blocker].shieldHp-1));
  await page.screenshot({path:`test-output/collision-${kind}-preview.png`,fullPage:true});
  await page.evaluate(()=>{window.collisionSeen=[];window.collisionWatch?.disconnect();window.collisionWatch=new MutationObserver(()=>{for(const e of document.querySelectorAll('#fx [data-impact="collision"]'))if(!window.collisionSeen.some(x=>x.x===e.getAttribute('x')))window.collisionSeen.push({text:e.textContent,x:e.getAttribute('x')});});window.collisionWatch.observe(document.getElementById('fx'),{childList:true,subtree:true});});
  await button.click();
  if(kind!=='reduced'){
   await page.waitForFunction(count=>window.collisionSeen.length===count,blocker?2:1,{timeout:3000});
   await page.screenshot({path:`test-output/collision-${kind}-impact.png`,fullPage:true});
  }
  await idle();const n=await state();assert.equal(n.units.e3.hp,Math.max(0,s.units.e3.hp-3));assert.equal(n.units.e3.x,s.units.e3.x);assert.equal(n.units.a1.acted,true);
  if(blocker){assert.equal(n.units[blocker].shieldHp,Math.max(0,s.units[blocker].shieldHp-1));assert.equal(n.units[blocker].hp,s.units[blocker].hp-(s.units[blocker].shieldHp?0:1));}
  const stable=JSON.stringify(n);await page.reload();await idle();assert.equal(JSON.stringify(await state()),stable);
  console.log(`PASS ${kind}: total and secondary preview, pure hover, collision labels, actual damage/position, reload, reduced-motion parity`);
 }
 assert.deepEqual(errors,[]);
}catch(e){console.log('BROWSER ERRORS',errors);await page.screenshot({path:'test-output/collision-failure.png',fullPage:true});throw e;}finally{await browser.close();}
