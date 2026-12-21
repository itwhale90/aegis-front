import {pathToFileURL} from 'node:url';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {initial} from '../src/data.mjs';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
const browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||'msedge'});
const context=await browser.newContext({viewport:{width:1440,height:1080}}),page=await context.newPage(),errors=[];
await context.addInitScript(()=>{window.testClicks=0;document.addEventListener('click',()=>window.testClicks++,true);});
await context.addInitScript(s=>{if(!localStorage.getItem('aegis-front:v1'))localStorage.setItem('aegis-front:v1',JSON.stringify(s));},initial());
page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(8000);
await mkdir('test-output',{recursive:true});
const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1')));
const cell=(x,y)=>page.locator(`[data-x="${x}"][data-y="${y}"]`).click();
const idle=()=>page.waitForFunction(()=>document.body.dataset.busy==='false');
const menu=page.locator('#context-menu');
const close=async()=>{if(await menu.isVisible())await page.locator('h1').click();};
const fresh=async()=>{await page.evaluate(()=>localStorage.removeItem('aegis-front:v1'));await page.reload();await idle();};
const select=async id=>{await close();const s=await state();if(s.selected!==id)await cell(s.units[id].x,s.units[id].y);assert.equal((await state()).selected,id);};
const self=async id=>{await select(id);const u=(await state()).units[id];await cell(u.x,u.y);await menu.waitFor({state:'visible'});};
const weapon=m=>menu.locator(`[data-context-mode="${m}"]`);
const move=async(x,y)=>{await close();await cell(x,y);await idle();};
const execute=async()=>{await menu.locator('[data-context-execute]').click();await idle();};
const wait=async id=>{await self(id);await menu.locator('[data-context-wait]').click();await idle();};
const end=async()=>{await close();await page.locator('#end-turn').click();if(await page.locator('#turn-dialog').isVisible())await page.locator('#confirm-turn').click();await idle();};
const infantryFixture=async()=>{await fresh();await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('aegis-front:v1'));s.selected='a3';localStorage.setItem('aegis-front:v1',JSON.stringify(s));});await page.reload();await idle();};
try{
 await page.goto('http://127.0.0.1:4179');await idle();assert.equal((await state()).selected,'a1');
 await wait('a1');assert.equal((await state()).selected,'a2');await wait('a2');assert.equal((await state()).selected,'a3');
 const initialScroll=await page.evaluate(()=>scrollY);await page.evaluate(()=>window.testClicks=0);
 await cell(8,2);await idle();assert.equal(await page.evaluate(()=>window.testClicks),1);
 assert.equal((await state()).units.a3.x,4);assert.equal((await state()).units.e2.hp,34);
 assert.equal(await menu.locator('[data-context-execute]').count(),0);
 const saved=JSON.stringify(await state()),position=await menu.boundingBox();
 const stableButton=await weapon('attack').elementHandle();
 await weapon('attack').hover();
 assert.equal(await page.locator('[data-unit="e2"] .predicted-damage').getAttribute('data-after'),'27');
 const basicWidth=Number(await page.locator('[data-unit="e2"] .predicted-damage').getAttribute('width'));
 await weapon('suppress').hover();
 assert.equal(await page.locator('[data-unit="e2"] .predicted-damage').getAttribute('data-after'),'29');
 assert.ok(Number(await page.locator('[data-unit="e2"] .predicted-damage').getAttribute('width'))<basicWidth);
 assert.equal(await page.locator('#board').getAttribute('data-range-weapon'),'suppress');
 assert.ok(await page.locator('.attack-range').count()>0);assert.equal(JSON.stringify(await state()),saved);
 assert.deepEqual(await menu.boundingBox(),position,'hover must not move the action menu');
 assert.equal(await stableButton.evaluate(e=>e.isConnected),true,'hover must keep the input node alive');
 await page.screenshot({path:'test-output/quick-hover-infantry.png',fullPage:true});
 await weapon('suppress').click();await idle();
 assert.equal(await page.evaluate(()=>window.testClicks),2);assert.equal((await state()).units.e2.hp,29);assert.equal((await state()).selected,'a4');
 assert.equal(await page.evaluate(()=>scrollY),initialScroll,'visible next unit should not recenter camera');
 console.log('PASS exact two-click attack after automatic selection, hover HP preview, red range, no state mutation, fixed menu, no visible-unit camera move');

 await infantryFixture();await cell(8,2);await idle();await weapon('attack').dblclick();await idle();
 assert.equal((await state()).units.e2.hp,27);assert.equal((await state()).selected,'a4');
 await infantryFixture();await cell(8,2);await idle();await weapon('attack').click();await page.waitForSelector('#fx[data-kind="shot"]');
 await cell(2,6);assert.equal((await state()).selected,'a2');await idle();assert.equal((await state()).selected,'a2');
 await page.reload();assert.equal((await state()).selected,'a2');assert.equal((await state()).units.e2.hp,27);
 console.log('PASS duplicate-safe instant attack and manual unit selection during animation overrides automatic choice and survives reload');
 await infantryFixture();await cell(8,2);await idle();await weapon('attack').focus();
 assert.equal(await page.locator('[data-unit="e2"] .predicted-damage').getAttribute('data-after'),'27');
 await weapon('suppress').focus();assert.equal(await page.locator('[data-unit="e2"] .predicted-damage').getAttribute('data-after'),'29');
 await page.keyboard.press('Enter');await idle();assert.equal((await state()).units.e2.hp,29);assert.equal((await state()).selected,'a4');
 console.log('PASS keyboard focus forecasts and Enter attacks without focus/render recursion');

 await fresh();await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('aegis-front:v1'));s.units.a1.y=5;localStorage.setItem('aegis-front:v1',JSON.stringify(s));});await page.reload();await idle();await self('a4');const beforeRange=JSON.stringify(await state());
 await weapon('attack').hover();assert.equal(await page.locator('[data-x="10"][data-y="4"] .attack-range').count(),0);
 assert.equal(await page.locator('[data-x="3"][data-y="3"] .attack-range').count(),1);
 await weapon('beam').hover();assert.equal(await page.locator('[data-x="10"][data-y="4"] .attack-range').count(),1);
 assert.equal(await page.locator('[data-x="3"][data-y="3"] .attack-range').count(),0);
 assert.equal(await page.locator('#board').getAttribute('data-range-weapon'),'beam');assert.equal(JSON.stringify(await state()),beforeRange);
 await page.screenshot({path:'test-output/quick-hover-beam.png',fullPage:true});
 await page.locator('h1').hover();assert.equal(await page.locator('#board').getAttribute('data-range-weapon'),'attack');
 await close();const original=(await state()).selected;await page.locator('[data-x="10"][data-y="2"]').hover();
 assert.equal(await page.locator('#board').getAttribute('data-range-owner'),'e5');assert.equal((await state()).selected,original);
 console.log('PASS weapon-specific basic vs beam floor range and passive unit inspection without selection changes');

 await fresh();await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('aegis-front:v1'));s.units.a1.type='line';s.units.a1.hp=28;localStorage.setItem('aegis-front:v1',JSON.stringify(s));});await page.reload();await idle();await select('a4');await cell(10,4);await idle();
 assert.equal((await state()).units.a4.x,1);assert.equal((await state()).units.a4.moved,false);
 await weapon('beam').dblclick();
 assert.equal((await state()).units.a4.acted,false);assert.equal((await state()).units.a1.hp,28);assert.equal((await state()).units.e1.hp,16);
 assert.equal((await state()).draft.menu.stage,'warning');assert.match(await menu.innerText(),/아군/);
 await page.screenshot({path:'test-output/quick-friendly-warning.png',fullPage:true});
 await page.reload();await idle();assert.match(await menu.innerText(),/아군/);await execute();
 assert.equal((await state()).units.a1.hp,14);assert.equal((await state()).units.e1.hp,2);assert.equal((await state()).selected,'a1');
 console.log('PASS friendly-fire beam requires extra confirmation, no cannon auto-move forfeits beam, warning restore and exact damage');

 await fresh();await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('aegis-front:v1'));s.selected='a4';s.units.a1.y=5;localStorage.setItem('aegis-front:v1',JSON.stringify(s));});await page.reload();await idle();
 await page.evaluate(()=>window.testClicks=0);await cell(10,4);await idle();await weapon('beam').click();await idle();
 assert.equal(await page.evaluate(()=>window.testClicks),2);assert.equal((await state()).units.e1.hp,2);assert.equal((await state()).units.a1.hp,34);assert.equal((await state()).units.a4.acted,true);
 console.log('PASS safe aligned beam also uses two clicks with no extra confirmation');

 await page.setViewportSize({width:1440,height:340});await fresh();await page.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('aegis-front:v1'));s.units.a1.y=0;s.units.a2.y=8;localStorage.setItem('aegis-front:v1',JSON.stringify(s));
 });await page.reload();await idle();await page.evaluate(()=>scrollTo(0,0));
 const off=await page.locator('[data-unit="a2"]').boundingBox();assert.ok(off.y+off.height>340);
 await wait('a1');await page.waitForTimeout(650);
 assert.equal((await state()).selected,'a2');const focused=await page.locator('[data-unit="a2"]').boundingBox();
 assert.ok(focused.y>=0&&focused.y+focused.height<=340,'offscreen automatic choice is brought into view');assert.ok(await page.evaluate(()=>scrollY)>0);
 await page.screenshot({path:'test-output/quick-camera-offscreen.png',fullPage:true});
 console.log('PASS automatic camera focus only when next unit is offscreen');

 await page.setViewportSize({width:1440,height:1080});await fresh();
 page.once('dialog',d=>d.accept());await page.locator('#flank-drill').click();await idle();
 await select('a3');await cell(10,4);await idle();await weapon('attack').click();await idle();
 await select('a2');await cell(10,4);await idle();await weapon('attack').click();await idle();
 await end();await select('a2');await move(10,4);await wait('a2');
 assert.equal((await state()).outcome,'victory');await page.reload();assert.match(await page.locator('#result').innerText(),/MISSION CLEAR/);
 console.log('PASS full battle victory and restore with auto-selection and instant weapon execution');
 await infantryFixture();await cell(8,2);await idle();
 for(const [width,height] of [[390,844],[457,836],[546,836],[768,900],[1280,720],[1440,1080]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(80);await weapon('suppress').hover();
  const box=await menu.boundingBox();assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=width+1&&box.y+box.height<=height+1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:`test-output/quick-${width}.png`,fullPage:true});
 }
 const touch=await browser.newContext({viewport:{width:546,height:836},hasTouch:true,isMobile:true,reducedMotion:'reduce'}),tp=await touch.newPage();
 await touch.addInitScript(s=>{if(!localStorage.getItem('aegis-front:v1'))localStorage.setItem('aegis-front:v1',JSON.stringify(s));},initial());
 tp.on('pageerror',e=>errors.push(e.message));await tp.goto('http://127.0.0.1:4179');
 await tp.evaluate(()=>{const s=JSON.parse(localStorage.getItem('aegis-front:v1'));s.selected='a3';localStorage.setItem('aegis-front:v1',JSON.stringify(s));});await tp.reload();
 await tp.locator('[data-x="8"][data-y="2"]').tap();await tp.waitForFunction(()=>document.body.dataset.busy==='false');
 assert.match(await tp.locator('[data-context-mode="suppress"]').innerText(),/34 → 29/);await tp.locator('[data-context-mode="suppress"]').tap();
 const ts=await tp.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1')));assert.equal(ts.units.e2.hp,29);assert.equal(ts.selected,'a4');await touch.close();
 assert.deepEqual(errors,[]);console.log('PASS six viewport layouts, touch two-tap attack with always-visible forecasts, reduced motion, no browser errors');
}catch(e){await page.screenshot({path:'test-output/quick-failure.png',fullPage:true});console.error('BROWSER ERRORS',errors);throw e;}
finally{await browser.close();}
