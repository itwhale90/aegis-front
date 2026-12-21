import {pathToFileURL} from 'node:url';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
const browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||'msedge'});
const context=await browser.newContext({viewport:{width:457,height:836}});
const page=await context.newPage(),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(8000);
await mkdir('test-output',{recursive:true});
const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1')));
const cell=(x,y,options)=>page.locator(`[data-x="${x}"][data-y="${y}"]`).click(options);
const idle=()=>page.waitForFunction(()=>document.body.dataset.busy==='false');
const fresh=async()=>{await page.evaluate(()=>localStorage.removeItem('aegis-front:v1'));await page.reload();await idle();};
const menu=page.locator('#context-menu');
const close=async()=>{if(await menu.isVisible())await menu.locator('[data-context-close]').click();};
const select=async id=>{await close();const s=await state();if(s.selected!==id)await cell(s.units[id].x,s.units[id].y);assert.equal((await state()).selected,id,`dropped selection ${id}`);};
const self=async id=>{await select(id);const s=await state();await cell(s.units[id].x,s.units[id].y);await menu.waitFor({state:'visible'});};
const mode=async m=>{await menu.locator(`[data-context-mode="${m}"]`).click();};
const execute=async()=>{await menu.locator('[data-context-execute]').click();await idle();};
const move=async(x,y)=>{await close();await cell(x,y);await idle();};
const end=async()=>{await page.locator('#end-turn').click();if(await page.locator('#turn-dialog').isVisible())await page.locator('#confirm-turn').click();await idle();};
async function visibleMenu(){
 await menu.waitFor({state:'visible'});const r=await menu.boundingBox(),v=page.viewportSize();
 assert.ok(r.x>=0&&r.y>=0&&r.x+r.width<=v.width+1&&r.y+r.height<=v.height+1,`clipped menu ${JSON.stringify(r)}`);
 for(const b of await menu.locator('button:visible').all()){
  const q=await b.boundingBox();assert.ok(q.x>=0&&q.x+q.width<=v.width+1,'clipped action');
 }
}
try{
 await page.goto('http://127.0.0.1:4179');await idle();
 assert.equal(await page.locator('.full-command').isVisible(),false);
 await select('a2');await move(4,6);
 await page.locator('[data-x="6"][data-y="6"]').hover();await page.waitForSelector('.move-path',{state:'attached'});
 assert.match(await page.locator('.move-path').getAttribute('points'),/^360,517 /);
 await cell(6,6);await page.waitForSelector('[data-fx-actor="a2"]');
 assert.equal(await page.locator('[data-fx-actor="a2"]').getAttribute('data-from'),'4,6');
 const frame=await page.locator('[data-fx-actor="a2"]').evaluate(e=>e.getAnimations()[0].effect.getKeyframes()[0].transform);
 assert.match(frame,/360px, 517px/);
 await page.screenshot({path:'test-output/context-continuous-move.png',fullPage:true});await idle();
 assert.equal((await state()).units.a2.x,6);assert.equal((await state()).pendingMove.origin.x,2);
 const scrollBefore=await page.evaluate(()=>scrollY);await self('a2');await visibleMenu();
 assert.equal(await page.evaluate(()=>scrollY),scrollBefore);
 await page.screenshot({path:'test-output/context-self-457.png',fullPage:true});
 await menu.locator('[data-context-wait]').click();await idle();
 assert.equal((await state()).units.a2.acted,true);assert.equal((await state()).pendingMove,undefined);
 console.log('PASS current-position path and actor animation, self-click wait, no command-panel trip');

 await fresh();await select('a3');const before=await page.evaluate(()=>scrollY);
 await cell(8,2);await idle();await visibleMenu();
 assert.equal((await state()).selected,'a3');assert.equal((await state()).units.a3.x,4);assert.equal((await state()).units.e2.hp,34);
 assert.equal(await page.evaluate(()=>scrollY),before);
 assert.equal(await menu.locator('[data-context-mode="attack"]').count(),1);assert.equal(await menu.locator('[data-context-mode="suppress"]').count(),1);
 assert.equal(await menu.locator('[data-context-execute]').count(),0);
 await page.screenshot({path:'test-output/context-enemy-457.png',fullPage:true});
 await mode('attack');assert.match(await menu.innerText(),/피해 4/);
 await mode('suppress');assert.match(await menu.innerText(),/피해 3/);assert.equal((await state()).units.e2.hp,34);
 await menu.locator('[data-context-info]').click();await page.keyboard.press('Escape');assert.ok((await state()).draft.target);
 await page.screenshot({path:'test-output/context-forecast-457.png',fullPage:true});
 await menu.locator('[data-context-execute]').dblclick();await idle();
 assert.equal((await state()).units.e2.hp,31);assert.equal((await state()).units.e2.slow,2);assert.equal((await state()).units.a3.acted,true);
 console.log('PASS enemy-local action choice, preview, weapon comparison, explicit and duplicate-safe attack');

 await fresh();await self('a1');await mode('shield');await visibleMenu();
 await menu.locator('[data-context-dir="E"]').click();assert.match(await menu.innerText(),/1회 차단/);
 await page.screenshot({path:'test-output/context-shield-457.png',fullPage:true});await execute();await end();
 assert.equal((await state()).units.a4.hp,24);
 await fresh();await end();assert.equal((await state()).units.a4.hp,10);
 console.log('PASS local shield controls and forecast match actual protected/unprotected beam');

 await fresh();await select('a2');await move(4,6);await self('a2');await mode('jump');
 assert.equal(await menu.isVisible(),false);await cell(6,6);await visibleMenu();
 assert.equal(await menu.getAttribute('data-anchor'),'6,6');assert.match(await menu.innerText(),/행동 종료/);
 await page.screenshot({path:'test-output/context-jump-457.png',fullPage:true});await execute();assert.equal((await state()).units.a2.x,6);assert.equal((await state()).units.a2.acted,true);

 await fresh();await self('a4');await mode('beam');await menu.locator('[data-context-dir="E"]').click();
 assert.match(await menu.innerText(),/아군/);await visibleMenu();
 await page.screenshot({path:'test-output/context-beam-457.png',fullPage:true});
 await menu.locator('[data-context-execute]').click();await page.waitForSelector('#fx[data-kind="beam"][data-stage="charge"]');
 assert.equal((await state()).units.e1.hp,10);await page.reload();await idle();assert.equal((await state()).units.e1.hp,10);assert.equal((await state()).units.a4.acted,true);
 console.log('PASS landing-local jump confirm, local beam/friendly-fire warning, refresh mid-effect');

 await fresh();await select('a3');await cell(8,2);await idle();await mode('suppress');
 await page.reload();await idle();await visibleMenu();assert.equal((await state()).draft.menu.stage,'confirm');
 await page.keyboard.press('Escape');assert.equal((await state()).draft.menu.stage,'choices');
 await menu.locator('[data-context-move]').click();assert.equal(await menu.isVisible(),false);assert.equal((await state()).mode,'move');
 await page.keyboard.press('Escape');await idle();assert.equal((await state()).units.a3.x,1);
 await page.keyboard.press('Escape');assert.equal((await state()).selected,null);
 await cell(2,4);await cell(2,4);await cell(2,4,{button:'right'});assert.equal(await menu.isVisible(),false);assert.equal((await state()).selected,'a1');
 await page.locator('#help').click();await page.keyboard.press('Escape');assert.equal((await state()).selected,'a1');
 await page.keyboard.press('2');await visibleMenu();await menu.locator('[data-context-dir="E"]').click();
 await page.keyboard.press('Control+Enter');await idle();assert.equal((await state()).units.a1.shield.dir,'E');
 console.log('PASS menu/target restore, local back, quick return to movement, layered/right-click/dialog cancel');
 await fresh();for(const id of Array.from({length:20},(_,i)=>['a2','a3','a4','a1'][i%4]))await select(id);
 console.log('PASS 20 consecutive hover-and-click unit selections without dropped input');

 // Complete a battle using only map clicks and local menus for unit actions.
 await page.setViewportSize({width:1440,height:1080});await fresh();
 const skill=async(id,m,target,dir)=>{await self(id);await mode(m);if(target)await cell(...target);if(dir)await menu.locator(`[data-context-dir="${dir}"]`).click();await execute();};
 await skill('a4','beam',null,'E');await select('a1');await move(4,4);await skill('a1','shield',null,'E');
 await select('a2');await move(4,6);await skill('a2','jump',[6,6]);await select('a3');await cell(8,2);await idle();await mode('suppress');await execute();
 await end();await skill('a4','beam',null,'E');await select('a2');await move(9,6);await skill('a2','jump',[10,4]);
 assert.equal((await state()).outcome,'victory');assert.match(await page.locator('#result').innerText(),/MISSION CLEAR/);
 await page.reload();assert.match(await page.locator('#result').innerText(),/MISSION CLEAR/);
 console.log('PASS full battle to victory with battlefield/local-menu controls only');

 // All corners and both layouts, including the user's exact viewport.
 await fresh();await select('a3');await cell(8,2);await idle();
 for(const layout of ['dock','side']){
  if((await state()).layout!==layout)await page.locator('#layout').click();
  for(const [width,height] of [[390,844],[457,836],[768,900],[1280,720],[1366,768],[1440,1080]]){
   await page.setViewportSize({width,height});await page.waitForTimeout(70);await visibleMenu();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`horizontal overflow ${width}`);
   await page.screenshot({path:`test-output/context-${layout}-${width}.png`,fullPage:true});
  }
 }
 // Pure presentation positions at all map corners, without changing battle state.
 for(const pos of [[0,0],[11,0],[0,8],[11,8]]){
  await page.evaluate(([x,y])=>{const s=JSON.parse(localStorage.getItem('aegis-front:v1'));s.draft.menu.cell={x,y};localStorage.setItem('aegis-front:v1',JSON.stringify(s));},pos);
  await page.reload();await idle();await visibleMenu();
 }
 // Traditional expanded controls remain a keyboard/mouse fallback.
 await close();await page.locator('#toggle-controls').click();assert.equal(await page.locator('.full-command').isVisible(),true);
 await page.locator('#toggle-controls').click();assert.equal(await page.locator('.full-command').isVisible(),false);
 // Touch simulation with reduced motion exercises the same tap-only flow.
 const touch=await browser.newContext({viewport:{width:457,height:836},hasTouch:true,isMobile:true,reducedMotion:'reduce'}),tp=await touch.newPage();
 tp.on('pageerror',e=>errors.push(e.message));await tp.goto('http://127.0.0.1:4179');
 await tp.locator('[data-x="1"][data-y="3"]').tap();await tp.locator('[data-x="8"][data-y="2"]').tap();
 await tp.waitForFunction(()=>document.body.dataset.busy==='false');await tp.locator('[data-context-mode="suppress"]').tap();
 await tp.locator('[data-context-execute]').tap();
 const ts=await tp.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1')));assert.equal(ts.units.e2.hp,31);assert.equal(ts.units.a3.acted,true);await touch.close();
 assert.deepEqual(errors,[]);console.log('PASS 12 layout/viewport combinations, four edge anchors, expanded controls, no browser exceptions');
 console.log('PASS touch-only attack choice/confirmation and reduced-motion battle result');
}catch(e){await page.screenshot({path:'test-output/context-failure.png',fullPage:true});console.error('BROWSER ERRORS',errors);throw e;}
finally{await browser.close();}
