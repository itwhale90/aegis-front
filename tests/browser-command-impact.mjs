import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

export async function check(browser){
 const context=await browser.newContext({viewport:{width:1131,height:901}});
 try{
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',dialog=>dialog.accept());
  page.setDefaultTimeout(6000);
  const idle=()=>page.waitForFunction(()=>document.body.dataset.busy==='false');
  const snapshot=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1')));
  const cell=(x,y)=>page.locator('.cell[data-x="'+x+'"][data-y="'+y+'"] [data-surface]');
  const position=async(x,y)=>{
   const box=await cell(x,y).boundingBox();
   return [box.x+box.width/2,box.y+box.height/2];
  };
  const click=async(x,y)=>page.mouse.click(...await position(x,y));
  const centered=async(x,y)=>{
   const [cx,cy]=await position(x,y);
   const [px,py]=await page.evaluate(()=>{
    const m=document.querySelector('[data-unit=a6]').getScreenCTM();
    return [m.e,m.f];
   });
   assert.ok(Math.hypot(px-cx,py-cy)<1,'Regulus must stay over its saved tile');
   const s=await snapshot();
   assert.deepEqual([s.units.a6.x,s.units.a6.y,s.units.a6.acted],[x,y,false]);
  };
  await page.goto('http://127.0.0.1:4179/',{waitUntil:'networkidle'});
  await idle();
  // Exercise an existing unit node across a push and a new game.
  await page.evaluate(async()=>{
   const {playEffect}=await import('/src/effects/effects.mjs');
   const {boardProjection}=await import('/src/camera/board-projection.mjs');
   const s=JSON.parse(localStorage.getItem('aegis-front:v1'));
   await playEffect({kind:'bash',id:'e4',targetId:'a6',damage:1,from:s.units.e4,to:s.units.a6,
    pushTo:{x:3,y:7}},s,{projection:boardProjection(s,'angled')});
  });
  await page.click('#open-game-menu');
  await page.click('#factory-stage');
  await centered(4,7);
  await click(5,6);
  await click(5,6);
  await click(6,6);
  await page.mouse.move(540,370);
  await page.mouse.down({button:'right'});
  await page.mouse.move(722,370,{steps:6});
  await page.mouse.up({button:'right'});
  await page.waitForTimeout(840);
  await centered(6,6);
  await page.reload({waitUntil:'networkidle'});
  await centered(6,6);
  await page.mouse.click(500,470,{button:'right'});
  await centered(4,7);
  await page.click('#open-game-menu');
  await page.click('#factory-stage');
  await click(5,6);
  await page.waitForTimeout(700);
  await click(5,6);
  assert.equal((await snapshot()).units.a6.acted,true);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 try{await check(browser);}finally{await browser.close();}
}
