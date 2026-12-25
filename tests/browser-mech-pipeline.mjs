import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {check as checkFenrir} from './browser-fenrir-codex.mjs';
import {check as checkBattle} from './browser-command-impact.mjs';

export async function check(browser){
 await checkFenrir(browser);
 const page=await browser.newPage({viewport:{width:1000,height:790}});
 const errors=[];
 page.on('response',res=>{if(res.status()>=400&&res.url().includes('/mechs/'))errors.push(res.url())});
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 page.setDefaultTimeout(9000);
 const visit=path=>page.goto('http://127.0.0.1:4179/'+path);
 const shot=name=>page.screenshot({path:'test-output/'+name+'.png'});
 try{
  await visit('mech-viewer.html?id=05-regulus#final');
  await page.waitForSelector('#rig:visible');
  await page.waitForSelector('fieldset:enabled');
  await page.waitForFunction(()=>document.querySelector('#picture').naturalWidth>0);
  await shot('mech-final');
  await page.click('#check');
  await page.waitForSelector('figure canvas');
  await page.selectOption('select','rush');
  await shot('mech-check');
  await page.setViewportSize({width:400,height:825});
  await page.check('#compact');
  for(const id of ['hover','boost','thrust','rush','hit','down']){
   await page.selectOption('select',id);
   const marks=await page.locator('figure canvas').evaluateAll(cs=>cs.map(c=>{
    const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    return pixels.some((b,i)=>i%4===3&&b);
   }));
   assert.equal(marks.filter(Boolean).length,8);
  }
  await page.selectOption('select','thrust');await page.check('#fx');await shot('mech-400');
  await page.click('#play');await page.waitForFunction(()=>document.querySelector('[type=range]').value!=='440');
  await page.click('#play');await page.click('#peak');
  await page.setViewportSize({width:825,height:400});
  await page.selectOption('select','boost');
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
  await shot('mech-wide');
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
  if(process.env.CHECK_DRAFT){
   await visit('mech-check.html?test='+process.env.CHECK_DRAFT);
   await page.waitForSelector('figure canvas');
   await page.selectOption('select','attack');await shot('mech-blockout');
  }
  await page.setViewportSize({width:1050,height:790});
  await visit('map-editor.html');await page.click('[data-tab=units]');
  await page.getByText('추가·교체',{exact:true}).click();
  await page.locator('#tools button').filter({hasText:'레귤루스'}).click();
  const cell=name=>page.locator('#board button').and(page.locator('[title*="'+name+'"]')).first();
  await cell('아군 워든').click();
  await page.getByText('이동',{exact:true}).click();
  await cell('아군 레귤루스').click();await cell('아군 스트라이더').click();
  await page.fill('#name','QA 교환');await page.click('#save');
  await page.reload();await page.click('#load');await page.getByText('QA 교환',{exact:true}).click();
  await shot('mech-editor');
  await page.click('#play');
  await page.waitForSelector('#board [data-package] canvas');
  await page.waitForSelector('#board [data-mech=scout] canvas');
  await shot('mech-battle');
  await page.locator('#squad [data-face=package] + .class-badge').first().click();
  assert.match(await page.innerText('#regulus-info'),/돌진 가속/);
  await page.click('#close-regulus');
  await page.locator('#squad [data-face=scout] + .class-badge').first().click();
  assert.match(await page.innerText('#regulus-info'),/도약 유격/);
  assert.deepEqual(errors,[]);
 }finally{await page.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 try{await check(browser);await checkBattle(browser);console.log('Browser checks passed')}finally{await browser.close()}
}
