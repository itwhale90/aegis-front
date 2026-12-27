import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {initial} from '../../core/maps/stages.mjs';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1080}}),errors=[];
await page.context().addInitScript(s=>{const fixture=sessionStorage.getItem('threat-fixture');if(fixture){sessionStorage.removeItem('threat-fixture');localStorage.setItem('aegis-front:v1',fixture);}else if(!localStorage.getItem('aegis-front:v1'))localStorage.setItem('aegis-front:v1',JSON.stringify(s));},initial());
page.on('pageerror',e=>errors.push(e.message));await mkdir('test-output',{recursive:true});
const saved=()=>page.evaluate(()=>localStorage.getItem('aegis-front:v1'));
const idle=()=>page.waitForFunction(()=>document.body.dataset.busy==='false');
const hover=(x,y)=>page.locator(`.cell[data-x="${x}"][data-y="${y}"]`).hover();
try{
 await page.goto('http://127.0.0.1:4179');await idle();const original=await saved();
 await hover(4,4);await page.locator('.risk-destination').waitFor();
 assert.equal(await saved(),original);assert.ok(await page.locator('.possible-threat').count()>0);
 assert.equal(await page.locator('.committed-beam').getAttribute('stroke-dasharray'),null);
 assert.ok(await page.locator('.possible-threat').first().getAttribute('stroke-dasharray'));
 assert.match(await page.locator('#risk-status').innerText(),/고정 빔 1 · 차단 1/);
 await page.screenshot({path:'test-output/threat-move-desktop.png',fullPage:true});
 await page.locator('.cell[data-x="1"][data-y="3"]').click();
 const before=await saved();await hover(8,2);
 const destination=page.locator('.risk-destination');await destination.waitFor();
 const x=Number(await destination.getAttribute('data-risk-x')),y=Number(await destination.getAttribute('data-risk-y'));
 assert.equal(x,4);assert.equal(y,2);assert.equal(await saved(),before);
 assert.match(await page.locator('#risk-status').innerText(),/접근 칸/);
 await page.screenshot({path:'test-output/threat-approach-desktop.png',fullPage:true});
 await page.locator('.cell[data-x="8"][data-y="2"]').click();await idle();
 const after=JSON.parse(await saved());assert.equal(after.units.a3.x,x);assert.equal(after.units.a3.y,y);assert.equal(after.units.e2.hp,6);
 await page.locator('#context-menu [data-context-mode="attack"]').hover();
 assert.match(await page.locator('#risk-status').innerText(),/현재 칸/);
 await page.locator('#context-menu [data-context-mode="attack"]').click();await idle();
 assert.equal(JSON.parse(await saved()).units.e2.hp,6);
 await page.reload();await idle();assert.equal(JSON.parse(await saved()).units.e2.hp,6);
 console.log('PASS movement risk, fixed vs possible shape, immutable hover, exact approach destination, two-click attack and reload');
 for(const width of [546,390]){
  await page.setViewportSize({width,height:836});
  await page.evaluate(()=>localStorage.removeItem('aegis-front:v1'));await page.reload();await idle();await hover(4,4);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.screenshot({path:`test-output/threat-move-${width}.png`,fullPage:true});
 }
 assert.deepEqual(errors,[]);console.log('PASS 546/390 layouts without horizontal overflow or browser errors');
 for(const kind of ['beam','count']){
  await page.setViewportSize({width:1440,height:1080});
  await page.evaluate(async kind=>{
   const {initial}=await import('/core/maps/stages.mjs');const s=initial();s.selected='a3';
   for(const u of Object.values(s.units)){u.hp=0;u.shieldHp=0;}
   s.units.a3={...initial().units.a3,x:6,y:4};s.units.e3={...initial().units.e3,x:9,y:4};
   if(kind==='beam')s.units.e1={...initial().units.e1,x:11,y:4};
   else s.units.e4={...initial().units.e4,x:6,y:0,type:'line',slow:2};
   sessionStorage.setItem('threat-fixture',JSON.stringify(s));
  },kind);await page.reload();await idle();const raw=await saved();await page.locator('#help').hover();await hover(9,4);
  await page.locator('.risk-destination').waitFor();
  const x=Number(await destination.getAttribute('data-risk-x')),y=Number(await destination.getAttribute('data-risk-y'));
  assert.deepEqual([x,y],kind==='beam'?[6,3]:[8,5]);assert.equal(await saved(),raw);
  await page.screenshot({path:`test-output/safe-approach-${kind}.png`,fullPage:true});
  await page.locator('.cell[data-x="9"][data-y="4"]').click();await idle();
  const moved=JSON.parse(await saved());assert.deepEqual([moved.units.a3.x,moved.units.a3.y],[x,y]);
  assert.equal(moved.units.e3.hp,6);
  await page.locator('#context-menu [data-context-mode="attack"]').click();await idle();
  assert.equal(JSON.parse(await saved()).units.e3.hp,4);
 }
 assert.deepEqual(errors,[]);console.log('PASS safer beam-free/fewer-enemy destination preview matches actual movement, immutable hover and instant shot');
 const timing=await page.evaluate(async()=>{
  const {threatAt,threatPreview}=await import('/web/src/render/threats.mjs');const {initial}=await import('/core/maps/stages.mjs');
  const measure=s=>{for(let i=0;i<5;i++)threatAt(s,'a1',{x:4,y:4});let begin=performance.now();for(let i=0;i<50;i++)threatAt(s,'a1',{x:4,y:4});const cold=(performance.now()-begin)/50;
   const ui={hover:{x:4,y:4}};threatPreview(s,ui);begin=performance.now();for(let i=0;i<1000;i++)threatPreview(s,ui);return {computeMs:cold,cachedMs:(performance.now()-begin)/1000};};
  const small=initial(),large=initial();for(let i=0;i<81;i++)large.units[`stress${i}`]={...large.units.e3,id:`stress${i}`,x:9,y:6};
  return {units9:measure(small),units90OverlappingStress:measure(large)};
 });console.log('MEASURE',JSON.stringify(timing));
}finally{await browser.close();}
