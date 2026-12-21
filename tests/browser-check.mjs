import {pathToFileURL} from 'node:url';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
const browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||'msedge'});
const context=await browser.newContext({viewport:{width:1440,height:1080}});
const page=await context.newPage(),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(8000);
await mkdir('test-output',{recursive:true});
const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1')));
const cell=(x,y,options)=>page.locator(`[data-x="${x}"][data-y="${y}"]`).click(options);
const idle=()=>page.waitForFunction(()=>document.body.dataset.busy==='false');
const fresh=async()=>{await page.evaluate(()=>localStorage.removeItem('aegis-front:v1'));await page.reload();await idle();};
const mode=m=>page.locator(`[data-mode="${m}"]`).click();
const select=id=>page.locator(`[data-select="${id}"]`).click();
const execute=async()=>{await page.locator('#execute').click();await idle();};
const move=async(x,y)=>{await cell(x,y);await idle();};
const end=async()=>{await page.locator('#end-turn').click();if(await page.locator('#turn-dialog').isVisible())await page.locator('#confirm-turn').click();await idle();};
try{
 await page.goto('http://127.0.0.1:4179');await idle();
 await mode('shield');await page.locator('[data-dir="E"]').click();
 assert.match(await page.locator('.preview').innerText(),/예고 빔 1회 차단.*랜서/);
 assert.ok((await page.locator('.forecast-label').allTextContents()).some(t=>t.includes('보호')));
 assert.equal((await state()).units.a1.shield,null);
 await page.screenshot({path:'test-output/shield-preview.png',fullPage:true});
 await execute();await end();assert.equal((await state()).units.a4.hp,24);assert.equal((await state()).turn,2);
 await fresh();await end();assert.equal((await state()).units.a4.hp,10);
 console.log('PASS shield direction preview, protected ally, actual beam contrast, sequential enemy turn');

 await fresh();await select('a2');
 for(const p of [[4,6],[6,6],[7,6]])await move(...p);
 assert.equal((await state()).units.a2.x,7);assert.equal((await state()).pendingMove.origin.x,2);
 await move(9,5);assert.equal((await state()).units.a2.x,7);
 await page.reload();await idle();assert.equal((await state()).pendingMove.origin.x,2);
 await page.keyboard.press('Escape');await idle();assert.equal((await state()).units.a2.x,2);assert.equal((await state()).units.a2.moved,false);
 await move(4,6);await cell(4,6,{button:'right'});await idle();assert.equal((await state()).units.a2.x,2);
 console.log('PASS repeat movement, original radius, reload and Esc/right-click undo');

 await select('a3');await cell(8,2);await idle();
 assert.equal((await state()).selected,'a3');assert.equal((await state()).units.a3.x,4);assert.equal((await state()).units.a3.y,2);
 assert.equal((await state()).units.e2.hp,34);assert.equal((await state()).mode,'attack');
 await page.locator('#inspect-target').click();await page.keyboard.press('Escape');assert.ok((await state()).draft.target);
 await page.keyboard.press('Escape');assert.equal((await state()).draft.target,null);assert.equal((await state()).mode,'attack');
 await cell(4,2,{button:'right'});assert.equal((await state()).mode,'move');assert.equal((await state()).units.a3.x,4);
 await page.keyboard.press('Escape');await idle();assert.equal((await state()).units.a3.x,1);
 await page.keyboard.press('Escape');assert.equal((await state()).selected,null);assert.match(await page.locator('#command').innerText(),/아군을 선택/);
 console.log('PASS shortest auto approach without damage, inspection, target/mode/move/selection cancellation');

 await select('a3');await page.locator('#auto-approach').click();await cell(8,2);await idle();
 assert.equal((await state()).units.a3.x,1);assert.equal(await page.locator('#execute').isDisabled(),true);
 await page.locator('#auto-approach').click();await cell(8,2);await idle();
 await mode('suppress');assert.deepEqual((await state()).draft.target,{x:8,y:2});
 await page.screenshot({path:'test-output/attack-preview.png',fullPage:true});
 await page.locator('#execute').dblclick();await idle();
 assert.equal((await state()).units.e2.hp,31);assert.equal((await state()).units.e2.slow,2);assert.equal((await state()).pendingMove,undefined);
 await select('a4');await cell(10,2);await idle();assert.equal((await state()).selected,'a4');assert.equal((await state()).units.a4.x,1);
 console.log('PASS optional auto approach, target-preserving weapon switch, duplicate attack prevention, invalid target keeps selection');

 await fresh();await select('a2');await move(4,6);await mode('jump');await cell(6,6);
 assert.match(await page.locator('#execute').innerText(),/행동 종료/);await page.screenshot({path:'test-output/jump-preview.png',fullPage:true});
 await page.locator('#execute').click();await page.waitForSelector('#fx[data-kind="jump"]');
 await page.screenshot({path:'test-output/jump-action.png',fullPage:true});await idle();
 assert.equal((await state()).units.a2.x,6);assert.equal((await state()).units.a2.acted,true);

 await fresh();await select('a4');await mode('beam');await page.locator('[data-dir="E"]').click();
 assert.match(await page.locator('.preview').innerText(),/아군/);assert.equal(await page.locator('.beam-preview').count(),1);
 await page.screenshot({path:'test-output/beam-preview.png',fullPage:true});
 await page.locator('#execute').click();await page.waitForSelector('#fx[data-kind="beam"][data-stage="charge"]');
 assert.equal((await state()).units.e1.hp,10);await page.screenshot({path:'test-output/beam-charge.png',fullPage:true});
 await page.reload();await idle();assert.equal((await state()).units.e1.hp,10);assert.equal((await state()).units.a4.acted,true);
 assert.equal(await page.locator('#fx svg').count(),0);
 console.log('PASS jump arc/landing, beam charge/fire pipeline, committed result survives refresh mid-animation');

 // Direction lock, layered cancel and keyboard focus remain independent of hover.
 await fresh();await mode('shield');await page.locator('[data-dir="E"]').click();
 await page.locator('[data-x="2"][data-y="0"]').hover();assert.equal((await state()).draft.dir,'E');
 await page.keyboard.press('Escape');assert.equal((await state()).draft.aimLocked,false);assert.equal((await state()).mode,'shield');
 await page.keyboard.press('Escape');assert.equal((await state()).mode,'move');
 await page.locator('[data-x="2"][data-y="4"]').focus();await page.keyboard.press('ArrowRight');await page.keyboard.press('Enter');await idle();
 assert.equal((await state()).units.a1.x,3);
 await page.locator('#help').click();await page.keyboard.press('Escape');assert.equal((await state()).units.a1.x,3);
 await page.locator('#end-turn').click();assert.equal(await page.locator('#turn-dialog').isVisible(),true);
 await page.locator('#cancel-turn').click();assert.equal((await state()).turn,1);assert.ok((await state()).pendingMove);
 await page.keyboard.press('1');assert.equal((await state()).mode,'attack');
 await page.keyboard.press('Escape');assert.equal((await state()).mode,'move');
 await page.locator('#undo-move').click();await idle();await page.keyboard.press('2');
 assert.equal((await state()).mode,'shield');await page.locator('[data-dir="E"]').click();
 await page.keyboard.press('Control+Enter');await idle();assert.equal((await state()).units.a1.shield.dir,'E');
 console.log('PASS direction lock, keyboard movement, dialog Esc preserves gameplay, end-turn cancel');

 // Same effects with reduced motion still yield identical battle results.
 const reduced=await browser.newContext({reducedMotion:'reduce'}),rp=await reduced.newPage();
 await rp.goto('http://127.0.0.1:4179');await rp.locator('[data-select="a4"]').click();await rp.locator('[data-mode="beam"]').click();await rp.locator('[data-dir="E"]').click();await rp.locator('#execute').click();
 const rs=await rp.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1')));assert.equal(rs.units.e1.hp,10);assert.equal(rs.units.a1.hp,20);await reduced.close();

 // A complete battle through visible controls using the new click-to-move flow.
 await fresh();
 const choose=async(id,m,target,dir)=>{await select(id);await mode(m);if(dir)await page.locator(`[data-dir="${dir}"]`).click();if(target)await cell(...target);await execute();};
 await choose('a4','beam',null,'E');await select('a1');await move(4,4);await choose('a1','shield',null,'E');
 await select('a2');await move(4,6);await choose('a2','jump',[6,6]);await select('a3');await move(4,2);await choose('a3','suppress',[8,2]);
 await end();await choose('a4','beam',null,'E');await select('a2');await move(9,6);await choose('a2','jump',[10,4]);
 assert.equal((await state()).outcome,'victory');assert.match(await page.locator('#result').innerText(),/MISSION CLEAR/);
 await page.reload();assert.match(await page.locator('#result').innerText(),/MISSION CLEAR/);
 await page.screenshot({path:'test-output/victory.png',fullPage:true});
 console.log('PASS real click-through victory, victory restore, reduced-motion result parity');

 await fresh();await select('a3');await cell(8,2);await idle();
 for(const layout of ['dock','side']){
  if((await state()).layout!==layout)await page.locator('#layout').click();
  for(const width of [390,768,1280,1440]){
   await page.setViewportSize({width,height:width===390?844:1080});await page.waitForTimeout(80);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`overflow ${width} ${layout}`);
   const rects=await page.locator('button:visible').evaluateAll(es=>es.map(e=>({text:e.textContent,r:e.getBoundingClientRect().toJSON()})));
   for(const b of rects)assert.ok(b.r.x>=0&&b.r.x+b.r.width<=width+1,`clipped ${width}: ${b.text}`);
   await page.screenshot({path:`test-output/${layout}-${width}.png`,fullPage:true});
  }
 }
 for(const layout of ['dock','side']){
  if((await state()).layout!==layout)await page.locator('#layout').click();
  for(const [width,height] of [[1280,720],[1366,768],[1440,900]]){
   await page.setViewportSize({width,height});await page.waitForTimeout(80);
   const r=await page.locator('#execute').boundingBox();assert.ok(r.y+r.height<=height,`action below viewport ${layout} ${width}x${height}: ${r.y+r.height}`);
   await page.screenshot({path:`test-output/${layout}-${width}x${height}.png`,fullPage:true});
  }
 }
 await page.setViewportSize({width:1440,height:1080});
 await fresh();await select('a3');await page.locator('[data-x="4"][data-y="2"]').hover();
 await page.waitForSelector('.destination-ghost');assert.ok(await page.locator('.shot-range').count()>0);
 await page.screenshot({path:'test-output/move-hover.png',fullPage:true});
 assert.deepEqual(errors,[]);console.log('PASS 8 layout/viewport combinations, no horizontal overflow or browser exceptions');
 console.log('PASS 6 short desktop layouts keep action confirmation in viewport; destination ghost/path/shot range');
}catch(e){await page.screenshot({path:'test-output/failure.png',fullPage:true});console.error('BROWSER ERRORS',errors);throw e;}
finally{await browser.close();}
