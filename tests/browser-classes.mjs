import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
const browser=await chromium.launch({headless:true,channel:'msedge'});
const page=await browser.newPage({viewport:{width:1440,height:1080}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());page.setDefaultTimeout(10000);
await mkdir('test-output',{recursive:true});
const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1')));
const idle=()=>page.waitForFunction(()=>document.body.dataset.busy==='false');
const cell=(x,y)=>page.locator(`.cell[data-x="${x}"][data-y="${y}"]`).click();
const menu=page.locator('#context-menu'),weapon=mode=>menu.locator(`[data-context-mode="${mode}"]`);
const close=async()=>{if(await menu.isVisible())await page.locator('h1').click();};
const select=async id=>{await close();const s=await state();if(s.selected!==id)await cell(s.units[id].x,s.units[id].y);};
const self=async id=>{await select(id);const u=(await state()).units[id];await cell(u.x,u.y);};
const execute=async()=>{await menu.locator('[data-context-execute]').click();await idle();};
const wait=async id=>{await self(id);await menu.locator('[data-context-wait]').click();await idle();};
const end=async()=>{await close();await page.locator('#end-turn').click();if(await page.locator('#turn-dialog').isVisible())await page.locator('#confirm-turn').click();await idle();};
const drill=async()=>{await close();await page.locator('#flank-drill').click();await idle();assert.equal((await state()).scenario,'flank');};
const fresh=async()=>{await page.evaluate(()=>localStorage.removeItem('aegis-front:v1'));await page.reload();await idle();};
try{
 await page.goto('http://127.0.0.1:4179');await idle();await drill();
 await self('a4');await weapon('beam').hover();assert.equal(await page.locator('[data-unit="e1"] .predicted-damage').count(),0);
 assert.match(await page.locator('[data-unit="e2"] .forecast-label').textContent(),/차단/);
 await page.screenshot({path:'test-output/classes-front-block.png',fullPage:true});
 await select('a3');await cell(10,4);await idle();await weapon('attack').click();await idle();assert.equal((await state()).units.e1.hp,9);
 await select('a2');const before=JSON.stringify(await state());await page.locator('.cell[data-x="10"][data-y="4"]').hover();
 await page.locator('.jump-path').waitFor();assert.equal(JSON.stringify(await state()),before);
 assert.equal(await page.locator('.risk-destination').getAttribute('data-risk-x'),'9');
 await page.screenshot({path:'test-output/classes-jump-preview.png',fullPage:true});
 await cell(10,4);await idle();let s=await state();assert.equal(s.selected,'a2');assert.equal(s.units.a2.travel,'jump');assert.equal(s.units.a2.acted,false);
 assert.deepEqual([s.units.a2.x,s.units.a2.y],[9,4]);assert.equal(s.units.e1.hp,9);
 await page.reload();await idle();assert.equal((await state()).units.a2.acted,false);
 assert.match(await weapon('attack').innerText(),/근접 베기/);await weapon('attack').hover();
 assert.equal(await page.locator('[data-unit="e1"] .predicted-damage').getAttribute('data-after'),'0');
 await weapon('attack').click();await page.waitForSelector('#fx[data-kind="melee"]');await idle();
 s=await state();assert.equal(s.units.e1.hp,0);assert.equal(s.units.e2.hp,34);assert.equal(s.units.a2.acted,true);
 await page.screenshot({path:'test-output/classes-flank-kill.png',fullPage:true});
 await end();assert.equal((await state()).units.a2.hp,1);await select('a2');await cell(10,4);await idle();await wait('a2');
 assert.equal((await state()).outcome,'victory');await page.reload();await idle();assert.match(await page.locator('#result').innerText(),/MISSION CLEAR/);
 console.log('PASS playable drill: front beam blocked, support shot, predicted auto-jump, reload keeps attack, melee kill, exposed scout survives at 1 HP, capture and victory restore');

 await drill();await cell(8,3);await idle();assert.equal((await state()).units.a2.acted,false);
 await cell(9,3);await idle();await weapon('attack').click();await idle();assert.equal((await state()).units.e4.hp,8);assert.equal((await state()).units.a2.acted,true);
 console.log('PASS ordinary movement followed by melee attacks once and consumes action');
 await drill();await self('a2');await weapon('jump').click();await cell(9,4);await execute();
 assert.equal((await state()).selected,'a2');assert.equal((await state()).units.a2.acted,false);await self('a2');assert.equal(await weapon('jump').isDisabled(),true);
 for(const width of [546,390]){
  await page.setViewportSize({width,height:836});await page.waitForTimeout(80);
  const box=await menu.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=width+1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.screenshot({path:`test-output/classes-${width}.png`,fullPage:true});
 }
 await page.setViewportSize({width:1440,height:1080});
 console.log('PASS manual jump confirmation retains attack, spent movement disables another jump, 390/546 viewport layouts');

 await fresh();await end();assert.equal((await state()).units.a4.hp,16);assert.equal((await state()).units.a1.shield.charge,1);
 await fresh();await cell(2,3);await idle();assert.equal((await state()).units.a1.facing,'N');await end();assert.equal((await state()).units.a4.hp,2);
 console.log('PASS passive shield protects without end-facing click; moving north changes facing and opens former beam lane');

 await fresh();await select('a4');await cell(0,4);await idle();await self('a4');assert.equal(await weapon('beam').isEnabled(),true);
 await weapon('beam').hover();assert.match(await weapon('beam').innerText(),/8/);
 await weapon('beam').click();await cell(10,4);assert.equal((await state()).units.e1.hp,16);assert.match(await menu.innerText(),/아군/);await execute();
 assert.equal((await state()).units.e1.hp,8);await end();assert.equal((await state()).units.a4.charged,false);
 await wait('a4');await end();assert.equal((await state()).units.a4.charged,true);await self('a4');assert.match(await weapon('beam').innerText(),/14/);
 await page.screenshot({path:'test-output/classes-ready-beam.png',fullPage:true});
 console.log('PASS moved cannon fires 8 with friendly warning; one stationary turn restores 14 beam');

 await page.evaluate(async()=>{const {initial}=await import('/src/data.mjs');const s=initial();s.version=1;s.units.a4.hp=12;s.units.e1.hp=24;s.units.a2.hp=22;for(const u of Object.values(s.units)){delete u.charged;delete u.facing;}localStorage.removeItem('aegis-front:backup:rules-v1');localStorage.setItem('legacy-test',JSON.stringify(s));localStorage.setItem('aegis-front:v1',JSON.stringify(s));});
 await page.reload();await idle();s=await state();assert.equal(s.version,2);assert.equal(s.units.a4.hp,8);assert.equal(s.units.e1.hp,16);
 assert.equal(await page.evaluate(()=>localStorage.getItem('aegis-front:backup:rules-v1')===localStorage.getItem('legacy-test')),true);
 await page.reload();await idle();assert.equal((await state()).units.a4.hp,8);assert.deepEqual(errors,[]);
 console.log('PASS actual legacy save backup, proportional HP migration, idempotent reload and no browser errors');
}catch(e){await page.screenshot({path:'test-output/classes-failure.png',fullPage:true});console.error(errors);throw e;}
finally{await browser.close();}
