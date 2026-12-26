import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
const url=process.argv[2] || 'http://127.0.0.1:4386/';
const output='test-output/v6-landscape';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try {
 const portrait={width:390,height:844}, landscape={width:844,height:390};
 const page=await browser.newPage({viewport:portrait,isMobile:true,hasTouch:true});
 const errors=[], commands=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{
  if(m.type()==='error')errors.push(m.text());
  if(m.text().startsWith('V6 ')){commands.push(m.text());console.log(m.text())}
 });
 const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
 assert.equal(response.status(),200);
 const game=page.frameLocator('iframe');
 await game.locator('canvas').waitFor({timeout:30000});
 await game.locator('#status').waitFor({state:'detached',timeout:90000});
 const canvas=game.locator('canvas');
 const screen=async(name,viewport)=>{
  await page.setViewportSize(viewport);
  await page.waitForFunction(()=> {
   const frame=document.querySelector('iframe'), box=frame.getBoundingClientRect();
   return frame.clientWidth===844 && frame.clientHeight===390 &&
    Math.abs(box.width-innerWidth)<1 && Math.abs(box.height-innerHeight)<1;
  });
  const size=await canvas.evaluate(c=>[c.width,c.height]);
  assert.ok(size[0]>size[1],String(size));
  await page.screenshot({path:output+'/'+name+'.png'});
 };
 const tap=async(x,y)=>page.touchscreen.tap(x,y);
 const until=async expected=>{
  await page.waitForEvent('console',{predicate:m=>m.text().startsWith('V6 '+expected+' '),timeout:95000});
 };
 await screen('portrait',portrait);
 const fullscreen=page.getByRole('button',{name:'전체화면'});
 await fullscreen.tap();
 await page.waitForFunction(()=>document.fullscreenElement===document.documentElement);
 await screen('fullscreen',portrait);
 await page.getByRole('button',{name:'화면 복귀'}).tap();
 await page.waitForFunction(()=>!document.fullscreenElement);
 // The portrait transform maps landscape (x,y) to (390-y,x).
 await tap(369,427);
 await page.waitForTimeout(1000);
 await screen('zoom-in',portrait);
 await tap(369,358);
 await page.waitForTimeout(1000);
 await screen('zoom-out',portrait);
 const session=await page.context().newCDPSession(page);
 const touch=(type,...points)=>session.send('Input.dispatchTouchEvent',{
  type,touchPoints:points.map(([x,y],id)=>({x,y,id}))
 });
 // Start on the Fenrir card. A pinch must never select it.
 await touch('touchStart',[22,453]);
 await touch('touchStart',[22,453],[121,436]);
 await touch('touchMove',[22,453],[165,431]);
 await touch('touchMove',[22,453],[240,416]);
 await page.waitForTimeout(900);
 await screen('pinch-out',portrait);
 await touch('touchMove',[22,453],[121,436]);
 await touch('touchEnd');
 await page.waitForTimeout(900);
 await screen('pinch-in',portrait);
 assert.deepEqual(commands,[]);
 await tap(373,544); // 전체 보기
 await page.waitForTimeout(850);
 console.log('FULLSCREEN + ZOOM CHECKED');

 await Promise.all([until('select'),tap(390-368,453)]);
 assert.match(commands.at(-1),/selected=a7/);
 await Promise.all([until('move'),tap(390-147,353)]);
 await screen('landscape',landscape);
 await tap(341,156);
 await page.waitForTimeout(650);
 await screen('aim',portrait);
 await Promise.all([until('act'),tap(390-156,341)]);
 await screen('result',landscape);
 assert.deepEqual(commands.map(c=>c.split(' ')[1]),['select','move','act']);
 assert.deepEqual(errors,[]);
 console.log('V6 LANDSCAPE PASS',url);
} finally {
 await browser.close();
}
