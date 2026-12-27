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
    const ring=document.querySelector('#board [data-unit=a6] .team-ring').getBoundingClientRect();
    return [ring.x+ring.width/2,ring.y+ring.height/2];
   });
   assert.ok(Math.hypot(px-cx,py-cy)<1,'Regulus must stay over its saved tile');
   const s=await snapshot();
   assert.deepEqual([s.units.a6.x,s.units.a6.y,s.units.a6.acted],[x,y,false]);
  };
  await page.goto('http://127.0.0.1:4179/',{waitUntil:'networkidle'});
  await idle();
  // Exercise an existing unit node across a push and a new game.
  await page.evaluate(async()=>{
   const {playEffect}=await import('/web/src/effects/effects.mjs');
   const {boardProjection}=await import('/web/src/camera/board-projection.mjs');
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
  await page.setViewportSize({width:716,height:901});
  await page.click('#open-game-menu');
  await page.click('#factory-stage');
  await click(4,7);
  await page.locator('#context-menu').waitFor({state:'visible'});
  // Simulate the conflicting computed transform observed on the live unit.
  // Keep it active across camera updates to test the rendered footprint.
  await page.evaluate(async()=>{
   const unit=document.querySelector('#board [data-unit=a6]');
   const pose={transform:'translate(1301.43px,452.898px)'};
   await unit.animate([pose,pose],{duration:1,fill:'forwards'}).finished;
  });
  await centered(4,7);
  await page.mouse.move(355,390);
  await page.mouse.down({button:'right'});
  await page.mouse.move(450,390,{steps:6});
  await page.mouse.up({button:'right'});
  await page.waitForTimeout(800);
  assert.notEqual(await page.locator('#board').getAttribute('data-rotation'),'0');
  await centered(4,7);
  await page.mouse.wheel(0,-120);
  await page.waitForTimeout(600);
  await centered(4,7);
  await page.reload({waitUntil:'networkidle'});
  await centered(4,7);
  // The optional cinematic layer must leave both tactical results and tile transforms intact.
  let result;
  for(const style of ['full','normal','simple']){
   await page.click('#open-game-menu');
   await page.selectOption('#combat-style',style);
   await page.click('#factory-stage');
   await idle();
   await page.waitForTimeout(450);
   await page.click('#enemy-ranges');
   await page.locator('#squad [data-select=a6] .squad-risk.lethal').waitFor();
   await page.click('#enemy-ranges');
   await page.evaluate(()=>{
    window.techniques=[];
    window.monitor=new MutationObserver(records=>{
     for(const row of records)for(const node of row.addedNodes){
      if(node.dataset?.technique)window.techniques.push(node.dataset.technique);
     }
    });
    window.monitor.observe(document.querySelector('#fx'),{childList:true,subtree:true});
   });
   await click(10,6);
   await idle();
   await click(11,6);
   await click(11,6);
   await idle();
   const s=await snapshot();
   assert.ok(s.units.a6.acted);
   assert.equal(s.units.e1.hp,0);
   result??=s.units;
   assert.deepEqual(s.units,result);
   const techniques=await page.evaluate(()=>{window.monitor.disconnect();return window.techniques;});
   assert.equal(techniques.includes('lance'),style==='full');
   assert.equal(await page.locator('#fx [data-technique]').count(),0);
  }
  await page.reload({waitUntil:'networkidle'});
  assert.equal(await page.inputValue('#combat-style'),'simple');

  // A class badge must open details without changing selection or consuming an aim.
  const before=await snapshot();
  await page.click('#squad [data-role-unit=a1]');
  assert.match(await page.innerText('#regulus-info'),/차폐 장갑/);
  await page.click('#close-regulus');
  assert.deepEqual((await snapshot()).units,before.units);
  assert.equal((await snapshot()).selected,before.selected);

  // Use the editor test slot. With the same aim tile, move the shooter one
  // tile back to cross the sniper threshold at the intervening shield.
  await page.evaluate(async()=>{
   const {template,DRAFT}=await import('/core/maps/map-design.mjs');
   const d=template();
   d.tiles.forEach(r=>r.fill('floor'));
   d.heights.forEach(r=>r.fill(0));
   d.positions={
    a1:{type:'sniper',x:3,y:5,team:'ally'},
    e1:{type:'shield',x:6,y:5,team:'enemy'},
    e2:{type:'line',x:7,y:5,team:'enemy'}
   };
   sessionStorage.setItem(DRAFT,JSON.stringify(d));
  });
  for(const [x,after] of [[3,6],[2,5]]){
   await page.goto('http://127.0.0.1:4179/?field=test',{waitUntil:'networkidle'});
   await idle();
   if(x!==3){
    await click(x,5);
    await page.waitForTimeout(700);
   }
   await click(7,5);
   const predicted=page.locator('[data-unit=e1] .forecast-badge.hit-hp');
   assert.equal(await predicted.textContent(),'◆2→0 HP 6→'+after);
   assert.match(await page.textContent('[data-unit=e2] .forecast-badge'),/보호/);
   await page.click('#board [data-role-unit=e1]');
   assert.match(await page.innerText('#regulus-info'),/적 아이기스/);
   await page.click('#close-regulus');
   assert.ok(await predicted.isVisible());
   await click(7,5);
   await idle();
   const meter=id=>page.getAttribute('[data-unit='+id+'] [aria-label^=HP]','aria-label');
   assert.equal(await meter('e1'),'HP '+after+'/6 · 쉴드 0/2');
   assert.equal(await meter('e2'),'HP 6/6');
  }
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 try{await check(browser);}finally{await browser.close();}
}
