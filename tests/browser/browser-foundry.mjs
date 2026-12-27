import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {loadLibrary} from '../../tools/foundry/core.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_PATH?pathToFileURL(process.env.PLAYWRIGHT_PATH).href:'playwright');
const lib=await loadLibrary();
const out='test-output/foundry-browser/';
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1380,height:880}});
 const errors=[];
 page.on('pageerror',e=>{console.error(e);errors.push(String(e))});
 page.on('console',m=>{if(m.type()==='error')console.error(m.text())});
 const shot=name=>page.screenshot({path:out+name+'.png',fullPage:true});
 const ready=()=>page.waitForSelector('#export:enabled',{timeout:12000});
 await page.goto('http://127.0.0.1:4179/tools/foundry/index.html?legacy=1&base=37-flint');
 await ready();
 const report=[];
 for(const u of lib.units){
  await page.click('[data-base="'+u.id+'"]');await ready();
  await shot(u.id);
  const stats=await page.evaluate(()=>{
   const $=name=>document.getElementById(name);
   function set(id,val,event='input'){
    $(id).value=val;$(id).dispatchEvent(new Event(event));
   }
   function diff(){
    const data=id=>new Uint32Array($(id).getContext('2d').getImageData(0,0,$(id).width,$(id).height).data.buffer);
    const a=data('before'),b=data('after');
    let total=0,delta=0,silhouette=0;
    for(let i=0;i<a.length;i++){
     if(a[i]||b[i])total++;
     if(a[i]!==b[i])delta++;
     if(!!a[i]!==!!b[i])silhouette++;
    }
    return {total,delta,silhouette};
   }
   const results=[];
   for(const yaw of [-135,-90,-45,0,45,90,135,180]){
    set('yaw',yaw);results.push({yaw,...diff()});
   }
   set('yaw',32);
   for(const {value} of $('motion').options){
    set('motion',value,'change');
    for(const t of [210,520,790]){
     set('time',t);results.push({clip:value,t,...diff()});
    }
   }
   $('mini').click();set('motion','attack','change');$('peak').click();results.push({mini:true,...diff()});
   return results;
  });
  report.push({id:u.id,stats});
  console.log(u.id,stats.length,'samples, max silhouette delta',Math.max(...stats.map(s=>s.silhouette)),'max ink diff',Math.max(...stats.map(s=>s.delta/s.total)));
  await page.click('#mini');await shot(u.id+'-attack');
 }
 writeFileSync(out+'report.json',JSON.stringify(report,null,2));
 await page.click('[data-base="37-flint"]');await ready();
 assert.equal(await page.locator('#slots select').count(),7);
 await page.selectOption('#part-arms','39-swift@V05');await ready();
 await page.check('#detail');
 for(const s of ['upperL','forearmL','handL'])assert.equal(await page.inputValue('#part-'+s),'39-swift@V05');
 await page.uncheck('#mirror');
 await page.selectOption('#part-handR','37-flint@V04');await ready();
 await page.uncheck('#detail');
 assert.equal(await page.inputValue('#part-arms'),'');
 await page.selectOption('#part-arms','37-flint@V04');await ready();
 await page.check('#detail');await page.check('#mirror');
 for(const id of ['head','shoulderL','back']){
  await page.selectOption('#part-'+id,'39-swift@V05');await ready();
 }
 await page.click('[data-tab=colors]');await page.getByText('해군 청색',{exact:true}).click();await ready();
 await page.click('[data-tab=mark]');
 for(const mark of ['unit-02','star']){
  await page.selectOption('#markId',mark);await ready();await shot(mark);
 }
 for(const [id,name] of [['save','variant.json'],['export','variant.glb']]){
  const wait=page.waitForEvent('download');await page.click('#'+id);await (await wait).saveAs(out+name);
 }
 const design=JSON.parse(readFileSync(out+'variant.json'));
 assert.equal(design.parts.shoulderR,'39-swift@V05');
 assert.equal(design.mark.id,'star');assert.equal(design.colors.crimson,'#345887');
 assert.ok(readFileSync(out+'variant.glb').equals(lib.build(design).bytes));
 await page.selectOption('#format','alpha');
 const download=page.waitForEvent('download');await page.click('#export');
 await (await download).saveAs(out+'variant-alpha.glb');
 assert.ok(readFileSync(out+'variant-alpha.glb').equals(lib.build(design,{merge:false}).bytes));
 await page.click('#reset');await ready();
 await page.setInputFiles('#upload',out+'variant.json');
 await page.waitForFunction(()=>document.querySelector('#markId').value==='star');await ready();
 await page.click('[data-tab=parts]');await page.selectOption('#part-weapon','39-swift@V05');await ready();
 assert.equal(await page.inputValue('#part-handL'),'39-swift@V05');
 await page.click('#undo');await ready();
 assert.equal(await page.inputValue('#part-weapon'),'37-flint@V04');
 await page.click('#play');await page.waitForFunction(()=>+document.querySelector('#time').value>0);await page.click('#play');
 await page.setViewportSize({width:400,height:850});await shot('narrow');
 await page.goto('http://127.0.0.1:4179/tools/foundry/index.html?legacy=1&example=fleet');
 await ready();
 assert.equal(await page.inputValue('#markId'),'star');
 assert.equal(await page.inputValue('#part-propulsion'),'');
 await page.check('#detail');
 assert.equal(await page.inputValue('#part-back'),'39-swift@V05');
 assert.deepEqual(errors,[]);
 for(const {stats} of report)for(const s of stats){
  assert.ok(s.total>100&&s.silhouette===0&&s.delta<=3,JSON.stringify(s));
 }
 console.log('Foundry browser passed');
}finally{await browser.close()}
