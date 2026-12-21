import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
const browser=await chromium.launch({headless:true,channel:'msedge'}),page=await browser.newPage({viewport:{width:1440,height:1080}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());page.setDefaultTimeout(10000);await mkdir('test-output',{recursive:true});
const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1'))),idle=()=>page.waitForFunction(()=>document.body.dataset.busy==='false');
const battle=s=>{const n=structuredClone(s);delete n.draft;return JSON.stringify(n);};
const cell=(x,y)=>page.locator(`.cell[data-x="${x}"][data-y="${y}"]`),mini=page.locator('#minimap');
const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const center=()=>page.evaluate(()=>{const v=document.getElementById('map-viewport'),s=JSON.parse(localStorage.getItem('aegis-front:v1'));return {x:v.scrollLeft/s.draft.camera.cellSize,y:v.scrollTop/s.draft.camera.cellSize};});
const closePoint=(actual,expected)=>{assert.ok(Math.abs(actual.x-expected.x)<.04,JSON.stringify({actual,expected}));assert.ok(Math.abs(actual.y-expected.y)<.04,JSON.stringify({actual,expected}));};
const clickMini=async(x,y)=>{await mini.evaluate(e=>e.addEventListener('pointerdown',event=>{const r=e.getBoundingClientRect();window.miniClickPoint={x:(event.clientX-r.left)/r.width*e.viewBox.baseVal.width/10,y:(event.clientY-r.top)/r.height*e.viewBox.baseVal.height/10};},{once:true,capture:true}));const r=await mini.boundingBox();await page.mouse.click(r.x+r.width*x,r.y+r.height*y);await settle();return page.evaluate(()=>window.miniClickPoint);};
const checkFrame=async()=>{
 const result=await page.evaluate(()=>{
  const v=document.getElementById('map-viewport'),vr=v.getBoundingClientRect(),b=document.getElementById('board').getBoundingClientRect(),f=document.getElementById('minimap-view'),svg=document.getElementById('minimap').viewBox.baseVal;
  const left=Math.max(b.left,vr.left,0),right=Math.min(b.right,vr.left+v.clientWidth,innerWidth),top=Math.max(b.top,vr.top,0),bottom=Math.min(b.bottom,vr.top+v.clientHeight,innerHeight);
  return {actual:Object.fromEntries(['x','y','width','height'].map(k=>[k,Number(f.getAttribute(k))])),expected:{x:(left-b.left)/b.width*svg.width,y:(top-b.top)/b.height*svg.height,width:Math.max(0,right-left)/b.width*svg.width,height:Math.max(0,bottom-top)/b.height*svg.height}};
 });for(const key of ['x','y','width','height'])assert.ok(Math.abs(result.actual[key]-result.expected[key])<.25,JSON.stringify(result));
};
try{
 await page.goto('http://127.0.0.1:4179');await idle();await settle();
 assert.equal(await mini.locator('[data-team="ally"]').count(),4);assert.equal(await mini.locator('[data-team="enemy"]').count(),5);assert.equal(await mini.locator('.mini-objective').count(),1);assert.equal(await mini.getAttribute('viewBox'),'0 0 200 150');await checkFrame();
 const map=await page.locator('#map-viewport').boundingBox(),panel=await mini.boundingBox();assert.ok(panel.x>=map.x+map.width);
 await page.screenshot({path:'test-output/minimap-desktop.png',fullPage:true});const raw=battle(await state());
 const clicked=await clickMini(.925,.5);closePoint(await center(),clicked);assert.equal(battle(await state()),raw);await checkFrame();
 await page.reload();await idle();await settle();closePoint(await center(),clicked);await checkFrame();
 await page.keyboard.press('m');assert.equal(await mini.evaluate(e=>e===document.activeElement),true);await page.keyboard.press('Home');closePoint(await center(),{x:3.5,y:7.5});await page.keyboard.press('ArrowRight');closePoint(await center(),{x:4.5,y:7.5});await page.keyboard.press('Enter');closePoint(await center(),{x:18.5,y:7.5});assert.equal(battle(await state()),raw);
 console.log('PASS allies/enemies/objective and viewport, minimap click/keyboard moves only camera, offscreen selection remains unchanged and reload preserves view');

 const dragRect=await mini.boundingBox();await page.mouse.move(dragRect.x+15,dragRect.y+15);await page.mouse.down();
 for(const [x,y] of [[.35,.3],[.7,.6],[.9,.85]]){await page.mouse.move(dragRect.x+dragRect.width*x,dragRect.y+dragRect.height*y,{steps:4});await settle();const c=await center();assert.ok(Math.abs(c.x-20*x)<.2);assert.ok(Math.abs(c.y-15*y)<.2);await checkFrame();assert.equal(battle(await state()),raw);}
 await page.screenshot({path:'test-output/minimap-drag.png',fullPage:true});
 const field=await page.locator('#map-viewport').boundingBox();await page.mouse.move(field.x+field.width/2,field.y+field.height/2,{steps:5});await page.mouse.up();await settle();assert.equal(battle(await state()),raw);assert.equal(await page.locator('#context-menu').isHidden(),true);
 await clickMini(.5,.5);await page.mouse.move(dragRect.x+30,dragRect.y+25);await page.mouse.down();await page.keyboard.press('Escape');const escaped=await center();await page.mouse.move(dragRect.x+100,dragRect.y+70);await page.mouse.up();await settle();closePoint(await center(),escaped);assert.equal(battle(await state()),raw);
 await page.mouse.move(dragRect.x+40,dragRect.y+40);await page.mouse.down();await mini.dispatchEvent('pointercancel',{pointerId:1});await page.mouse.up();await clickMini(.5,.5);assert.equal(battle(await state()),raw);
 console.log('PASS continuous held drag updates camera/frame before release, outside release cannot command units, Escape/cancel and fresh click recover');

 await page.keyboard.press('Home');await cell(6,7).click();await idle();assert.equal(await mini.locator('[data-mini-unit="a1"] .mini-ally').getAttribute('cx'),'65');
 const v=await page.locator('#map-viewport').boundingBox(),p={x:v.x+v.width/2,y:v.y+v.height/2};await page.mouse.move(p.x,p.y);await page.mouse.wheel(0,-120);await page.waitForTimeout(80);await checkFrame();
 await page.evaluate(()=>{const v=document.getElementById('map-viewport');v.scrollLeft+=120;v.scrollTop+=60;});await settle();await checkFrame();await page.screenshot({path:'test-output/minimap-zoomed.png',fullPage:true});
 console.log('PASS unit movement updates marker; wheel zoom and camera pan update the frame using actual visible board geometry');

 await page.evaluate(async()=>{const {initial}=await import('/src/data.mjs');const s=initial();s.selected='a3';Object.assign(s.units.a3,{x:4,y:2});s.units.e2.hp=2;s.units.e2.shieldHp=0;s.draft={camera:{space:'padded',cellSize:88,left:650,top:220}};localStorage.setItem('aegis-front:v1',JSON.stringify(s));});await page.reload();await idle();await cell(8,2).click();await idle();
 const selected=(await state()).selected,target=(await state()).draft.target;await clickMini(.95,.9);assert.equal((await state()).selected,selected);assert.deepEqual((await state()).draft.target,target);assert.equal(await page.locator('#context-menu').isVisible(),true);
 await page.locator('[data-context-mode="attack"]').click();await page.waitForSelector('#fx[data-kind="shot"]');const during=await clickMini(.95,.9);await idle();closePoint(await center(),during);assert.equal((await state()).selected,'a4');assert.equal((await state()).units.e2.hp,0);assert.equal(await mini.locator('[data-mini-unit="e2"]').count(),0);assert.equal(await mini.locator('[data-team="enemy"]').count(),4);
 assert.equal(await mini.getAttribute('viewBox'),'0 0 120 90');await checkFrame();console.log('PASS legacy map, open attack target preserved, dead enemies removed; manual minimap camera wins during automatic next-unit selection');

 for(const width of [546,390]){await page.setViewportSize({width,height:836});await settle();await mini.scrollIntoViewIfNeeded();await settle();const a=await page.locator('#map-viewport').boundingBox(),b=await mini.boundingBox();assert.ok(b.y>=a.y+a.height);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.screenshot({path:`test-output/minimap-${width}.png`,fullPage:true});}
 assert.deepEqual(errors,[]);
 const touch=await browser.newContext({viewport:{width:390,height:836},hasTouch:true,isMobile:true,reducedMotion:'reduce'}),tp=await touch.newPage();tp.on('pageerror',e=>errors.push(e.message));await tp.goto('http://127.0.0.1:4179');await tp.locator('#minimap').tap({position:{x:115,y:48}});await tp.waitForTimeout(50);const touchState=await tp.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1')));assert.equal(touchState.selected,'a1');assert.equal(touchState.units.a1.x,3);assert.equal(touchState.units.a1.acted,false);assert.ok(touchState.draft.camera.left>800);assert.equal(await tp.locator('#context-menu').isHidden(),true);await tp.screenshot({path:'test-output/minimap-touch.png',fullPage:true});assert.deepEqual(errors,[]);await touch.close();
 console.log('PASS 390/546 panel below field, no overlap or page overflow, touch minimap navigation with no unit commands or browser errors');
}catch(e){await page.screenshot({path:'test-output/minimap-failure.png',fullPage:true});throw e;}finally{await browser.close();}
