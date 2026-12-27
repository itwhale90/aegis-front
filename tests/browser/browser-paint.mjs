import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync} from 'node:fs';
import {lineup} from '../../tools/foundry/examples/lineup.mjs';
import {repaint,basicColors} from '../../tools/foundry/paint-schemes.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_PATH?pathToFileURL(process.env.PLAYWRIGHT_PATH).href:'playwright');
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
const dir='test-output/paint/',url='http://127.0.0.1:4179/tools/foundry/';
mkdirSync(dir,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1450,height:920}});
 page.setDefaultTimeout(12000);
 const errors=[];
 page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 page.on('console',e=>{if(e.type()==='error')console.error(e.text())});
 const ready=()=>page.waitForSelector('#export:enabled');
 const shot=name=>page.screenshot({path:dir+name+'.png',fullPage:true});
 const fit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const click=async selector=>{await page.click(selector);await ready()};
 const color=async (id,hex)=>{await page.fill('#tone-'+id,hex);await ready()};
 const draft=async id=>page.evaluate(id=>JSON.parse(localStorage.getItem('aegis-foundry:recipe:v2:'+id+':paint')),id);
 const save=async selector=>{
  const [file]=await Promise.all([page.waitForEvent('download'),page.click(selector)]);
  return JSON.parse(readFileSync(await file.path()));
 };
 await page.goto(url+'examples/index.html?paint=compare');await page.waitForSelector('#controls:enabled');
 await page.click('#peak');await shot('compare');await fit();
 assert.equal(await page.locator('figure:visible').count(),6);
 const links=await page.locator('.edit').evaluateAll(list=>list.map(a=>a.href));
 const previous=lineup.map(({id})=>JSON.parse(readFileSync('tools/foundry/examples/'+id+'.json')));
 const next=lineup.map(({id},i)=>repaint(id,previous[i]));
 for(const [i,r] of next.entries()){
  assert.deepEqual(await save('article:nth-child('+(i+1)+') .file'),r);
 }
 await page.selectOption('#motion','attack');await page.click('#peak');await shot('compare-attack');
 await page.setViewportSize({width:400,height:850});await fit();await shot('compare-mobile');
 await page.setViewportSize({width:1280,height:900});
 for(const [i,link] of links.entries()){
  await page.goto(link);await ready();
  assert.equal(await page.locator('#colors input[type=color]:visible').count(),4);
  assert.deepEqual(await save('#save'),next[i]);
  await click('#oldPaint');assert.deepEqual(await save('#save'),previous[i]);
  await click('#newPaint');assert.deepEqual(await save('#save'),next[i]);
 }
 await page.goto(links[1]);await ready();await shot('panel');
 await color('ion','#00ffdd');await color('ivory','#ffffcf');
 const v=await draft('vesper');
 assert.equal(v.colors.core,basicColors({ion:'#00ffdd'}).core);
 assert.equal(v.mark.color,'#ffffcf');
 await page.fill('#countryName','북부 연합');await click('#saveCountry');
 await page.selectOption('#paintRegion','shoulderL');await click('#map-crimson-ivory');
 const pair=await draft('vesper');
 for(const side of ['L','R'])assert.equal(pair.assignments['shoulder'+side].crimson,'ivory');
 await page.uncheck('#paintMirror');await click('#map-crimson-steel');
 const split=await draft('vesper');
 assert.equal(split.assignments.shoulderL.crimson,'steel');assert.equal(split.assignments.shoulderR.crimson,'ivory');
 await click('#clearPaint');assert.ok(!(await draft('vesper')).assignments);
 await click('#undo');assert.deepEqual(await draft('vesper'),split);
 await click('#advancedPaint');assert.equal(await page.locator('#colors input[type=color]:visible').count(),7);
 await color('joint','#876521');await click('[data-tab=mark]');await page.fill('#markColor','#aa1122');await ready();
 await click('[data-tab=colors]');await page.fill('#countryName','동부 제국');await click('#saveCountry');
 await click('#basicPaint');assert.equal((await draft('vesper')).colors.joint,'#876521');
 await page.goto(links[2]);await ready();await page.selectOption('#countryList','북부 연합');await click('#loadCountry');
 const m=await draft('mammoth');
 assert.deepEqual(m.colors,v.colors);assert.deepEqual(m.assignments,next[2].assignments);assert.equal(m.mark.id,next[2].mark.id);
 await page.selectOption('#countryList','동부 제국');await click('#loadCountry');
 assert.equal(await page.inputValue('#tone-joint'),'#876521');assert.equal((await draft('mammoth')).mark.color,'#aa1122');
 await click('#basicPaint');
 await page.setViewportSize({width:400,height:850});await fit();await shot('mobile-panel');
 await page.setInputFiles('#upload',{name:'design.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(split))});
 await page.waitForFunction(()=>document.querySelector('#part-weapon').value==='rifle');await ready();
 assert.deepEqual(await save('#save'),split);
 page.once('dialog',d=>d.accept());await click('#deleteCountry');
 assert.equal(await page.locator('#countryList option').count(),1);
 // New designs start with F. A saved unit paint restores even asymmetric
 // panel changes, without changing another unit's loadout or country colours.
 const study=async id=>{
  await page.goto(url+'index.html?example='+id);await ready();
  await click('[data-tab=colors]');
 };
 await study('zephyr');
 assert.equal(await page.inputValue('#paintPattern'),'F');
 await page.selectOption('#paintPattern','B');await ready();
 await color('crimson','#203040');
 await page.selectOption('#paintRegion','shoulderL');await page.uncheck('#paintMirror');
 await click('#map-crimson-ivory');
 assert.equal(await page.inputValue('#paintPattern'),'');
 const special=await save('#save');
 assert.ok(!special.panelStyle);
 await page.fill('#specialName','제피르 전용');await click('#saveSpecial');
 await study('mammoth');await fit();
 const base=await save('#save');
 assert.equal(base.panelStyle,'faceted');
 await page.fill('#specialName','매머드 전용');await click('#saveSpecial');
 await page.selectOption('#specialList','제피르 전용');await click('#loadSpecial');
 assert.deepEqual(await save('#save'),{...special,frame:base.frame,parts:base.parts});
 await page.selectOption('#specialList','매머드 전용');await click('#loadSpecial');
 assert.deepEqual(await save('#save'),base);
 assert.equal(await page.inputValue('#paintPattern'),'F');
 await shot('special');await fit();
 await study('zephyr');assert.deepEqual(await save('#save'),special);
 await click('#reset');assert.equal(await page.inputValue('#paintPattern'),'F');
 await click('#loadSpecial');assert.deepEqual(await save('#save'),special);
 page.once('dialog',d=>d.accept());await click('#deleteSpecial');
 assert.equal(await page.locator('#specialList option').count(),1);
 assert.equal(await page.locator('#countryList option').count(),1);
 assert.deepEqual(errors,[]);console.log('OK · paint comparison, old/new, mappings, undo, two countries, JSON, 400px');
}finally{await browser.close()}
