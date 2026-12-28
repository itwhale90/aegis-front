import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {mkdir} from 'node:fs/promises';
import './chromium-cache.mjs';
process.env.PLAYWRIGHT_PATH ||= process.env.USERPROFILE+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
const out='test-output/alpha2-play/';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({args:process.env.ALPHA_SOFTWARE?['--enable-unsafe-swiftshader']:['--enable-gpu','--use-angle=d3d11']});
const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
const errors=[];
page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
page.on('console',m=>{if(m.type()==='error')errors.push(m.text());if(m.type()==='error'||m.text().includes('ALPHA '))console.log(m.text().slice(0,250))});
const url=process.argv[2]||'http://127.0.0.1:4392/';
const screen=name=>page.screenshot({path:out+'web-'+name+'.png'});
const delay=n=>page.waitForTimeout(n);
async function ready(){
 const game=page.frameLocator('iframe');
 await game.locator('canvas').waitFor({timeout:30000});
 await game.locator('#status').waitFor({state:'detached',timeout:90000});
 await delay(1200);
}
const tap=async(x,y,command)=>{
 const hit=command?page.waitForEvent('console',{predicate:m=>m.text().startsWith('ALPHA '+command+' '),timeout:35000}):Promise.resolve();
 const {width:w,height:h}=page.viewportSize(), unit=Math.min(Math.max(w,h)/1440,Math.min(w,h)/810);
 await page.touchscreen.tap(w/2+unit*(w>h?x-720:405-y),h/2+unit*(w>h?y-405:x-720));
 await hit;
 await delay(550);
};
const slot=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:godot-alpha2:story:v1')));
// Projection of the starting camera onto a flat 11×8 yard in game coordinates.
const tile=async(col,row,command)=>{
 const x=(col.charCodeAt(0)-70)*2.25,z=(row-4.5)*2.25;
 const lateral=x*Math.cos(.10)-z*Math.sin(.10),front=x*Math.sin(.10)+z*Math.cos(.10);
 const scale=405/Math.tan(16*Math.PI/180)/(33.5-.746*front);
 const xPos=720+lateral*scale,yPos=405+(.666*front-.014*33.5)*scale;
 if(command==='move' && !['D5','G4'].includes(col+row))await tap(xPos,yPos);
 return tap(xPos,yPos,command);
};
try{
 await page.goto(url);
 await ready();
 await tap(155,636);
 await screen('practice');
 await tap(1300,42);
 await tap(825,465,'deploy');
 await tap(1300,758,'move');
 await screen('danger');
 await tile('G',4,'move');
 assert.equal(await slot(),null);
 await tap(1250,42);
 await tap(859,435);
 await tap(250,475);
 assert.equal((await slot()).stage,'intro');
 // Load a workshop checkpoint in this isolated browser context. The native
 // playthrough covers production of that checkpoint via the full prologue.
 await page.evaluate(()=>{
  const key='aegis-front:godot-alpha2:story:v1';
  const s=JSON.parse(localStorage.getItem(key));
  localStorage.setItem(key,JSON.stringify({...s,stage:'workshop',line:'12_crash',index:0}));
 });
 await page.setViewportSize({width:844,height:390});
 await page.reload();
 await ready();
 await tap(250,475);
 await tap(1300,42);
 await tap(825,465,'deploy');
 await tile('D',5,'move');
 assert.equal((await slot()).raw.phase,'intercept');
 await page.reload();
 await ready();
 await tap(250,475,'restore');
 await tap(1300,758,'move');
 await screen('escape');
 assert.equal((await slot()).raw.phase,'escape');
 const wait=()=>tap(1056,760,'act'),end=()=>tap(854,467,'end');
 await tile('E',4,'move');await wait();
 await tile('H',7,'move');await tile('I',7);
 await screen('attack');
 await tile('I',7,'act');await tile('E',8,'move');await wait();await end();
 await tile('E',6,'move');await wait();await tile('D',8,'move');await wait();
 await tile('C',8,'move');await tap(920,765);await tap(952,762,'act');await end();
 await tile('E',8,'move');await wait();
 assert.equal((await slot()).raw.outcome,'win');
 await tap(592,439);
 assert.equal((await slot()).stage,'rescue');
 await page.reload();
 await ready();
 await tap(250,475);
 await tap(1300,42);await tap(825,465);
 await screen('report');
 const s=await slot();
 assert.equal(s.stage,'report');
 assert.equal(s.results['ST-01-01'].stats.defeated,1);
 assert.equal(s.results['ST-01-01'].stats.clean,true);
 await tap(1254,730);
 await tap(250,475);
 await screen('restored');
 assert.equal(await page.evaluate(()=>localStorage.getItem('aegis-front:godot-alpha:story:v1')),null);
 assert.deepEqual(errors,[]);
 console.log('ALPHA 2 WEB PASS');
} catch(err){
 await screen('error');
 console.log(await slot().then(x=>[x?.stage,x?.raw?.phase,x?.raw?.turn,x?.raw?.selected]));
 throw err;
} finally {await browser.close()}
