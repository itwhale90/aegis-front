import {pathToFileURL} from 'node:url';
import {mkdirSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {unpack} from '../../tools/foundry/glb.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_PATH?pathToFileURL(process.env.PLAYWRIGHT_PATH).href:'playwright');
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
const dir='test-output/rifle/';
mkdirSync(dir,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1270,height:922}}),errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e)});
 page.on('response',r=>{if(r.status()>=400&&!r.url().includes('favicon'))errors.push(r.url())});
 const ready=async()=>{await page.waitForSelector('#controls:enabled');assert.deepEqual(errors,[])};
 const click=async s=>{await page.click(s);await ready()};
 const slide=(id,v)=>page.locator('#'+id).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},v);
 const shot=async name=>{
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+name);
  await page.screenshot({path:dir+name+'.png'});
 };
 const url=(process.env.BASE_URL??'http://127.0.0.1:4179')+'/tools/foundry/rifle/index.html';
 await page.goto(url);await ready();
 assert.equal(await page.locator('#stages canvas').count(),15);
 await click('#peak');await shot('all');
 for(const angle of [180,225]){
  await click('#views [value="'+angle+'"]');await shot('rear-'+angle);
 }
 for(const [i,id] of ['hover','accelerate','brake','aim','attack','recoil'].entries()){
  await click('#clips [value='+id+']');
  await page.waitForFunction(()=>+document.querySelector('#time').value>10);
  await click('#peak');await click('#views [value="'+[0,90,315,45,270,135][i]+'"]');
  await shot('motion-'+id);
  await slide('time',425);
  const views=await page.locator('#stages canvas').evaluateAll(list=>list.map(c=>{
   const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   let n=0,edge=0;
   for(let i=3;i<a.length;i+=4)if(a[i]){
    const k=i>>2;n++;
    if(k<c.width||k>=c.width*(c.height-1)||!(k%c.width)||k%c.width===c.width-1)edge++;
   }
   return [c.getAttribute('aria-label'),n,edge];
  }));
  assert.ok(views.every(([,n,edge])=>n>2500&&!edge),id+JSON.stringify(views));
 }
 await click('#clips [value=attack]');await click('#peak');await click('#views [value="90"]');
 const canvas=page.locator('.strip[data-frame=standard] canvas[data-rifle=C]');
 const pixels=()=>canvas.evaluate(c=>c.toDataURL());
 const lit=await pixels();await click('#flash');
 assert.notEqual(lit,await pixels());await click('#flash');
 await page.selectOption('#variants','CD');await ready();
 await click('#units [value=standard]');
 await click('#clips [value=hover]');await click('#peak');
 await click('#views [value=top]');await shot('top');
 await click('#focus [value=grip]');await click('#views [value="45"]');await shot('detail');
 await click('#focus [value=field]');await shot('field');
 await click('#reset');await click('#spin');
 await page.waitForFunction(()=>+document.querySelector('#yaw').value>40);await click('#spin');
 const [file]=await Promise.all([page.waitForEvent('download'),page.click('footer a')]);await file.saveAs(dir+'support.glb');
 assert.ok(unpack(readFileSync(dir+'support.glb')).animations.some(c=>c.name==='attack'));
 await page.goto(url+'?compare=hybrid&clip=attack&yaw=65');await ready();
 assert.equal(await page.locator('canvas[data-rifle=hybrid]').count(),3);
 await click('#peak');await shot('hybrid');
 await slide('time',115);await shot('hybrid-raise');
 await slide('time',850);await shot('hybrid-return');
 await page.setViewportSize({width:400,height:852});await page.goto(url);await ready();
 await click('#peak');await shot('mobile');assert.equal(await page.locator('#stages canvas').count(),6);
 await page.selectOption('#variants','all');await ready();await shot('mobile-all');
 await click('#units [value=heavy]');await click('#clips [value=attack]');await click('#peak');await shot('mobile-attack');
 assert.deepEqual(errors,[]);console.log('Rifle · 15 models, 6 actions, inspection, mobile, GLB OK');
}finally{await browser.close()}
