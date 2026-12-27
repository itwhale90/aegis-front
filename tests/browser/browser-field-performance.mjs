import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {factoryOperation} from '../../core/maps/stages.mjs';

const base='http://127.0.0.1:4179/';
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));

// Sample only frames where the battlefield actually turned or zoomed.
// Do not use fixed timing thresholds on different GPUs or refresh rates.
async function measure(page,action){
 await page.evaluate(()=>{
  const board=document.getElementById('board'),wrap=document.getElementById('board-wrap');
  let last,prev;
  const times=[];
  function sample(){
   const now=performance.now(),key=board.dataset.rotation+'/'+wrap.style.width;
   if(last!=null&&key!==prev)times.push(now-last);
   last=now;prev=key;
   const frame=requestAnimationFrame(sample);
   window.finishSample=()=>{cancelAnimationFrame(frame);return times;};
  }
  sample();
 });
 await action();
 await wait(100);
 const times=(await page.evaluate(()=>window.finishSample())).sort((a,b)=>a-b);
 assert.ok(times.length,'camera did not move');
 const percentile=q=>Math.round(times[Math.floor(q*times.length)]*10)/10;
 return {frames:times.length,medianMs:percentile(.5),p95Ms:percentile(.95)};
}

export async function check(browser){
 const results=[];
 const fullCount=Object.keys(factoryOperation().units).length;
 for(const count of [6,fullCount]){
  const context=await browser.newContext({viewport:{width:1280,height:800}});
  try{
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('dialog',d=>d.accept());
   // Change only the roster on a private copy of the factory map.
   if(count===6)await page.route('**/core/maps/stages.mjs',async route=>{
    const response=await route.fetch();
    const body=(await response.text()).replace('export function factoryOperation()', 'function operation()')+
     '\nexport function factoryOperation(){const s=operation();for(const id in s.units)if(!["a6","a1","a4","e1","e3","e4"].includes(id))delete s.units[id];return s;}';
    await route.fulfill({response,body});
   });
   await page.goto(base,{waitUntil:'networkidle'});
   await wait(1200);
   assert.equal(await page.locator('#board canvas').count(),count,'expected full pixel 3D roster');
   await page.mouse.move(520,152);
   const orbit=async()=>{for(let i=0;i<8;i++){await page.keyboard.press('e');await wait(390);}};
   for(const pass of ['first','repeat']){
    await wait(300);
    results.push({count,pass,...await measure(page,orbit)});
   }
   results.push({count,pass:'zoom',...await measure(page,async()=>{
    for(let i=0;i<6;i++){await page.mouse.wheel(0,i%2?120:-120);await wait(280);}
   })});
   if(count===fullCount){
    let reference;
    for(const speed of ['1','1.5','2']){
     await page.click('#open-game-menu');
     await page.selectOption('#enemy-speed',speed);
     await page.click('#factory-stage');
     await wait(450);
     await page.click('#end-turn');
     const start=Date.now();
     await page.click('#confirm-turn');
     await page.waitForSelector('body[data-busy=true]',{state:'attached'});
     await page.waitForSelector('body[data-busy=false]',{state:'attached'});
     const elapsed=Date.now()-start;
     const {turn,units}=await page.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1')));
     assert.equal(turn,2);
     reference??=units;
     assert.deepEqual(units,reference);
     console.log('enemy turn',speed,elapsed,'ms');
    }
    await page.reload({waitUntil:'networkidle'});
    assert.equal(await page.inputValue('#enemy-speed'),'2');
   }
   assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }
 console.table(results);
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
 const browser=await chromium.launch({args:['--enable-gpu']});
 try{await check(browser);}finally{await browser.close();}
}
