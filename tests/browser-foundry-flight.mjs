// Run with npm start and Playwright's bundled Chromium.
import {pathToFileURL} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_PATH?pathToFileURL(process.env.PLAYWRIGHT_PATH).href:'playwright');
const out='test-output/flight/';
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1190,height:945}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400&&!r.url().includes('favicon'))errors.push(r.url())});
 await page.goto((process.env.BASE_URL||'http://127.0.0.1:4179')+'/tools/foundry/flight/index.html?unit=all');
 const ready=async()=>{
  await page.waitForSelector('#controls:enabled,#status:has-text("오류")');
  assert.deepEqual(errors,[]);
  assert.equal(await page.textContent('#status'),'');
 };
 const click=async selector=>{await page.click(selector);await ready()};
 const slide=async(id,v)=>page.locator('#'+id).evaluate((el,v)=>{
  el.value=v;el.dispatchEvent(new Event('input'));
 },v);
 const shot=async name=>{
  await ready();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'가로 넘침');
  await page.screenshot({path:out+name+'.png',fullPage:true});
 };
 const check=async(count=12)=>{
  assert.equal(await page.locator('figure canvas').count(),count);
  const valid=await page.locator('figure canvas').evaluateAll(cs=>cs.every(c=>{
   const {width:w,height:h}=c;
   const pixels=c.getContext('2d').getImageData(0,0,w,h).data;
   return w===h&&pixels.some((x,i)=>i%4===3&&x>50);
  }));
  assert.ok(valid,'비거나 잘린 캔버스');
 };
 // Collect the actual canvas output at the same time across all cards.
 async function sheet(name,steps){
  await page.evaluate(n=>{
   const sheet=document.createElement('canvas');
   sheet.hidden=true;sheet.id='proof';sheet.width=178*n;sheet.height=3*182;
   const ctx=sheet.getContext('2d');
   ctx.fillStyle='#101c2c';ctx.fillRect(0,0,sheet.width,sheet.height);
   ctx.fillStyle='#a4f5e6';ctx.font='bold 12px monospace';
   document.body.append(sheet);
  },steps.length);
  for(const [i,[angle,t]] of steps.entries()){
   await slide('yaw',angle);await slide('time',t);
   await check();
   await page.evaluate(([i,angle,t])=>{
    const ctx=document.querySelector('#proof').getContext('2d');
    document.querySelectorAll('figure:last-child canvas').forEach((c,j)=>{
     ctx.drawImage(c,i*178,j*182+14,168,168);
     ctx.fillText(angle+'°   '+t/10+'%',i*178+4,j*182+12);
    });
   },[i,angle,t]);
  }
  const result=await page.evaluate(()=>{
   const c=document.querySelector('#proof');c.remove();return c.toDataURL();
  });
  writeFileSync(out+name+'.png',Buffer.from(result.split(',')[1],'base64'));
 }
 await ready();
 await page.waitForFunction(()=>document.querySelector('#time').value!=='250');
 await click('#peak');await check();await shot('comparison');
 await click('#jets');await click('#views [value="90"]');await shot('side');
 const directions=Array.from({length:8},(_,i)=>[45*i,250]);
 await sheet('hover',directions);
 await click('#focus [value=legs]');assert.equal(await page.inputValue('#yaw'),'315');
 await click('#views [value="90"]');await shot('boots');
 await page.selectOption('#variants','CD');await ready();await check(6);await shot('cd-side');
 await click('#views [value="0"]');await shot('cd-front');
 await page.selectOption('#variants','ABCD');await ready();
 await click('#focus [value=field]');await check();await sheet('field',directions);
 await click('#reset');await click('#jets');await click('#clips [value=boost]');
 await page.waitForFunction(()=>Number(document.querySelector('#time').value)>250);
 await click('#views [value="90"]');
 await sheet('travel',[0,180,375,500,660,775,900,1000].map(t=>[90,t]));
 await sheet('diagonal',[180,500,775,900].flatMap(t=>[[45,t],[225,t]]));
 for(const key of ['accelerate','brake','attack','rest']){
  await click('#clips [value='+key+']');
  if(key!=='rest')await click('#peak');
  await check();await shot(key);
 }
 await click('#clips [value=attack]');await click('#bare');
 assert.equal(await page.getAttribute('#clips [value=hover]','aria-pressed'),'true');
 await click('#peak');await check();await shot('bare');
 await click('#bare');
 await page.setViewportSize({width:400,height:830});await shot('mobile');
 for(const id of ['zephyr','vesper','mammoth']){
  await click('#units [value='+id+']');await check(4);
  await click('#focus [value=legs]');await shot('mobile-'+id);
 }
 await page.setViewportSize({width:1120,height:900});
 await click('#spin');
 await page.waitForFunction(()=>Number(document.querySelector('#yaw').value)>40);
 await click('#spin');await click('#views [value="90"]');
 await shot('mammoth');
 const download=page.waitForEvent('download');
 await click('figure:last-child a');
 assert.equal((await download).suggestedFilename(),'mammoth-claws-D.glb');
 await page.goto(new URL('?unit=mammoth&view=legs&yaw=90&clip=boost&compare=CD',page.url()).href);
 await ready();await check(2);
 assert.equal(await page.inputValue('#yaw'),'90');
 assert.equal(await page.getAttribute('#clips [value=boost]','aria-pressed'),'true');
 await slide('time',500);await shot('cruise');
 assert.deepEqual(errors,[]);
 console.log('Flight comparison passed · '+out);
}finally{await browser.close()}
