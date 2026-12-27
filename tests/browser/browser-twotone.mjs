import assert from 'node:assert/strict';
import {mkdirSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const {chromium}=await import(process.env.PLAYWRIGHT_PATH?pathToFileURL(process.env.PLAYWRIGHT_PATH).href:'playwright');
const dir='test-output/paint/duo/';
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1450,height:900}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')console.error(e.text())});
 const ready=()=>page.waitForSelector('#grid[aria-busy=false]',{timeout:30000});
 const click=async selector=>{await page.click(selector);await ready()};
 const shot=name=>page.screenshot({path:dir+name+'.png',fullPage:true});
 const fit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Horizontal overflow');
 async function grid(columns,models){
  await fit();
  assert.equal(await page.locator('#grid article:visible').count(),6);
  assert.equal(await page.locator('#grid .unit:visible').count(),models);
  const xs=await page.locator('#grid article:visible').evaluateAll(cards=>cards.map(c=>Math.round(c.getBoundingClientRect().left)));
  assert.equal(new Set(xs).size,columns,'Unexpected grid width');
 }
 async function checkCanvases(selector,expected){
  const samples=await page.locator(selector).evaluateAll(list=>list.map(canvas=>{
   const {width:w,height:h}=canvas;
   const data=canvas.getContext('2d').getImageData(0,0,w,h).data;
   let count=0,edge=0,hash=2166136261;
   for(let i=0;i<w*h;i++){
    if(!data[i*4+3])continue;
    count++;
    if(i<w||i>=w*(h-1)||i%w===0||i%w===w-1)edge++;
    const rgb=(data[i*4]<<16)|(data[i*4+1]<<8)|data[i*4+2];
    hash=Math.imul(hash^rgb,16777619);
   }
   return {count,edge,hash};
  }));
  assert.equal(samples.length,expected);
  assert.ok(samples.every(s=>s.count>3000&&!s.edge),'Blank or clipped models '+JSON.stringify(samples));
  return samples.map(s=>s.hash);
 }
 const sheet=()=>checkCanvases('#grid .unit:visible canvas',18);
 await page.goto('http://127.0.0.1:4179/tools/foundry/examples/patterns.html?set=duo');
 await ready();await grid(2,18);
 assert.deepEqual(await page.locator('#choice option').evaluateAll(items=>items.map(o=>o.value)),[...'ABCDEF']);
 const initial=await sheet();
 assert.equal(new Set(initial).size,18,'Two-tone previews should differ in the default view');
 await shot('overview');
 await page.setViewportSize({width:1820,height:730});
 await click('#layout');await grid(3,18);await shot('sheet');
 await page.setViewportSize({width:1230,height:900});
 for(const id of ['zephyr','vesper','mammoth']){
  await click('[data-filter='+id+']');await grid(3,6);await shot(id);
 }
 await click('[data-filter=all]');
 for(const yaw of [0,-32,90,153,32]){
  await click('[data-yaw="'+yaw+'"]');await sheet();
  if(yaw===0||yaw===153)await shot('view'+yaw);
 }
 for(const pose of ['boost','attack','rest','hover']){
  await page.selectOption('#pose',pose);await ready();await sheet();
  if(pose==='attack')await shot('attack');
 }
 await page.setViewportSize({width:400,height:850});
 await fit();await shot('mobile');
 await click('[data-filter=vesper]');await fit();await shot('mobile-single');
 await page.locator('#grid .unit:visible').nth(5).click();
 await page.waitForSelector('#detail[open]');await fit();
 assert.equal(await page.inputValue('#choice'),'F');
 const pair=await checkCanvases('#detail canvas',2);
 assert.notEqual(pair[0],pair[1],'Original and F must be distinct');
 await page.screenshot({path:dir+'detail.png'});
 for(const option of ['02','A','B','01']){
  await page.selectOption('#reference',option);
  const [ref,current]=await checkCanvases('#detail canvas',2);
  assert.equal(current,pair[1]);
  assert.equal(ref===pair[0],option==='01');
 }
 await page.click('#prev');assert.equal(await page.inputValue('#choice'),'E');
 await page.click('#next');assert.equal(await page.inputValue('#choice'),'F');
 await page.click('#edit');await page.waitForSelector('#export:enabled');
 const url=new URL(page.url());
 assert.equal(url.pathname,'/tools/foundry/index.html');
 assert.equal(url.searchParams.get('example'),'vesper');
 assert.equal(url.searchParams.get('pattern'),'F');
 await fit();await shot('workshop');
 const [download]=await Promise.all([page.waitForEvent('download'),page.click('#save')]);
 const recipe=JSON.parse(readFileSync(await download.path()));
 assert.equal(recipe.panelStyle,'faceted');
 const original=JSON.parse(readFileSync('tools/foundry/examples/vesper.json'));
 assert.deepEqual(recipe.parts,original.parts);
 assert.equal(recipe.frame,original.frame);
 assert.deepEqual(errors,[]);
 console.log('PASS · 18 two-tone previews, 5 angles, 4 poses, 400px, original vs F, studio JSON');
}finally{await browser.close()}
