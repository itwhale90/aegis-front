// Run against npm start, using Playwright's own chromium.
import {pathToFileURL} from 'node:url';
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_PATH?pathToFileURL(process.env.PLAYWRIGHT_PATH).href:'playwright');
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
const out='test-output/frames';
mkdirSync(out,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1400,height:900}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon'))console.error(m.text())});
 page.on('response',r=>{if(r.status()>=400&&!r.url().includes('favicon'))errors.push(r.url())});
 await page.goto((process.env.BASE_URL||'http://127.0.0.1:4179')+'/tools/foundry/frames/index.html');
 const ready=async()=>{
  await page.waitForSelector('#export:enabled,#status.error');
  assert.equal(await page.textContent('#status'),'');
  assert.deepEqual(errors,[]);
 };
 const shot=async name=>{
  await ready();
  const seen=await page.locator('canvas').evaluateAll(cs=>cs.map(c=>{
   const {data}=c.getContext('2d').getImageData(0,0,c.width,c.height);
   return data.filter((x,i)=>i%4===3&&x>50).length;
  }));
  assert.ok(seen.every(x=>x>120),'빈 화면 '+name);
  await page.locator('.panels').screenshot({path:out+'/'+name+'.png'});
 };
 const click=async s=>{await page.click(s);await ready()};
 const pose=k=>page.selectOption('#motion',k);
 const angle=n=>click('[data-yaw="'+n+'"]');
 await ready();
 await page.screenshot({path:out+'/room.png'});
 await shot('hover');
 const zoom=n=>page.locator('#zoom').evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input'))},n);
 await zoom(133);
 await shot('detail');
 await click('#legacy');await shot('previous-detail');await click('#legacy');
 await zoom(100);
 await click('#legacy');await shot('previous-hover');await click('#legacy');
 for(const yaw of [-135,-90,-45,0,45,90,135,180]){
  await page.locator('#yaw').evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input'))},yaw);
  await shot('yaw-'+yaw);
 }
 await pose('rest');
 for(const n of [0,30,90,180]){await angle(n);await shot('rest-'+n)}
 await click('[data-mode=reference]');await angle(0);await shot('reference');
 await click('#legacy');await shot('previous-reference');await click('#legacy');
 assert.equal(await page.inputValue('#motion'),'rest');
 await angle(90);await shot('side');
 await page.selectOption('#frame','heavy');await angle(30);await shot('heavy');
 await click('#props');await pose('hover');await shot('armed');
 await click('[data-mode=frames]');
 await click('#mini');await shot('field');
 await page.locator('#pitch').evaluate(el=>{el.value=28;el.dispatchEvent(new Event('input'))});
 await shot('field-overhead');await click('#home');
 for(const w of ['none','rifle','shield','blades','cannon']){
  await click('[data-weapon='+w+']');
  for(const key of ['hover','accelerate','brake',...w==='none'?[]:['attack'],...w==='cannon'?['beam']:w==='shield'?['block']:[]]){
   await pose(key);await click('#peak');await shot(w+'-'+key);
  }
 }
 await click('#play');
 await page.waitForTimeout(440);
 await click('#play');
 const [d]=await Promise.all([page.waitForEvent('download'),click('#export')]);
 assert.equal(d.suggestedFilename(),'heavy-cannon.glb');
 await page.setViewportSize({width:400,height:840});
 await click('[data-weapon=none]');await shot('mobile');
 await page.screenshot({path:out+'/room-400.png'});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=400));
 await page.goto(page.url()+'?mode=reference&frame=heavy&pose=rest&yaw=0');
 await ready();
 assert.equal(await page.inputValue('#frame'),'heavy');
 assert.equal(await page.inputValue('#motion'),'rest');
 assert.equal(await page.inputValue('#pitch'),'0');
 assert.equal(await page.locator('figcaption').first().textContent(),'레귤루스R15');
 await shot('mobile-reference');
 console.log('Frame comparison PASS');
}finally{await browser.close()}
