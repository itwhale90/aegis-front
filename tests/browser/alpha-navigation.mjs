import './chromium-cache.mjs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('test-output',{recursive:true});
const {chromium}=await import(process.env.PLAYWRIGHT_PATH?pathToFileURL(process.env.PLAYWRIGHT_PATH).href:'playwright');
const b=await chromium.launch({args:['--enable-gpu','--use-angle=d3d11']});
try{
const p=await b.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
p.on('console',m=>{if(m.type()==='error'||m.text().includes('ALPHA '))console.log(m.text().slice(0,155))});
const pause=n=>p.waitForTimeout(n), shot=async name=>{await pause(850);await p.screenshot({path:'test-output/nav'+name+'.png'})};
const commands=[],errors=[];
p.on('pageerror',e=>errors.push(e.message));
p.on('console',m=>{
 if(m.type()==='error')errors.push(m.text());
 if(m.text().startsWith('ALPHA '))commands.push(m.text().split(' ')[1]);
});
await p.goto(process.argv[2]||'http://127.0.0.1:4392/');const f=p.frameLocator('iframe');await f.locator('canvas').waitFor();await f.locator('#status').waitFor({state:'detached',timeout:80000});
await pause(1800);
const tap=async(x,y)=>{await p.touchscreen.tap(x,y);await pause(600)};
await tap(175,272);
const waitFor=op=>p.waitForEvent('console',{predicate:m=>m.text().startsWith('ALPHA '+op+' '),timeout:40000});
await Promise.all([waitFor('deploy'),tap(679,343)]);await pause(1600);await shot('field');
const c=await p.context().newCDPSession(p);
const send=(type,...touchPoints)=>c.send('Input.dispatchTouchEvent',{type,touchPoints});
await send('touchStart',{x:420,y:202});for(let i=1;i<=7;i++){await send('touchMove',{x:420+i*13,y:202});await pause(50)}await send('touchEnd');await shot('drag');
await send('touchStart',{x:345,y:205},{x:485,y:205});
for(let i=1;i<=7;i++){await send('touchMove',{x:345-i*6,y:205-i*11},{x:485+i*6,y:205+i*11});await pause(75)}
await send('touchEnd');await shot('pinch');
await tap(530,22);await pause(900);
await send('touchStart',{x:350,y:159});await pause(1200);await send('touchEnd');await shot('inspect');
await tap(483,259);
await tap(193,54);
await shot('danger');
await tap(193,54);
await tap(282,129);
await shot('preview');
await tap(492,362);
assert.deepEqual(commands,['deploy']);
const shieldState=async()=>f.locator('canvas').evaluate(()=>{
 const {raw}=JSON.parse(window.readAlpha());
 const {x,y,acted}=raw.units.a1;
 return [raw.selected,x,y,acted,raw.pendingMove?.id??null];
});
const initial=await shieldState();
assert.deepEqual(initial,['a1',3,6,false,null]);
// Tap a safe road tile. Toggling the overlay must not spend an action.
await tap(286,124);
await Promise.all([waitFor('move'),tap(605,366)]);
await shot('autoRange');
assert.deepEqual(await shieldState(),['a1',1,6,false,'a1']);
await tap(422,325);
await shot('relocate');
await tap(422,325);
// Reassign directly from the automatic attack overlay, beyond the range
// of a fresh move from (1,6) but within the budget from (3,6).
await tap(364,150);
await shot('changePreview');
assert.deepEqual(commands,['deploy','move']);
await Promise.all([waitFor('move'),tap(605,366)]);
await shot('changed');
assert.deepEqual(await shieldState(),['a1',5,6,false,'a1']);
await tap(351,162);
await shot('directAim');
await tap(492,362);
await shot('aimCanceled');
assert.deepEqual(await shieldState(),['a1',5,6,false,'a1']);
await Promise.all([waitFor('undo'),tap(653,366)]);
await shot('undo');
assert.deepEqual(await shieldState(),initial);
assert.deepEqual(commands,['deploy','move','move','undo']);
const beforePlan=commands.length;
await tap(351,162);
await shot('plan');
assert.deepEqual(commands.slice(beforePlan),[]);
await Promise.all([waitFor('act'),tap(615,366)]);
await shot('after');
assert.deepEqual(commands.slice(beforePlan),['move','act']);
assert.deepEqual(errors,[]);
console.log('Touch navigation passed');
}finally{await b.close()}
