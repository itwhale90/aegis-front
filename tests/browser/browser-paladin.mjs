import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

const origin='http://127.0.0.1:4179/';
export async function check(browser){
 const errors=[];
 for(const mobile of [false,true]){
  const viewport=mobile?{width:400,height:860}:{width:1131,height:901};
  const page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile});
  const shot=label=>page.screenshot({path:'test-output/pal-'+viewport.width+'-'+label+'.png'});
  page.setDefaultTimeout(10000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
  try{
   await page.goto(origin+'mech-lineup.html');
   await page.waitForSelector('article canvas');
   assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
   const pixels=()=>page.locator('article canvas').evaluateAll(cs=>cs.map(c=>c.toDataURL()));
   const hover=await pixels();
   assert.ok(hover.length>=4);
   await shot('squad');
   const jump=value=>page.locator('#t').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},value);
   await jump(500);
   const mid=await pixels();
   await jump(1000);await jump(500);
   assert.deepEqual(await pixels(),mid);
   await page.selectOption('#clip','special');
   await page.click('#peak');
   assert.ok((await pixels()).every((value,i)=>value!==hover[i]));
   await page.goto(origin+'mech-check.html?id=10-paladin');
   await page.waitForSelector('figure canvas');
   await page.check('#compact');
   const keys=await page.locator('select option').evaluateAll(options=>options.map(o=>o.value));
   assert.ok(keys.includes('combo'));
   for(const key of keys){
    await page.selectOption('select',key);
    const drawn=await page.locator('canvas').evaluateAll(cs=>cs.filter(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v)).length);
    assert.equal(drawn,8,key);
   }
   await page.goto(origin,{waitUntil:'networkidle'});
   const game=mobile?page.frames().find(f=>f.url().includes('screen=battle')):page.mainFrame();
   const idle=()=>game.waitForFunction(()=>document.body.dataset.busy==='false');
   const snapshot=()=>game.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1')));
   const click=async loc=>{
    const rect=await loc.boundingBox();
    assert.ok(rect,'missing target');
    const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
    if(mobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
   };
   await idle();
   await click(game.locator('#squad [data-select=a8]'));
   await game.waitForFunction(()=>JSON.parse(localStorage.getItem('aegis-front:v1')).selected==='a8');
   await page.waitForTimeout(600);
   await click(game.locator('.cell[data-x="5"][data-y="6"] [data-surface]'));
   await idle();
   const before=await snapshot();
   assert.ok(before.units.a8.comboReady);
   const enemy=game.locator('#board [data-unit=e4] .team-ring');
   await click(enemy);
   await game.waitForSelector('[data-unit=e4] .forecast-badge.hit-hp');
   await shot('forecast');
   assert.match(await game.locator('[data-unit=e4] .forecast-badge.hit-hp').textContent(),/5.*2/);
   await click(enemy);
   await idle();
   const s=await snapshot();
   assert.equal(s.units.e4.hp,2);
   assert.ok(s.units.a8.bladeGuard&&s.units.a8.acted);
   await shot('after');
   console.log('PASS',viewport.width,'lineup, rewind,',keys.length,'clips x8, HP 5→2, guard');
  }catch(e){await shot('error');throw e}finally{await page.close()}
 }
 assert.deepEqual(errors,[]);
}
if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
 const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 try{await check(browser)}finally{await browser.close()}
}
