import {pathToFileURL} from 'node:url';
import {mkdirSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {patternRecipe} from '../../tools/foundry/examples/patterns.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_PATH?pathToFileURL(process.env.PLAYWRIGHT_PATH).href:'playwright');
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
const dir='test-output/paint/patterns/';
mkdirSync(dir,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:2190,height:735}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')console.log(e.text())});
 const ready=async()=>await page.waitForSelector('#grid[aria-busy=false]',{timeout:30000});
 const shot=name=>page.screenshot({path:dir+name+'.png',fullPage:true});
 const fit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const click=async key=>{await page.click(key);await ready()};
 const check=async()=>{
  const data=await page.evaluate(()=>Array.from(document.querySelectorAll('.unit:not([hidden]) canvas'),canvas=>{
   const n=canvas.width,p=canvas.getContext('2d').getImageData(0,0,n,n).data;
   let count=0,edge=0;
   for(let j=0;j<n*n;j++){
    if(!p[4*j+3])continue;
    count++;
    if(j<n||j>=n*(n-1)||j%n===0||j%n===n-1)edge++;
   }
   return {count,edge};
  }));
  assert.equal(data.length,24);
  assert.ok(data.every(p=>p.count>3000));
  assert.ok(data.every(p=>!p.edge),JSON.stringify(data));
 };
 await page.goto('http://127.0.0.1:4179/tools/foundry/examples/patterns.html?layout=compact');
 await ready();await fit();await shot('sheet');await check();
 await page.setViewportSize({width:1450,height:900});
 await click('#layout');await shot('overview');await click('#layout');
 for(const id of ['zephyr','vesper','mammoth']){
  await click('[data-filter='+id+']');await fit();await shot(id);
  assert.equal(await page.locator('.unit:visible').count(),8);
 }
 await click('[data-filter=all]');
 for(const yaw of [0,-32,90,153,32]){
  await click('[data-yaw="'+yaw+'"]');await check();
  if(yaw===0||yaw===153)await shot('view'+yaw);
 }
 for(const pose of ['boost','attack','rest','hover']){
  await page.selectOption('#pose',pose);await ready();await check();
 }
 await page.setViewportSize({width:400,height:850});await fit();await shot('mobile');
 await click('[data-filter=vesper]');await fit();await shot('mobile-single');
 await page.locator('.unit:visible').nth(4).click();await page.waitForSelector('dialog[open]');await fit();
 await shot('detail');await page.click('#next');assert.equal(await page.inputValue('#choice'),'06');
 await page.click('#prev');assert.equal(await page.inputValue('#choice'),'05');
 await page.click('#edit');await page.waitForSelector('#export:enabled');
 await fit();await shot('workshop');
 const [download]=await Promise.all([page.waitForEvent('download'),page.click('#save')]);
 const design=JSON.parse(readFileSync(await download.path()));
 const r=JSON.parse(readFileSync('tools/foundry/examples/vesper.json'));
 assert.deepEqual(design,patternRecipe('05',r));
 assert.deepEqual(errors,[]);
 console.log('PASS · 24 patterns, 5 angles, 4 poses, mobile, detail, studio JSON');
}finally{await browser.close()}
