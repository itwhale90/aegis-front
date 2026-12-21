import {pathToFileURL} from 'node:url';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
const browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||'msedge'});
const context=await browser.newContext({viewport:{width:546,height:836}}),page=await context.newPage(),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(8000);
await mkdir('test-output',{recursive:true});
const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1')));
const cell=(x,y,options)=>page.locator(`[data-x="${x}"][data-y="${y}"]`).click(options);
const menu=page.locator('#context-menu');
const idle=()=>page.waitForFunction(()=>document.body.dataset.busy==='false');
const close=async()=>{if(await menu.isVisible())await page.locator('h1').click();};
const fresh=async()=>{await page.evaluate(()=>localStorage.removeItem('aegis-front:v1'));await page.reload();await idle();};
const select=async id=>{await close();const s=await state();if(s.selected!==id)await cell(s.units[id].x,s.units[id].y);assert.equal((await state()).selected,id);};
const self=async id=>{await select(id);const u=(await state()).units[id];await cell(u.x,u.y);await menu.waitFor({state:'visible'});};
const mode=m=>menu.locator(`[data-context-mode="${m}"]`).click();
const execute=async()=>{await menu.locator('[data-context-execute]').click();await idle();};
const move=async(x,y)=>{await close();await cell(x,y);await idle();};
const end=async()=>{await close();await page.locator('#end-turn').click();if(await page.locator('#turn-dialog').isVisible())await page.locator('#confirm-turn').click();await idle();};
const area=(a,b)=>Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));
async function unobscured(ids,beam=false){
 const box=await menu.boundingBox(),v=page.viewportSize(),r=await page.locator('#board').boundingBox(),s=await state();
 assert.ok(box&&box.x>=0&&box.y>=0&&box.x+box.width<=v.width+1&&box.y+box.height<=v.height+1,'clipped menu');
 for(const id of ids){const u=s.units[id],tile={x:r.x+u.x/12*r.width-5,y:r.y+u.y/9*r.height-9,width:r.width/12+10,height:r.height/9+16};assert.equal(area(box,tile),0,`menu covers ${id}`);}
 if(beam){const u=s.units[s.selected],line={x:r.x,y:r.y+(u.y+.5)/9*r.height-7,width:r.width,height:14};assert.equal(area(box,line),0,'menu covers beam');}
}
try{
 await page.goto('http://127.0.0.1:4179');await idle();
 assert.equal(await page.locator('#layout,.footnote,.full-command').count(),0);
 await self('a1');await mode('shield');assert.equal(await menu.isVisible(),false);assert.equal(await page.locator('.map-aim').count(),1);
 assert.equal(await page.locator('[data-context-dir],[data-dir]').count(),0);
 await cell(3,4);assert.equal((await state()).draft.dir,'E');assert.equal((await state()).draft.aimLocked,true);await unobscured(['a1','a4']);
 assert.match(await menu.innerText(),/1회 차단/);assert.doesNotMatch(await menu.innerText(),/닫기|Esc|우클릭|방향 선택/);
 await page.screenshot({path:'test-output/minimal-shield-546.png',fullPage:true});
 // A blank map click dismisses without moving or committing an action.
 const before=await state();await cell(0,0);assert.equal(await menu.isVisible(),false);assert.equal((await state()).units.a1.acted,false);assert.equal((await state()).units.a1.x,before.units.a1.x);
 await cell(2,0);assert.equal((await state()).draft.dir,'N');await close();await cell(3,4);await execute();
 const spent=page.locator('[data-unit="a1"]');assert.equal(await spent.locator('.unit-spent').count(),1);assert.equal(await spent.locator('.spent-mark').count(),1);
 assert.equal(await spent.getAttribute('opacity'),null);assert.equal(await spent.locator('.hp-fill').getAttribute('fill'),'#76dfba');
 await page.screenshot({path:'test-output/spent-shield-546.png',fullPage:true});await end();assert.equal((await state()).units.a4.hp,24);
 assert.equal(await page.locator('[data-unit="a1"] .unit-spent').count(),0);assert.equal(await page.locator('[data-unit="a1"] .spent-mark').count(),0);
 console.log('PASS map-only shield aiming, outside-click cancel, no accidental action, gray+check after action, HP retained, reset next turn');

 await fresh();await select('a3');await cell(8,2);await idle();await unobscured(['a3','e2']);
 assert.equal((await state()).units.e2.hp,34);assert.doesNotMatch(await menu.innerText(),/닫기|Esc|우클릭|대상 정보|다시 선택|무장 선택/);
 assert.ok((await menu.boundingBox()).height<180);await mode('attack');await unobscured(['a3','e2']);
 await mode('suppress');assert.match(await menu.innerText(),/피해 3/);await unobscured(['a3','e2']);
 await page.screenshot({path:'test-output/minimal-attack-546.png',fullPage:true});
 await menu.locator('[data-context-execute]').dblclick();await idle();assert.equal((await state()).units.e2.hp,31);assert.equal((await state()).units.e2.slow,2);
 console.log('PASS compact attack choices/adjacent confirmation, actor and target not occluded, duplicate attack prevention');

 await fresh();await select('a2');await move(4,6);
 assert.equal(await page.locator('[data-unit="a2"] .unit-spent').count(),0);
 await page.locator('[data-x="6"][data-y="6"]').hover();assert.match(await page.locator('.move-path').getAttribute('points'),/^360,517 /);
 await cell(6,6);await page.waitForSelector('[data-fx-actor="a2"]');assert.equal(await page.locator('[data-fx-actor="a2"]').getAttribute('data-from'),'4,6');await idle();
 await self('a2');await mode('jump');assert.equal(await menu.isVisible(),false);await cell(7,5);await unobscured(['a2']);await execute();
 assert.equal((await state()).units.a2.acted,true);assert.equal(await page.locator('[data-unit="a2"] .unit-spent').count(),1);
 await page.reload();assert.equal(await page.locator('[data-unit="a2"] .spent-mark').count(),1);
 console.log('PASS continuous movement, move-only remains colored, jump then gray+check, saved action-state restore');

 // Reproduce the user's low-HP cannon and horizontal shot on an isolated save.
 await fresh();await page.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('aegis-front:v1'));s.turn=7;s.selected='a4';s.mode='beam';
  Object.assign(s.units.a4,{x:0,y:4,hp:2});Object.assign(s.units.a1,{x:2,y:5});s.units.e1.hp=0;
  Object.assign(s.units.e3,{x:7,y:4});Object.assign(s.units.e5,{x:9,y:4});s.draft={dir:'E',aimLocked:false,menu:null};
  localStorage.setItem('aegis-front:v1',JSON.stringify(s));
 });await page.reload();await idle();assert.equal(await menu.isVisible(),false);
 await page.locator('[data-x="11"][data-y="4"]').hover();assert.equal(await page.locator('.beam-preview').count(),1);
 await cell(11,4);await unobscured(['a4','e3','e5'],true);assert.ok((await menu.boundingBox()).height<140);
 await page.screenshot({path:'test-output/minimal-beam-546.png',fullPage:true});
 await menu.locator('[data-context-execute]').click();await page.waitForSelector('#fx[data-kind="beam"][data-stage="charge"]');await page.reload();await idle();
 assert.equal((await state()).units.e3.hp,14);assert.equal((await state()).units.e5.hp,14);assert.equal((await state()).units.a4.hp,2);
 assert.equal(await page.locator('[data-unit="a4"] .unit-spent').count(),1);
 console.log('PASS map-only beam aiming, cannon/targets/beam line unobscured, refresh mid-effect preserves exact result');

 await fresh();for(const id of Array.from({length:20},(_,i)=>['a2','a3','a4','a1'][i%4]))await select(id);
 await page.keyboard.press('2');assert.equal(await menu.isVisible(),false);await cell(3,4);await page.keyboard.press('Control+Enter');await idle();assert.equal((await state()).units.a1.shield.dir,'E');
 await page.locator('#help').click();await page.keyboard.press('Escape');assert.equal((await state()).selected,'a1');
 console.log('PASS 20 fast selections, keyboard skill + map direction + confirm, help preserves selection');

 await page.setViewportSize({width:1440,height:1080});await fresh();
 const skill=async(id,m,target,dir)=>{await self(id);await mode(m);if(target)await cell(...target);if(dir){const u=(await state()).units[id];await cell(Math.min(11,u.x+2),u.y);}await execute();};
 await skill('a4','beam',null,'E');await select('a1');await move(4,4);await skill('a1','shield',null,'E');
 await select('a2');await move(4,6);await skill('a2','jump',[6,6]);await select('a3');await cell(8,2);await idle();await mode('suppress');await execute();
 await end();await skill('a4','beam',null,'E');await select('a2');await move(9,6);await skill('a2','jump',[10,4]);
 assert.equal((await state()).outcome,'victory');await page.reload();assert.match(await page.locator('#result').innerText(),/MISSION CLEAR/);
 console.log('PASS full battle victory and restore using battlefield actions only');

 await fresh();await select('a3');await cell(8,2);await idle();
 for(const [width,height] of [[390,844],[457,836],[546,836],[768,900],[1280,720],[1366,768],[1440,1080]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(80);await unobscured(['a3','e2']);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:`test-output/minimal-${width}.png`,fullPage:true});
 }
 const touch=await browser.newContext({viewport:{width:546,height:836},hasTouch:true,isMobile:true,reducedMotion:'reduce'}),tp=await touch.newPage();
 tp.on('pageerror',e=>errors.push(e.message));await tp.goto('http://127.0.0.1:4179');await tp.locator('[data-x="2"][data-y="4"]').tap();await tp.locator('[data-context-mode="shield"]').tap();
 assert.equal(await tp.locator('#context-menu').isVisible(),false);await tp.locator('[data-x="3"][data-y="4"]').tap();await tp.locator('[data-context-execute]').tap();
 const ts=await tp.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1')));assert.equal(ts.units.a1.shield.dir,'E');assert.equal(await tp.locator('[data-unit="a1"] .unit-spent').count(),1);await touch.close();
 assert.deepEqual(errors,[]);console.log('PASS seven viewport sizes, no actor/target occlusion, touch-only map aiming, reduced-motion parity, no browser exceptions');
}catch(e){await page.screenshot({path:'test-output/minimal-failure.png',fullPage:true});console.error('BROWSER ERRORS',errors);throw e;}
finally{await browser.close();}
