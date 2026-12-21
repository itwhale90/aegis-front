import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
const browser=await chromium.launch({headless:true,channel:'msedge'}),page=await browser.newPage({viewport:{width:1440,height:1080}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());page.setDefaultTimeout(12000);await mkdir('test-output',{recursive:true});
const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1'))),idle=()=>page.waitForFunction(()=>document.body.dataset.busy==='false');
const cell=(x,y)=>page.locator(`.cell[data-x="${x}"][data-y="${y}"]`),menu=page.locator('#context-menu');
const battle=s=>{const copy=structuredClone(s);delete copy.draft;return copy;};
const reveal=async locator=>{await locator.evaluate(e=>e.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'}));await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));};
const fixture=async()=>{await page.evaluate(async()=>{const {wideInitial}=await import('/src/data.mjs');const s=wideInitial();s.selected='a3';Object.assign(s.units.a3,{x:14,y:4});localStorage.setItem('aegis-front:v1',JSON.stringify(s));});await page.reload();await idle();};
try{
 await page.goto('http://127.0.0.1:4179');await idle();assert.equal((await state()).mapId,'wide');assert.equal(await page.locator('.cell').count(),300);assert.equal(await page.locator('#board').getAttribute('viewBox'),'0 0 1600 1200');
 const box=await page.locator('#board').boundingBox();assert.ok(box.width>=1100);assert.ok(box.height>=830);await page.screenshot({path:'test-output/wide-default.png',fullPage:true});
 const before=battle(await state());await page.locator('#zoom-fit').click();assert.deepEqual(battle(await state()),before);
 const v=await page.locator('#map-viewport').boundingBox(),fit=await page.locator('#board').boundingBox();assert.ok(fit.width<=v.width+1&&fit.height<=v.height+1);
 await page.screenshot({path:'test-output/wide-overview.png',fullPage:true});
 await cell(6,7).click();await idle();assert.equal((await state()).units.a1.x,6);assert.equal((await state()).units.a1.acted,false);
 await page.setViewportSize({width:900,height:800});for(let i=0;i<3;i++)await page.locator('#zoom-in').click();
 await page.evaluate(()=>document.getElementById('map-viewport').scrollTo(400,180));await page.waitForTimeout(100);
 const camera=(await state()).draft.camera;assert.ok(camera.left>100);await page.reload();await idle();assert.deepEqual((await state()).draft.camera,camera);
 console.log('PASS 300-cell new battle, usable default cell size, overview, actual movement and zoom/pan restore without combat mutation');

 await page.setViewportSize({width:1440,height:1080});await fixture();const target=cell(17,4);await reveal(target);const t=await target.boundingBox(),pointer={x:t.x+t.width*.7,y:t.y+t.height*.4};
 const saved=JSON.stringify(await state());await page.mouse.click(pointer.x,pointer.y);await idle();let m=await menu.boundingBox();assert.ok(Math.abs(m.x-pointer.x-12)<2);assert.ok(Math.abs(m.y-pointer.y)<2);
 assert.equal(await menu.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(19, 35, 48)');assert.equal(await menu.evaluate(e=>getComputedStyle(e).opacity),'1');
 const stable=await menu.locator('[data-context-mode="attack"]').elementHandle();await menu.locator('[data-context-mode="attack"]').hover();await menu.locator('[data-context-mode="suppress"]').hover();assert.deepEqual(await menu.boundingBox(),m);assert.equal(await stable.evaluate(e=>e.isConnected),true);
 assert.equal((await state()).units.e5.hp,28);await page.screenshot({path:'test-output/wide-cursor-right.png',fullPage:true});
 await menu.locator('[data-context-mode="attack"]').click();await page.waitForSelector('#fx[data-kind="shot"]');assert.equal(await page.locator('#fx svg').getAttribute('viewBox'),'0 0 1600 1200');await idle();assert.equal((await state()).units.e5.hp,21);
 await fixture();await page.setViewportSize({width:740,height:768});await reveal(target);await target.evaluate(e=>e.scrollIntoView({block:'nearest',inline:'end',behavior:'instant'}));await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));const edge=await target.boundingBox(),p={x:edge.x+edge.width*.7,y:edge.y+edge.height*.4};await page.mouse.click(p.x,p.y);await idle();m=await menu.boundingBox();assert.ok(m.x+m.width<=p.x-10);assert.ok(m.x>=8&&m.y>=8&&m.x+m.width<=732&&m.y+m.height<=760);await page.screenshot({path:'test-output/wide-cursor-left.png',fullPage:true});
 await page.locator('h1').click();assert.equal((await state()).units.e5.hp,28);
 console.log('PASS exact click-point right anchor, opaque menu, stable weapon hover and instant shot; right edge flips left, outside click only closes');

 await page.evaluate(async()=>{const {initial}=await import('/src/data.mjs');const s=initial();s.version=3;delete s.mapId;s.units.a2.hp=7;localStorage.setItem('map-legacy-original',JSON.stringify(s));localStorage.removeItem('aegis-front:backup:rules-v3');localStorage.setItem('aegis-front:v1',JSON.stringify(s));});await page.reload();await idle();assert.equal((await state()).mapId,'legacy');assert.equal(await page.locator('.cell').count(),108);assert.equal((await state()).units.a2.hp,7);assert.equal(await page.evaluate(()=>localStorage.getItem('aegis-front:backup:rules-v3')===localStorage.getItem('map-legacy-original')),true);
 await page.locator('#restart').click();await idle();assert.equal((await state()).mapId,'wide');assert.equal(await page.locator('.cell').count(),300);
 for(const width of [546,390]){await page.setViewportSize({width,height:836});await page.locator('#zoom-fit').click();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.ok(await page.locator('.map-tools').isVisible());await page.screenshot({path:`test-output/wide-${width}.png`,fullPage:true});}
 assert.deepEqual(errors,[]);console.log('PASS legacy map/progress backup, explicit new wide battle, 390/546 navigation and no browser errors');
 const touch=await browser.newContext({viewport:{width:390,height:836},hasTouch:true,isMobile:true,reducedMotion:'reduce'}),tp=await touch.newPage();tp.on('pageerror',e=>errors.push(e.message));
 await tp.goto('http://127.0.0.1:4179');await tp.evaluate(async()=>{const {wideInitial}=await import('/src/data.mjs');const s=wideInitial();s.selected='a3';Object.assign(s.units.a3,{x:14,y:4});localStorage.setItem('aegis-front:v1',JSON.stringify(s));});await tp.reload();
 await tp.locator('.cell[data-x="17"][data-y="4"]').tap();await tp.waitForFunction(()=>document.body.dataset.busy==='false');
 const tm=tp.locator('#context-menu'),tb=await tm.boundingBox();assert.ok(tb.x>=8&&tb.x+tb.width<=382);assert.equal(await tm.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(19, 35, 48)');
 await tp.screenshot({path:'test-output/wide-touch-menu.png',fullPage:true});await tm.locator('[data-context-mode="attack"]').tap();await tp.waitForFunction(()=>document.body.dataset.busy==='false');assert.equal(await tp.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1')).units.e5.hp),21);assert.deepEqual(errors,[]);await touch.close();console.log('PASS touch on scrolled 20x15 map, opaque edge-safe action menu and immediate attack');
}catch(e){await page.screenshot({path:'test-output/wide-failure.png',fullPage:true});throw e;}finally{await browser.close();}
