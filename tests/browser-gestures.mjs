import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
const browser=await chromium.launch({headless:true,channel:'msedge'}),page=await browser.newPage({viewport:{width:1440,height:1080}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(10000);await mkdir('test-output',{recursive:true});
const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1'))),idle=()=>page.waitForFunction(()=>document.body.dataset.busy==='false');
const battle=s=>{const n=structuredClone(s);delete n.draft;return JSON.stringify(n);};
const camera=()=>page.evaluate(()=>{const v=document.getElementById('map-viewport');return {left:v.scrollLeft,top:v.scrollTop};});
const cell=(x,y)=>page.locator(`.cell[data-x="${x}"][data-y="${y}"]`),menu=page.locator('#context-menu');
const center=async locator=>{const r=await locator.boundingBox();return {x:r.x+r.width/2,y:r.y+r.height/2};};
const world=p=>page.evaluate(p=>{const r=document.getElementById('board').getBoundingClientRect();return {x:(p.x-r.left)/r.width*20,y:(p.y-r.top)/r.height*15};},p);
const samePoint=(a,b)=>{assert.ok(Math.abs(a.x-b.x)<.04,JSON.stringify({a,b}));assert.ok(Math.abs(a.y-b.y)<.04,JSON.stringify({a,b}));};
const drag=async(from,to)=>{await page.mouse.move(from.x,from.y);await page.mouse.down();await page.mouse.move(to.x,to.y,{steps:8});await page.mouse.up();await page.waitForTimeout(50);};
const fixture=async()=>{
 await page.evaluate(async()=>{const {wideInitial}=await import('/src/data.mjs');const s=wideInitial();for(const u of Object.values(s.units)){u.hp=0;u.shieldHp=0;}Object.assign(s.units.a3,{x:3,y:7,hp:6});Object.assign(s.units.e5,{x:5,y:7,hp:6});s.selected='a3';s.draft={camera:{space:'padded',cellSize:64,left:0,top:480}};localStorage.setItem('aegis-front:v1',JSON.stringify(s));});await page.reload();await idle();
};
try{
 await page.goto('http://127.0.0.1:4179');await idle();
 const initialBattle=battle(await state()),r=await page.locator('#board').boundingBox(),p={x:r.x+r.width*.25,y:r.y+240};
 await page.mouse.move(p.x,p.y);const point=await world(p),originalSize=(await state()).draft.camera.cellSize,pageY=await page.evaluate(()=>scrollY);
 await page.mouse.wheel(0,-120);await page.waitForFunction(size=>JSON.parse(localStorage.getItem('aegis-front:v1')).draft.camera.cellSize>size,originalSize);samePoint(point,await world(p));
 await page.mouse.wheel(0,120);await page.waitForTimeout(80);samePoint(point,await world(p));assert.ok(Math.abs((await state()).draft.camera.cellSize-originalSize)<.001);assert.equal(await page.evaluate(()=>scrollY),pageY);assert.equal(battle(await state()),initialBattle);
 console.log('PASS wheel zoom anchors the cursor even while the whole map fits, reverses cleanly, changes no combat state and does not scroll the page');
 await page.mouse.move(p.x,p.y);for(let i=0;i<8;i++){await page.mouse.wheel(0,-600);await page.waitForTimeout(25);}assert.equal((await state()).draft.camera.cellSize,88);
 for(let i=0;i<10;i++){await page.mouse.wheel(0,600);await page.waitForTimeout(25);}assert.equal((await state()).draft.camera.cellSize,16);assert.equal(battle(await state()),initialBattle);
 await page.locator('#zoom-fit').click();const viewCenter=await page.locator('#map-viewport').evaluate(v=>{const r=v.getBoundingClientRect();return {x:r.left+v.clientWidth/2,y:r.top+v.clientHeight/2};});samePoint({x:10,y:7.5},await world(viewCenter));for(let i=0;i<5;i++)await page.locator('#zoom-in').click();samePoint({x:10,y:7.5},await world(viewCenter));
 const from=await center(cell(10,8)),before=await camera();await page.mouse.move(from.x,from.y);await page.mouse.down();await page.mouse.move(from.x-120,from.y-80,{steps:8});
 assert.equal(await page.locator('#map-viewport').evaluate(e=>e.classList.contains('map-dragging')),true);
 await page.screenshot({path:'test-output/gesture-drag.png',fullPage:true});await page.mouse.up();await page.waitForTimeout(50);const after=await camera();assert.ok(Math.abs(after.left-before.left-120)<=1);assert.ok(Math.abs(after.top-before.top-80)<=1);assert.equal(battle(await state()),initialBattle);
 const savedCamera=(await state()).draft.camera;await page.reload();await idle();assert.deepEqual((await state()).draft.camera,savedCamera);
 console.log('PASS zoom limits, grab feedback, empty-space drag pans by mouse distance, release changes no units and camera survives reload');
 const immediate=await center(cell(10,8));await page.mouse.move(immediate.x,immediate.y);await page.mouse.wheel(0,20);await page.mouse.down();const settled=await camera();await page.mouse.move(immediate.x-40,immediate.y-30,{steps:4});await page.mouse.up();const moved=await camera();assert.ok(Math.abs(moved.left-settled.left-40)<=1);assert.ok(Math.abs(moved.top-settled.top-30)<=1);assert.equal(battle(await state()),initialBattle);
 console.log('PASS wheel immediately followed by a drag settles zoom before recording the pan origin');

 await fixture();let raw=battle(await state());const start=await center(cell(4,7)),enemy=await center(cell(5,7));await drag(start,enemy);assert.equal((await camera()).left,0);assert.equal(battle(await state()),raw);assert.equal(await menu.isHidden(),true);
 await drag(await center(cell(3,7)),enemy);assert.equal(battle(await state()),raw);assert.equal(await menu.isHidden(),true);
 await cell(5,7).click();await idle();assert.equal(await menu.isVisible(),true);raw=battle(await state());
 const v=await page.locator('#map-viewport').boundingBox(),button=await center(menu.locator('[data-context-mode="attack"]'));await drag({x:v.x+30,y:v.y+30},button);assert.equal(battle(await state()),raw);assert.equal(await menu.isVisible(),true);assert.equal((await state()).units.e5.hp,6);
 await menu.locator('[data-context-mode="attack"]').click();await idle();assert.equal((await state()).units.e5.hp,4);
 console.log('PASS clamped drag ending on enemy, unit-start drag and release over an open attack button do not act; the next deliberate attack works');

 await fixture();raw=battle(await state());const outsideStart=await center(cell(4,7)),view=await page.locator('#map-viewport').boundingBox();await drag(outsideStart,{x:view.x+20,y:Math.max(2,view.y-30)});assert.equal(battle(await state()),raw);assert.equal(await page.locator('#map-viewport').evaluate(e=>e.classList.contains('map-dragging')),false);
 await fixture();const tiny=await center(cell(4,7));await drag(tiny,{x:tiny.x+3,y:tiny.y+2});await idle();assert.equal((await state()).units.a3.x,4);assert.equal((await state()).units.e5.hp,6);await page.locator('#undo-move').click();await idle();assert.equal((await state()).units.a3.x,3);
 await fixture();raw=battle(await state());const cancel=await center(cell(4,7));await page.mouse.move(cancel.x,cancel.y);await page.mouse.down();await page.mouse.move(cancel.x+40,cancel.y,{steps:4});
 await page.evaluate(()=>document.getElementById('map-viewport').dispatchEvent(new PointerEvent('pointercancel',{pointerId:1,pointerType:'mouse',isPrimary:true,bubbles:true})));await page.mouse.up();assert.equal(battle(await state()),raw);assert.equal(await page.locator('#map-viewport').evaluate(e=>e.classList.contains('map-dragging')),false);await cell(5,7).click();await idle();assert.equal(await menu.isVisible(),true);
 console.log('PASS release outside map, sub-threshold click/undo and pointer cancellation recover without a stuck drag or accidental action');

 await fixture();await cell(4,7).click();await idle();raw=battle(await state());const esc=await center(cell(5,8));await page.mouse.move(esc.x,esc.y);await page.mouse.down();await page.mouse.move(esc.x-40,esc.y,{steps:4});await page.keyboard.press('Escape');await page.mouse.up();assert.equal(battle(await state()),raw);assert.equal((await state()).units.a3.x,4);assert.equal(await page.locator('#map-viewport').evaluate(e=>e.classList.contains('map-dragging')),false);await page.locator('#undo-move').click();await idle();assert.equal((await state()).units.a3.x,3);
 console.log('PASS Escape cancels only the active gesture without undoing a unit move or changing selection');

 await page.setViewportSize({width:900,height:800});await page.evaluate(async()=>{const {wideInitial}=await import('/src/data.mjs');const s=wideInitial();s.draft={camera:{cellSize:56,left:40,top:80}};localStorage.setItem('aegis-front:v1',JSON.stringify(s));});await page.reload();await idle();
 const rect=await page.locator('#board').boundingBox(),viewport=await page.locator('#map-viewport').boundingBox();assert.ok(Math.abs(rect.x-viewport.x+40)<2);assert.ok(Math.abs(rect.y-viewport.y+80)<2);assert.equal((await state()).draft.camera.space,'padded');
 const restored=(await state()).draft.camera;await page.reload();await idle();assert.deepEqual((await state()).draft.camera,restored);assert.deepEqual(errors,[]);
 console.log('PASS old camera saves keep the same visible map position, padded camera restore is idempotent and no browser errors');
}catch(e){await page.screenshot({path:'test-output/gesture-failure.png',fullPage:true});throw e;}finally{await browser.close();}
