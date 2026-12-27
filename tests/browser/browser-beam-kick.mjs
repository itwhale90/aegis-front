import {pathToFileURL} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {initial} from '../../core/maps/stages.mjs';
import {apply} from '../../core/battle/rules.mjs';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
const browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:1440,height:1080}}),errors=[];
page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));await mkdir('test-output',{recursive:true});
await page.addInitScript(()=>{const s=sessionStorage.getItem('kick-fixture');if(s){sessionStorage.removeItem('kick-fixture');localStorage.setItem('aegis-front:v1',s);}localStorage.setItem('aegis-front:audio:v1',JSON.stringify({version:1,muted:true,volume:.35}));});
const idle=()=>page.waitForFunction(()=>document.body.dataset.busy==='false');
const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:v1')));
function fixture(dir='E',{size=56,weak=false,blocked=false,empty=false}={}){
 const s=initial();s.autoApproach=false;s.selected='a4';Object.assign(s.units.a4,{x:7,y:4,moved:weak,charged:!weak});
 for(const [id,x,y] of [['a1',6,3],['a2',6,5],['a3',9,5]])Object.assign(s.units[id],{x,y,acted:true});
 const [x,y]={E:[9,4],W:[5,4],N:[7,2],S:[7,6]}[dir];Object.assign(s.units.e3,{x,y});
 let target='e3';if(blocked){Object.assign(s.units.e3,{x:1,y:7});Object.assign(s.units.e2,{x,y,guarding:true});target='e2';}
 if(empty){Object.assign(s.units.e3,{x:1,y:7});Object.assign(s.units.e1,{x:11,y:8});target=null;}
 s.draft={camera:{space:'padded',cellSize:size,left:7.5*size,top:4.5*size}};
 return {s,dir,target,expected:apply(s,{id:'a4',type:'beam',dir}).state};
}
async function load(f,reduced=false){await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});await page.evaluate(s=>sessionStorage.setItem('kick-fixture',JSON.stringify(s)),f.s);await page.reload();await idle();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));}
async function arm(f){
 const u=f.target?f.s.units[f.target]:f.s.units.a4;await page.locator(`.cell[data-x="${u.x}"][data-y="${u.y}"]`).click();await idle();
}
async function observe(){await page.evaluate(()=>{
 const root=document.getElementById('board'),viewport=document.getElementById('map-viewport');window.kickSamples=[];window.kickStarts=0;
 const box=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height];};
 const matrix=e=>{const m=e.getScreenCTM();return [m.a,m.b,m.c,m.d,m.e,m.f];};
 const read=()=>({camera:[viewport.scrollLeft,viewport.scrollTop,viewport.scrollWidth,viewport.scrollHeight],board:box(root),mini:box(document.getElementById('minimap')),frame:['x','y','width','height'].map(k=>Number(document.getElementById('minimap-view').getAttribute(k))),header:box(document.querySelector('header')),turn:box(document.getElementById('turn')),guide:matrix(root.querySelector('.tactical-guides')),hud:matrix(root.querySelector('[data-unit="a1"] .unit-label')),art:matrix(root.querySelector('.board-world'))});
 window.kickBase=null;window.kickWatch?.disconnect();window.kickWatch=new MutationObserver(records=>{
  if(!window.kickBase&&document.getElementById('fx').dataset.stage==='charge')window.kickBase=read();
  if(records.some(r=>r.attributeName==='data-beam-kick')&&root.dataset.beamKick){
   window.kickStarts++;const sample=()=>{if(!root.dataset.beamKick)return;window.kickSamples.push(read());requestAnimationFrame(sample);};requestAnimationFrame(sample);
  }
 });window.kickWatch.observe(document.body,{attributes:true,subtree:true,attributeFilter:['data-stage','data-beam-kick']});
});}
async function fire(f){await page.locator('[data-context-mode="beam"]').click();if(!f.target){const [dx,dy]={E:[1,0],W:[-1,0],N:[0,-1],S:[0,1]}[f.dir];await page.locator(`.cell[data-x="${7+dx}"][data-y="${4+dy}"]`).click();}}
const same=(a,b,message)=>{assert.equal(a.length,b.length);a.forEach((x,i)=>assert.ok(Math.abs(x-b[i])<.06,`${message}: ${JSON.stringify({a,b})}`));};
try{
 await page.goto('http://127.0.0.1:4179');await idle();
 const edgeStart=fixture('E',{size:88}),edgeEnd=fixture('W',{size:88});
 Object.assign(edgeStart.s.units.a4,{x:1,y:1});Object.assign(edgeStart.s.units.e3,{x:3,y:1});Object.assign(edgeStart.s.draft.camera,{left:0,top:0});edgeStart.expected=apply(edgeStart.s,{id:'a4',type:'beam',dir:'E'}).state;
 Object.assign(edgeEnd.s.units.a4,{x:10,y:7});Object.assign(edgeEnd.s.units.e3,{x:8,y:7});Object.assign(edgeEnd.s.draft.camera,{left:12*88,top:9*88});edgeEnd.expected=apply(edgeEnd.s,{id:'a4',type:'beam',dir:'W'}).state;
 const cases=[['east',fixture()],['west',fixture('W')],['north',fixture('N')],['south',fixture('S')],['zoom-out',fixture('E',{size:16})],['zoom-in',fixture('E',{size:88})],['camera-start',edgeStart],['camera-end',edgeEnd],['blocked',fixture('E',{blocked:true})],['empty',fixture('E',{empty:true})],['mobile',fixture()],['weak',fixture('E',{weak:true})],['reduced',fixture()]];
 for(const [name,f] of cases){
  await page.setViewportSize({width:name==='mobile'?390:1440,height:name==='mobile'?836:1080});await load(f,name==='reduced');await arm(f);const cameraBefore=(await state()).draft.camera;await observe();await fire(f);await idle();
  const info=await page.evaluate(()=>({samples:window.kickSamples,base:window.kickBase,starts:window.kickStarts})),n=await state();
  for(const [id,u] of Object.entries(f.expected.units)){assert.equal(n.units[id].hp,u.hp);assert.equal(n.units[id].shieldHp,u.shieldHp);}
  if(['weak','reduced'].includes(name)){assert.equal(info.starts,0);}else{
   assert.equal(info.starts,1);assert.ok(info.samples.length>=2,JSON.stringify(info));
   const [dx,dy]={E:[1,0],W:[-1,0],N:[0,-1],S:[0,1]}[f.dir];let max=0,forward=0;
   for(const sample of info.samples){
    for(const key of ['camera','board','mini','frame','header','turn','guide','hud'])same(sample[key],info.base[key],`${name} ${key}`);
    const x=sample.art[4]-info.base.art[4],y=sample.art[5]-info.base.art[5];max=Math.max(max,Math.hypot(x,y));forward=Math.max(forward,x*dx+y*dy);assert.ok(Math.abs(x*dy-y*dx)<.06);
   }assert.ok(max<=2.46&&forward>.5,JSON.stringify({name,max,forward}));console.log(`PASS ${name}: ${info.samples.length} frames, max ${max.toFixed(2)}px, camera/UI/minimap/HUD/aim lines fixed`);
  }
  assert.equal(await page.locator('#board').getAttribute('data-beam-kick'),null);assert.equal(await page.locator('.board-world').evaluate(e=>getComputedStyle(e).transform),'none');
  const actualCamera=(await state()).draft.camera;same([actualCamera.left,actualCamera.top],[cameraBefore.left,cameraBefore.top],name+' saved camera');
  if(['weak','reduced'].includes(name))console.log('PASS '+name+': recoil skipped, identical damage and camera');
 }
 await page.setViewportSize({width:1440,height:1080});
 await load(fixture());await arm(fixture());await fire(fixture());await page.waitForFunction(()=>document.getElementById('board').dataset.beamKick);await page.screenshot({path:'test-output/beam-kick-battle.png',fullPage:true});await idle();
 const f=fixture();f.s.units.a1.acted=false;await load(f);await arm(f);await fire(f);await page.waitForFunction(()=>document.getElementById('board').dataset.beamKick);
 const ally=await page.locator('.cell[data-x="6"][data-y="3"]').boundingBox();await page.mouse.click(ally.x+ally.width/2,ally.y+ally.height/2);await idle();assert.equal((await state()).selected,'a1');assert.equal((await state()).units.e3.hp,3);assert.equal(await page.locator('#board').getAttribute('data-beam-kick'),null);
 console.log('PASS real ally click during recoil preserves selection and damage; redraw cancels all motion layers');
 await load(f);await arm(f);await fire(f);await page.waitForFunction(()=>document.getElementById('board').dataset.beamKick);
 const mini=await page.locator('#minimap').boundingBox();await page.mouse.move(mini.x+mini.width*.6,mini.y+mini.height*.55);await page.mouse.down();await page.mouse.move(mini.x+mini.width*.75,mini.y+mini.height*.65,{steps:3});await page.mouse.up();const moved=(await state()).draft.camera;await idle();assert.deepEqual((await state()).draft.camera,moved);assert.equal((await state()).units.e3.hp,3);
 console.log('PASS minimap drag during recoil is intentional camera movement only, with no residual offset or extra attack');
 await load(f);await arm(f);await fire(f);await page.waitForFunction(()=>document.getElementById('board').dataset.beamKick);await page.emulateMedia({reducedMotion:'reduce'});await idle();assert.equal(await page.locator('#board').getAttribute('data-beam-kick'),null);assert.equal((await state()).units.e3.hp,3);
 console.log('PASS enabling reduced motion mid-shot cancels recoil without changing result');
 await page.emulateMedia({reducedMotion:'no-preference'});await page.goto('http://127.0.0.1:4179/walk-preview.html');
 await page.getByRole('button',{name:'고출력 빔 재생',exact:true}).click();await page.waitForFunction(()=>!!document.querySelector('[data-beam-kick]'));await page.screenshot({path:'test-output/beam-kick-studio.png',fullPage:true});await page.waitForFunction(()=>!document.querySelector('[data-beam-kick]'));await page.getByRole('button',{name:'고출력 빔 재생',exact:true}).waitFor({state:'visible'});await page.waitForTimeout(400);
 await page.locator('#beam-recoil').click();await page.getByRole('button',{name:'고출력 빔 재생',exact:true}).click();await page.waitForTimeout(400);assert.equal(await page.locator('[data-beam-kick]').count(),0);
 await page.waitForTimeout(350);await page.locator('#beam-recoil').click();await page.getByRole('button',{name:'기동 빔 재생',exact:true}).click();await page.waitForTimeout(400);assert.equal(await page.locator('[data-beam-kick]').count(),0);
 await page.waitForTimeout(350);
 const timings=await page.evaluate(async()=>{
  const {playEffect}=await import('/web/src/effects/effects.mjs'),{initial}=await import('/core/maps/stages.mjs'),{icon}=await import('/web/src/mechs/sprites.mjs');
  const card=document.querySelector('.studio-card:last-child'),actors=card.querySelector('.studio-actors'),host=card.querySelector('.studio-effects'),root=actors.ownerSVGElement,s=initial();
  Object.assign(s.units.a4,{x:1,y:0,charged:true,moved:false});Object.assign(s.units.e3,{x:3,y:0});
  const event={id:'a4',kind:'beam',dir:'E',from:{x:1,y:0},cells:[{x:2,y:0},{x:3,y:0},{x:4,y:0}],hits:[{id:'e3',damage:3}],stop:null};
  const result={};for(const recoil of [false,true]){const samples=[];for(let run=0;run<3;run++){
   actors.innerHTML=['a4','e3'].map(id=>{const u=s.units[id];return `<g data-unit="${id}" transform="translate(${u.x*80+40} 37)">${icon(u,[],null,'E','boost')}</g>`;}).join('');
   const raw=JSON.stringify(s),start=performance.now();await playEffect(event,s,{actors,host,worldRoot:root,recoil,allowMotion:true,viewBox:'0 -24 400 140'});samples.push(performance.now()-start);if(JSON.stringify(s)!==raw)throw Error('Presentation mutated battle');
  }result[recoil?'on':'off']=Math.round(samples.reduce((a,b)=>a+b)/samples.length);}return result;
 });assert.ok(timings.on<timings.off+60,JSON.stringify(timings));await writeFile('test-output/beam-kick-timings.json',JSON.stringify(timings));console.log('PASS same-fixture 3-run mean duration, recoil off/on ms',timings);
 assert.deepEqual(errors,[]);console.log('PASS comparison studio strong-only recoil and on/off controls, no browser errors');
}catch(e){console.log('BROWSER ERRORS',errors);await page.screenshot({path:'test-output/beam-kick-failure.png',fullPage:true});throw e;}finally{await browser.close();}
