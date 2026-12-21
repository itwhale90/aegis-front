// Optional local browser verification. Uses an existing Playwright installation.
import {pathToFileURL} from 'node:url';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
const browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||'msedge'});
const context=await browser.newContext({viewport:{width:1440,height:1080}});
const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
await mkdir('test-output',{recursive:true});
const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1')));
const clickCell=(x,y)=>page.locator(`[data-x="${x}"][data-y="${y}"]`).click();
await page.goto('http://127.0.0.1:4179');
await page.locator('[data-mode="shield"]').click();
await page.locator('[data-dir="E"]').click();
await page.locator('#execute').click();
await page.waitForTimeout(700);
assert.equal((await state()).units.a1.shield.dir,'E');
await page.screenshot({path:'test-output/desktop.png',fullPage:true});
await page.locator('#end-turn').click();
await page.waitForTimeout(900);
assert.equal((await state()).units.a4.hp,24);
assert.equal((await state()).turn,2);
await page.reload();assert.equal((await state()).turn,2);
// Fresh context storage for unprotected contrast.
await page.evaluate(()=>localStorage.removeItem('aegis-front:v1'));await page.reload();
await page.locator('#end-turn').click();await page.waitForTimeout(900);
assert.equal((await state()).units.a4.hp,10);
// Movement, cancel, duplicate inputs, jump and shot UI flows.
await page.evaluate(()=>localStorage.removeItem('aegis-front:v1'));await page.reload();
await page.locator('[data-select="a2"]').click();await clickCell(4,6);
await page.reload();assert.equal((await state()).selected,'a2');assert.deepEqual((await state()).draft.target,{x:4,y:6});
await page.locator('#cancel').click();assert.equal((await state()).units.a2.x,2);
await clickCell(4,6);await page.locator('#execute').dblclick();await page.waitForTimeout(700);
assert.equal((await state()).units.a2.x,4);assert.equal((await state()).revision,1);
await page.locator('[data-mode="jump"]').click();await clickCell(6,6);await page.locator('#execute').click();await page.waitForTimeout(700);
assert.equal((await state()).units.a2.x,6);assert.equal((await state()).units.a2.acted,true);
await page.locator('[data-select="a3"]').click();await clickCell(4,2);await page.locator('#execute').click();await page.waitForTimeout(700);
await page.locator('[data-mode="suppress"]').click();await clickCell(8,2);
await page.locator('#execute').click();await page.waitForTimeout(700);
assert.equal((await state()).units.e2.slow,2);
await page.locator('[data-select="a4"]').click();await page.locator('[data-mode="beam"]').click();
await page.locator('[data-dir="E"]').click();assert.match(await page.locator('.preview').innerText(),/아군/);
await page.locator('#execute').click();await page.waitForTimeout(700);
assert.equal((await state()).units.a1.hp,20);assert.equal((await state()).units.e1.hp,10);
await page.locator('#layout').click();await page.screenshot({path:'test-output/desktop-side.png',fullPage:true});
assert.ok(await page.locator('body').evaluate(e=>e.classList.contains('side')));
// Modal close and cancellation preserve selected unit.
await page.locator('#help').click();await page.locator('#close-help').click();assert.equal((await state()).selected,'a4');
for(const width of [390,768,1280]){
 await page.setViewportSize({width,height:width===390?844:900});
 await page.screenshot({path:`test-output/viewport-${width}.png`,fullPage:true});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`horizontal overflow ${width}`);
 const buttons=await page.locator('button:visible').evaluateAll(es=>es.map(e=>({text:e.textContent,rect:e.getBoundingClientRect().toJSON()})));
 for(const b of buttons)assert.ok(b.rect.x>=0&&b.rect.x+b.rect.width<=width+1,`clipped button ${width}: ${b.text}`);
}
assert.deepEqual(errors,[]);
// Complete a real battle through visible controls, including the victory report.
await page.setViewportSize({width:1440,height:1080});await page.evaluate(()=>localStorage.removeItem('aegis-front:v1'));await page.reload();
const choose=async(id,mode,target,dir)=>{
 await page.locator(`[data-select="${id}"]`).click();await page.locator(`[data-mode="${mode}"]`).click();
 if(dir)await page.locator(`[data-dir="${dir}"]`).click();if(target)await clickCell(...target);
 await page.locator('#execute').click();await page.waitForTimeout(680);
};
await choose('a4','beam',null,'E');await choose('a1','move',[4,4]);await choose('a1','shield',null,'E');
await choose('a2','move',[4,6]);await choose('a2','jump',[6,6]);await choose('a3','move',[4,2]);await choose('a3','suppress',[8,2]);
await page.locator('#end-turn').click();await page.waitForTimeout(900);
await choose('a4','beam',null,'E');await choose('a2','move',[9,6]);await choose('a2','jump',[10,4]);
assert.equal((await state()).outcome,'victory');assert.match(await page.locator('#result').innerText(),/MISSION CLEAR/);
await page.reload();assert.match(await page.locator('#result').innerText(),/MISSION CLEAR/);
await page.screenshot({path:'test-output/victory.png',fullPage:true});
console.log('PASS: 방패 차단/미전개 관통, 저장 복원, 이동 취소, 중복 입력, 도약, 견제, 아군 오사, UI 시안, 안내 닫기, 390/768/1280/1440 화면 폭, 브라우저 오류 없음');
console.log('PASS: 미확정 목적지 선택 복원, 초기 배치부터 실제 클릭으로 승리 및 승리 화면 재열기');
await browser.close();
