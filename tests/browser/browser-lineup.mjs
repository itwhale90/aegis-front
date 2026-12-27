import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {lineup} from '../../tools/foundry/examples/lineup.mjs';
import {patternRecipe} from '../../tools/foundry/examples/patterns.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_PATH?pathToFileURL(process.env.PLAYWRIGHT_PATH).href:'playwright');
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
const dir='test-output/lineup/',url='http://127.0.0.1:4179/tools/foundry/';
mkdirSync(dir,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1340,height:920}});
 const errors=[];
 page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 page.on('console',e=>{if(e.type()==='error')console.error(e.text())});
 const ready=()=>page.waitForSelector('#controls:enabled',{timeout:10000});
 const shot=name=>page.screenshot({path:dir+name+'.png',fullPage:true});
 const toggle=async id=>{await page.click('#'+id);await ready()};
 await page.goto(url+'examples/index.html');await ready();
 await toggle('peak');await shot('lineup');
 await toggle('compare');await shot('comparison');
 await page.selectOption('#motion','attack');await toggle('peak');await shot('attack');
 await page.selectOption('#motion','hover');await toggle('peak');
 await toggle('fleet');await toggle('unarmed');await page.click('[data-yaw="0"]');await shot('unarmed');
 assert.equal(await page.locator('figure:visible').count(),3);
 await toggle('fleet');await toggle('unarmed');
 const sheet=await page.evaluate(()=>{
  const board=document.createElement('canvas');board.width=8*220;board.height=3*4*220;
  const ctx=board.getContext('2d');ctx.fillStyle='#162337';ctx.fillRect(0,0,board.width,board.height);
  const $=id=>document.getElementById(id);
  for(const [i,key] of ['hover','boost','attack','hit'].entries()){
   $('motion').value=key;$('motion').dispatchEvent(new Event('change'));$('peak').click();
   for(let j=0;j<8;j++){
    $('yaw').value=(j-3)*45;$('yaw').dispatchEvent(new Event('input'));
    document.querySelectorAll('figure:last-child canvas').forEach((c,k)=>{
     const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
     if(pixels.filter((v,n)=>n%4===3&&v>100).length<2000)throw Error('Empty '+[key,k,j]);
     if(pixels.some((v,n)=>n%4===3&&v&&(n<c.width*4||n>=pixels.length-c.width*4||n%(4*c.width)===3||n%(4*c.width)===c.width*4-1)))throw Error('Clipped '+[key,k,j]);
     ctx.drawImage(c,j*220,(i*3+k)*220,220,220);
    });
   }
  }
  return board.toDataURL();
 });
 writeFileSync(dir+'angles.png',Buffer.from(sheet.split(',')[1],'base64'));
 await page.setViewportSize({width:400,height:850});
 await toggle('compare');await shot('mobile');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const links=await page.locator('.edit').evaluateAll(list=>list.map(a=>a.href));
 await page.setViewportSize({width:1340,height:920});
 for(const [i,item] of lineup.entries()){
  await page.goto(links[i]);await page.waitForSelector('#export:enabled',{timeout:10000});
  const expected=patternRecipe('F',JSON.parse(readFileSync('tools/foundry/examples/'+item.id+'.json')));
  const [file]=await Promise.all([page.waitForEvent('download'),page.click('#save')]);
  assert.deepEqual(JSON.parse(readFileSync(await file.path())),expected);
  assert.equal(await page.evaluate(()=>localStorage.getItem('aegis-foundry:recipe:v2')),null);
  await shot(item.id);
  await page.selectOption('#part-weapon','none');await page.waitForSelector('#export:enabled');
  await page.reload();await page.waitForSelector('#export:enabled');
  assert.equal(await page.inputValue('#part-weapon'),'none');
  await page.click('#reset');await page.waitForSelector('#export:enabled');
  assert.equal(await page.inputValue('#part-weapon'),expected.parts.weapon);
 }
 assert.deepEqual(errors,[]);console.log('OK · 3 recipes, 96 poses, comparison, mobile, studio round trip');
}finally{await browser.close()}
