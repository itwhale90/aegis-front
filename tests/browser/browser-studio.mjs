import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync,readFileSync} from 'node:fs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {patternRecipe} from '../../tools/foundry/examples/patterns.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_PATH?pathToFileURL(process.env.PLAYWRIGHT_PATH).href:'playwright');
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
const dir='test-output/studio/',url='http://127.0.0.1:4179/tools/foundry/index.html';
mkdirSync(dir,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1380,height:910}}),errors=[];
 page.on('pageerror',e=>{console.error(e);errors.push(String(e))});
 page.on('console',m=>{if(m.type()==='error')console.error(m.text())});
 const ready=()=>page.waitForSelector('#export:enabled',{timeout:16000});
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('aegis-foundry:recipe:v2')));
 const select=async (id,value)=>{await page.selectOption('#'+id,value);await ready()};
 const click=async s=>{await page.click(s);await ready()};
 await page.goto(url+'?frame=standard&kit=regulus&weapon=lance');
 await ready();
 assert.equal(await page.inputValue('#motion'),'hover');
 assert.match(await page.textContent('#chassis'),/C 중장갑 대기 · B\+D\+B 부유 \/ C 도약/);
 const shots=async name=>page.screenshot({path:dir+name+'.png',fullPage:true});
 await shots('studio');
 const weapons=await page.locator('#part-weapon option').evaluateAll(list=>list.map(o=>o.value));
 assert.equal(weapons.length,9);
 const kits=['fenrir','regulus','rampart'];
 for(const [i,frame] of ['light','standard','heavy'].entries()){
  const prev=await read();
  await click('[data-frame="'+frame+'"]');
  assert.deepEqual(await read(),patternRecipe('F',{...prev,frame}));
  await click('[data-kit="'+kits[i]+'"]');
  const recipe=await read();
  const sheet=await page.evaluateHandle(()=>{
   const c=document.createElement('canvas');c.width=320*4;c.height=320*9;
   const ctx=c.getContext('2d');ctx.fillStyle='#111c2a';ctx.fillRect(0,0,c.width,c.height);return c;
  });
  for(const [row,id] of weapons.entries()){
   await select('part-weapon',id);
   assert.deepEqual(await read(),{...recipe,parts:{...recipe.parts,weapon:id}});
   const result=await page.evaluate(({sheet,row,id})=>{
    const $=id=>document.getElementById(id),ctx=sheet.getContext('2d');
    const update=(key,v,ev='input')=>{$(key).value=v;$(key).dispatchEvent(new Event(ev))};
    const clips=Array.from($('motion').options,o=>o.value),data=[];
    const actions=['hover','boost',id==='none'?'hit':'attack',({lance:'rush',shield:'block',twinShields:'guard',cannon:'beam',spire:'beam'})[id]??'hover'];
    for(const [i,action] of actions.entries()){
     if(!clips.includes(action))throw Error('missing '+action);
     update('motion',action,'change');$('peak').click();
     update('yaw',[32,74,45,0][i]);
     const canvas=$('after');
     ctx.drawImage(canvas,i*320,row*320);
     const rgba=canvas.getContext('2d').getImageData(0,0,320,320).data;
     let n=0,edge=0;
     for(let k=3;k<rgba.length;k+=4)if(rgba[k]){
      const j=k>>2;n++;if(!(j%320)||j%320===319||j<320||j>=319*320)edge++;
     }
     data.push({n,edge,action});
    }
    return data;
   },{sheet,row,id});
   assert.ok(result.every(d=>d.n>3000),JSON.stringify({frame,id,result}));
   assert.ok(result.every(d=>!d.edge),JSON.stringify({frame,id,result}));
  }
  writeFileSync(dir+frame+'.png',Buffer.from((await sheet.evaluate(c=>c.toDataURL())).split(',')[1],'base64'));
  await sheet.dispose();
  console.log(frame,weapons.length,'loadouts');
 }
 await click('#detail');await click('#mirror');
 await select('part-handR','regulus@R15-01');
 await select('part-weapon','claws');
 const closeup=await page.evaluateHandle(()=>{
  const c=document.createElement('canvas');c.width=960;c.height=960;return c;
 });
 for(const [i,w] of ['lance','claws','twinShields'].entries()){
  await select('part-weapon',w);
  await select('motion','hover');await select('focus','handL');
  await page.evaluate(({i,closeup})=>{
   const ctx=closeup.getContext('2d'),yaw=document.querySelector('#yaw');
   for(const [k,a] of [35,110,170].entries()){
    yaw.value=a;yaw.dispatchEvent(new Event('input'));
    ctx.drawImage(document.querySelector('#after'),320*k,i*320);
   }
  },{i,closeup});
 }
 writeFileSync(dir+'grips.png',Buffer.from((await closeup.evaluate(c=>c.toDataURL())).split(',')[1],'base64'));
 await closeup.dispose();
 await click('#home');await select('part-weapon','claws');
 await click('#play');
 await page.waitForFunction(()=>+document.querySelector('#time').value>100);
 await click('#play');
 await page.setViewportSize({width:400,height:840});
 await shots('mobile');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await select('part-weapon','twinShields');
 await click('#undo');assert.equal((await read()).parts.weapon,'claws');
 const snapshot=await read();
 for(const [id,name] of [['save','design.json'],['export','model.glb'],['export','alpha.glb']]){
  if(name==='alpha.glb')await select('format','alpha');
  const [file]=await Promise.all([page.waitForEvent('download'),page.click('#'+id)]);
  await file.saveAs(dir+name);
  if(id==='export')assert.ok(unpack(readFileSync(dir+name)).nodes.some(n=>n.name==='clawR'));
 }
 await click('#reset');
 await page.setInputFiles('#upload',dir+'design.json');await ready();
 await page.waitForSelector('#part-weapon:has(option:checked[value=claws])');
 assert.deepEqual(await read(),snapshot);
 await page.goto(url);await ready();assert.deepEqual(await read(),snapshot);
 await click('#frames');await ready();
 assert.equal(await page.getAttribute('[data-weapon=claws]','aria-pressed'),'true');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.setViewportSize({width:1380,height:910});
 for(const [w,pose] of [['lance','rush'],['claws','attack'],['twinShields','guard']]){
  await click('[data-weapon="'+w+'"]');await select('motion',pose);await click('#peak');
  await shots('compare-'+w);
 }
 await page.goto(url+'?example=fleet');await ready();assert.equal((await read()).schema,2);
 await page.goto(url+'?frame=standard&weapon=rifle&motion=attack');await ready();
 assert.equal(await page.inputValue('#motion'),'attack');
 assert.match(await page.textContent('#chassis'),/소총 B → C/);
 await page.waitForFunction(()=>+document.querySelector('#time').value>100);
 await click('#peak');await shots('rifle-default');
 await page.setViewportSize({width:400,height:840});
 await shots('rifle-mobile');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.setViewportSize({width:1380,height:910});
 await page.goto(url+'?legacy=1&base=37-flint');await ready();
 assert.equal(await page.locator('#units button').count(),4);
 assert.deepEqual(errors,[]);
 console.log('OK · SD-02, JSON, GLB, Alpha, mobile, v1');
}finally{await browser.close()}
