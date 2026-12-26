import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
const {chromium}=await import(process.env.PLAYWRIGHT_PATH?pathToFileURL(process.env.PLAYWRIGHT_PATH).href:'playwright');
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
const path='test-output/finish/';
mkdirSync(path,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1133,height:901},reducedMotion:'reduce'});
 page.setDefaultTimeout(9000);
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,600))}});
 const draw=()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
 const shot=async name=>{await draw();await page.screenshot({path:path+name+'.png',fullPage:true})};
 const range=async (s,v)=>{await page.locator(s).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},v);await draw()};
 const read=async()=>{await draw();return page.evaluate(()=>document.querySelector('#rig').toDataURL())};
 const count=async()=>{await draw();return page.evaluate(()=>{
  const c=document.querySelector('#rig'),p=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  const sides=[0,0];
  for(let i=0;i<p.length;i+=4)if(p[i]===0&&p[i+1]===255&&p[i+2]===5)sides[Number((i/4)%c.width>=c.width/2)]++;
  return sides;
 })};
 const load=async id=>{
  await page.goto('http://127.0.0.1:4179/mech-viewer.html?id='+id+'#main');
  await page.waitForSelector('#loading',{state:'hidden'});await range('#yaw',0);
 };
 const select=(k,v)=>page.selectOption('#finish-'+k,v);
 const click=k=>page.click('#finish-'+k);
 await load('05-regulus');
 await range('#yaw',35);await shot('angle');await range('#yaw',0);
 const original=await read();
 await shot('original');
 await click('toggle');await click('emblems');await shot('edit');
 await page.click('#frames button[value=card]');await range('#yaw',0);await shot('close');
 await page.click('#frames button[value=full]');await range('#yaw',0);
 await select('side','L');await range('#finish-mark-color','#00ff05');
 const [l,r]=await count();console.log('R15 L',l,r);
 assert.ok(l>0&&r===0);
 await select('side','R');await select('mark','star');
 await range('#finish-rotation',41);await range('#finish-scale',1.2);
 await click('paint');await select('palette','1');await shot('navy');
 const navy=await read();assert.ok(navy!==original);
 await click('compare');assert.ok(await read()===original);
 await click('compare');assert.ok(await read()===navy);
 await click('save');await page.reload();await page.waitForSelector('#loading',{state:'hidden'});await range('#yaw',0);
 assert.ok(await read()===navy);
 await click('toggle');await click('reset');assert.ok(await read()===original);
 await select('palette','1');await shot('fleet');await click('reset');
 await click('save');await click('emblems');
 const symbol=await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
  const ctx=canvas.getContext('2d');
  ctx.fillRect(3,3,10,26);ctx.fillRect(13,19,16,10);
  return canvas.toDataURL().split(',')[1];
 });
 await page.setInputFiles('#finish-file',{name:'sample.png',mimeType:'image/png',buffer:Buffer.from(symbol,'base64')});
 await page.waitForFunction(()=>document.querySelector('#finish-mark').value==='custom');
 const custom=await read();assert.ok(custom!==original);
 await click('save');await page.reload();await page.waitForSelector('#loading',{state:'hidden'});await range('#yaw',0);
 assert.ok(await read()===custom);
 await click('toggle');await click('emblems');await click('reset');await click('save');
 await range('#finish-mark-color','#00ff05');
 for(const yaw of [0,45,90,135,180,-135,-90,-45]){
  await range('#yaw',yaw);
  const pixels=(await count()).reduce((a,b)=>a+b);
  if(Math.abs(yaw)<=45)assert.ok(pixels>0);
  if(yaw===180)assert.equal(pixels,0);
 }
 await click('reset');await range('#yaw',0);
 await page.setViewportSize({width:400,height:850});await shot('mobile');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.setViewportSize({width:844,height:390});await shot('wide');
 await page.setViewportSize({width:1133,height:901});
 await click('toggle');
 for(const value of await page.locator('#motion option').evaluateAll(els=>els.map(el=>el.value))){
  await page.selectOption('#motion',value);await range('#seek',400);
  await draw();await page.locator('#rig').screenshot({path:path+value+'.png'});
 }
 await page.goto('about:blank');
 for(const id of ['05-regulus','09-fenrir','10-paladin','18-rampart','37-flint','38-crag','39-swift','40-spire']){
  await load(id);await click('toggle');await click('emblems');
  await select('mark','feather');await range('#finish-mark-color','#00ff05');
  const sides=await count();console.log(id,sides);
  await page.locator('#rig').screenshot({path:path+id+'.png'});
  if(id==='38-crag'){
   // The shield occludes the right shoulder head-on. Isolate its paint
   // and verify that it becomes visible from the side.
   await select('side','L');await select('mark','none');
   await range('#yaw',60);
   sides[1]=(await count()).reduce((a,b)=>a+b);
   console.log('Crag flank',sides[1]);
   await page.locator('#rig').screenshot({path:path+'flank.png'});
   await select('side','both');
  }
  if(sides.some(n=>!n))errors.push(id+' missing mark');
  await select('mark','none');assert.deepEqual(await count(),[0,0]);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
