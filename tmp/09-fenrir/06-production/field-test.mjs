import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {trialBattle} from '../../../core/battle/field-trial.mjs';
import {factoryBattle} from '../../../core/maps/stages.mjs';
import {apply,shot,undoMove} from '../../../core/battle/rules.mjs';
import {weaponRange} from '../../../core/battle/planning.mjs';
import {roster} from '../../../core/battle/roster.mjs';

const meta=JSON.parse(readFileSync(new URL('../mech.json',import.meta.url)));
const baseline=factoryBattle();
const {state:s,destination,target,retry}=trialBattle(meta);
assert.deepEqual(factoryBattle(),baseline);
assert.equal(roster.some(u=>u.id===meta.id),false);
assert.equal(Object.values(s.units).filter(u=>u.team==='ally').length,7);
assert.equal(new Set(Object.values(s.units).map(u=>u.x+','+u.y)).size,15);
assert.equal(weaponRange(s,'trial').length,4);
assert.equal(shot(s,'trial',target),null);
const after=apply(s,{type:'move',id:'trial',...destination}).state;
assert.deepEqual(undoMove(after,'trial').state.units.trial,s.units.trial);
for(const board of [after,retry()]){
 const u=board.units.trial;
 if(!u.moved)Object.assign(u,destination);
 const hit=shot(board,'trial',target);
 const attack={type:'attack',id:'trial',target};
 const {state,events}=apply(board,attack);
 assert.equal(events[0].kind,'melee');
 assert.equal(hit.damage,u.moved?2:3);
 assert.equal(state.units[target].hp,board.units[target].hp-hit.damage);
 assert.equal(state.units[target].slow,1);
 assert.equal(apply(state,attack).events.length,0);
}
console.log('Formation, melee range, undo, damage and slow passed');

export async function check(browser){
 const page=await browser.newPage({viewport:{width:1360,height:826}});
 page.setDefaultTimeout(7500);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
 const $=selector=>page.locator(selector);
 const save=()=>page.evaluate(()=>localStorage.getItem('aegis-front:v1'));
 const root='http://127.0.0.1:4179/';
 const visit=async()=>{
  await page.goto(root+'?field=trial&draft=09-fenrir');
  await page.waitForFunction(()=>document.querySelectorAll('#squad [data-select]').length===7&&
   document.querySelectorAll('#board [data-package] canvas').length===2);
 };
 const clickTile=async(x,y)=>{
  const p=await $('.cell[data-x="'+x+'"][data-y="'+y+'"] [data-surface]').evaluate(e=>{
   const {x,y}=new DOMPoint(40,40).matrixTransform(e.getScreenCTM());
   return {x,y};
  });
  await page.mouse.click(p.x,p.y);
 };
 const scan=async name=>page.screenshot({path:'test-output/fen-field-'+name+'.png'});
 const demo=$('#trial-demo');
 const hp='[data-unit=e4] .unit-readout [role=img]';
 const done=async()=>{
  await $('[data-select=trial].spent').waitFor();
  assert.equal(await $(hp).getAttribute('aria-label'),'HP 3/5');
  assert.equal(await $('[data-unit=trial] canvas').getAttribute('data-motion'),'hover');
  assert.equal(await $('[data-claw-trail]').count(),0);
 };
 try{
  await page.goto(root);
  await $('#board canvas').first().waitFor();
  assert.equal(await $('#squad [data-select]').count(),6);
  const before=await save();
  await visit();
  await scan('formation');
  await $('#squad [data-role-unit=trial]').click();
  assert.match(await $('#regulus-info').innerText(),/고정 타격/);
  await $('#close-regulus').click();
  await demo.click();
  await $('[data-unit=trial] canvas[data-motion=boost]').waitFor({state:'attached'});
  await page.waitForTimeout(160);await scan('boost');
  await page.waitForFunction(()=>document.querySelector('[data-claw-trail]'));
  assert.equal(await $('[data-unit=trial] canvas').getAttribute('data-motion'),'rend');
  await scan('rend-hit');
  await done();
  await demo.click();
  await demo.click();
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!document.querySelector('#trial-demo').disabled);
  assert.equal(await $(hp).getAttribute('aria-label'),'HP 5/5');
  await visit();
  await clickTile(7,6);
  await page.waitForTimeout(730);
  await clickTile(8,6);
  await $('[data-unit=e4] [data-after="3"]').waitFor({state:'attached'});
  await clickTile(8,6);
  await done();
  await page.setViewportSize({width:400,height:820});
  await visit();
  await scan('400');
  await page.keyboard.press('q');await page.waitForTimeout(550);
  await demo.click();
  await done();
  assert.equal(await save(),before);
  assert.deepEqual(errors,[]);
  console.log('Trial, cancel, manual move / attack, rotated 400px and save isolation passed');
 }finally{await page.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href&&process.env.PLAYWRIGHT_PATH){
 const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 try{await check(browser)}finally{await browser.close()}
}
