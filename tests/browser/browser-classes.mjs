import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {initial} from '../../core/maps/stages.mjs';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1080}}),errors=[];
await page.context().addInitScript(s=>{const reset=sessionStorage.getItem('fresh-class-fixture');sessionStorage.removeItem('fresh-class-fixture');if(reset||!localStorage.getItem('aegis-front:v1'))localStorage.setItem('aegis-front:v1',JSON.stringify(s));},initial());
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
const end=async()=>{const turn=(await state()).turn;await close();await page.locator('#end-turn').click();if(await page.locator('#turn-dialog').isVisible())await page.locator('#confirm-turn').click();await page.waitForFunction(turn=>{const s=JSON.parse(localStorage.getItem('aegis-front:v1'));return s.turn>turn||s.outcome;},turn);await idle();};
const drill=async()=>{await close();await page.locator('#flank-drill').click();await idle();};
const fresh=async()=>{await page.evaluate(()=>sessionStorage.setItem('fresh-class-fixture','1'));await page.reload();await idle();};
try{
 await page.goto('http://127.0.0.1:4179');await idle();await drill();
 await self('a4');await weapon('beam').hover();assert.equal(await page.locator('[data-unit="e1"] .predicted-damage').count(),0);
 assert.equal(await page.locator('[data-unit="a1"] .predicted-damage').getAttribute('data-after'),'5');
 await select('a3');await cell(10,4);await idle();await weapon('attack').click();await idle();assert.equal((await state()).units.e1.hp,2);
 await select('a2');await cell(7,3);await idle();assert.equal((await state()).mode,'jump');
 assert.ok(await page.locator('.cell rect[fill="#ffd27a"]').count()>0);assert.equal(await menu.isHidden(),true);
 const raw=JSON.stringify(await state());await page.locator('.cell[data-x="10"][data-y="3"]').hover();await page.locator('.jump-path').waitFor();assert.equal(JSON.stringify(await state()),raw);
 await page.screenshot({path:'test-output/chain-jump-desktop.png',fullPage:true});
 await page.reload();await idle();assert.equal((await state()).mode,'jump');
 await cell(10,3);await idle();let s=await state();assert.equal(s.selected,'a2');assert.equal(s.units.a2.travel,'jump');assert.equal(s.units.a2.acted,false);assert.equal(await menu.isHidden(),true);
 await page.reload();await idle();await cell(10,4);await idle();await weapon('attack').hover();assert.equal(await page.locator('[data-unit="e1"] .predicted-damage').getAttribute('data-after'),'0');
 await weapon('attack').click();await idle();s=await state();assert.equal(s.units.e1.hp,0);assert.equal(s.units.e2.hp,6);
 await end();assert.ok((await state()).units.a2.hp>0);await select('a2');await cell(10,4);await idle();await wait('a2');assert.equal((await state()).outcome,'victory');
 await page.reload();assert.match(await page.locator('#result').innerText(),/MISSION CLEAR/);
 console.log('PASS click move -> automatic jump range -> one-click jump without popup -> melee, reload before/after jump, flank kill and victory restore');

 await drill();await cell(7,3);await idle();await page.keyboard.press('Escape');assert.equal((await state()).mode,'move');await page.locator('#undo-move').click();await idle();assert.equal((await state()).units.a2.y,4);
 await cell(7,3);await idle();await cell(10,3);await idle();await self('a2');assert.equal(await weapon('jump').isDisabled(),true);
 for(const width of [546,390]){await page.setViewportSize({width,height:836});await page.waitForTimeout(80);const box=await menu.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=width+1);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.screenshot({path:`test-output/chain-${width}.png`,fullPage:true});}
 await page.setViewportSize({width:1440,height:1080});console.log('PASS Escape repositions, undo normal move, no second jump, 390/546 layouts');

 await fresh();await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('aegis-front:v1'));s.units.a1.facing='N';localStorage.setItem('aegis-front:v1',JSON.stringify(s));});await page.reload();await idle();await end();assert.equal((await state()).units.a1.hp,5);assert.equal((await state()).units.a4.hp,4);
 await fresh();await self('a1');await weapon('shield').click();await idle();assert.equal((await state()).units.a1.guarding,true);assert.equal(await menu.isHidden(),true);await end();assert.equal((await state()).units.a1.hp,6);assert.equal((await state()).units.a4.hp,4);
 await page.screenshot({path:'test-output/body-shield.png',fullPage:true});await fresh();await page.keyboard.press('2');await idle();assert.equal((await state()).units.a1.guarding,true);assert.equal(await menu.isHidden(),true);
 console.log('PASS facing-independent body shield absorbs 3 and protects rear, button and keyboard guard reduce damage without direction popup');

 await fresh();await select('a4');await cell(0,4);await idle();await self('a4');await weapon('beam').click();await cell(10,4);assert.match(await menu.innerText(),/아군/);await execute();assert.equal((await state()).units.a1.hp,6);assert.equal((await state()).units.e1.hp,4);
 await end();assert.equal((await state()).units.a4.charged,false);await wait('a4');await end();assert.equal((await state()).units.a4.charged,true);console.log('PASS friendly shield also intercepts weak beam with damage confirmation, stationary cannon prepares 3');

 await page.evaluate(async()=>{const {initial}=await import('/core/maps/stages.mjs'),{apply}=await import('/core/battle/rules.mjs');let s=apply(initial(),{id:'a2',type:'move',x:4,y:6}).state;s.selected='a2';s.version=2;s.units.a2.hp=20;for(const u of Object.values(s.units))delete u.guarding;delete s.pendingMove.origin.guarding;s.units.a1.shield={dir:'N',charge:1};localStorage.removeItem('aegis-front:backup:rules-v2');localStorage.setItem('legacy-test',JSON.stringify(s));localStorage.setItem('aegis-front:v1',JSON.stringify(s));});
 await page.reload();await idle();s=await state();assert.equal(s.version,7);assert.equal(s.mode,'jump');assert.equal(s.units.a2.x,4);assert.equal(s.units.a2.hp,5);assert.equal(await page.evaluate(()=>localStorage.getItem('aegis-front:backup:rules-v2')===localStorage.getItem('legacy-test')),true);await page.reload();assert.equal((await state()).units.a2.x,4);
 assert.deepEqual(errors,[]);console.log('PASS version 2 original backup, HP rescaling and position preservation, automatic jump continuation and idempotent restore');
 const touch=await browser.newContext({viewport:{width:390,height:836},hasTouch:true,isMobile:true,reducedMotion:'reduce'}),tp=await touch.newPage();tp.on('dialog',d=>d.accept());tp.on('pageerror',e=>errors.push(e.message));
 await tp.goto('http://127.0.0.1:4179');await tp.locator('#flank-drill').tap();
 const tap=(x,y)=>tp.locator(`.cell[data-x="${x}"][data-y="${y}"]`).tap(),touchIdle=()=>tp.waitForFunction(()=>document.body.dataset.busy==='false');
 await tap(7,3);await touchIdle();assert.ok(await tp.locator('.cell rect[fill="#ffd27a"]').count()>0);
 await tap(10,3);await touchIdle();assert.equal(await tp.locator('#context-menu').isHidden(),true);
 await tap(10,4);await tp.locator('[data-context-mode="attack"]').tap();await touchIdle();
 assert.equal(await tp.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1')).units.e1.hp),1);
 await tp.screenshot({path:'test-output/chain-touch-390.png',fullPage:true});assert.deepEqual(errors,[]);await touch.close();console.log('PASS touch move -> jump -> melee without hover or extra confirmation');
}finally{await browser.close();}
