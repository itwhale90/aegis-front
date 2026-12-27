// Sample the real viewer in one Playwright Chromium process.
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
import {loadFrames} from '../../tools/foundry/frames/core.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_PATH?pathToFileURL(process.env.PLAYWRIGHT_PATH).href:'playwright');
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
const dir='test-output/limbs/';
mkdirSync(dir,{recursive:true});
const kits=(await loadFrames()).kits.filter(k=>k.limbs);
const url='http://127.0.0.1:4179/tools/foundry/frames/index.html';
try{
 const page=await browser.newPage({viewport:{width:1400,height:910}});
 const errors=[];
 page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 const ready=async()=>{
  await page.waitForSelector('#export:enabled,#status.error',{timeout:15000});
  assert.equal(await page.textContent('#status'),'');
 };
 await page.goto(url+'?kit=regulus');
 await ready();
 await page.screenshot({path:dir+'room.png'});
 const grid=await page.evaluateHandle(()=>{
  const sheet=document.createElement('canvas');
  sheet.width=1920;sheet.height=4*350;
  return sheet;
 });
 for(const [i,{id,name}] of kits.entries()){
  await page.selectOption('#armor',id);await ready();
  for(const [w,poses] of [
   ['none',[['rest',0],['hover',32],['hover',90],['hover',165],['accelerate',55],['brake',40],['hit',20]]],
   ['rifle',[['attack',55]]],['blades',[['attack',32]]],
   ['shield',[['attack',-40],['block',42]]],['cannon',[['beam',-38]]]
  ]){
   await page.click('[data-weapon="'+w+'"]');await ready();
   const png=await page.evaluate(({grid,i,name,poses,w})=>{
    const sheet=document.createElement('canvas'),size=310;
    sheet.width=size*3;sheet.height=size*poses.length;
    const ctx=sheet.getContext('2d'),overview=grid.getContext('2d');
    const $=id=>document.getElementById(id);
    const set=(id,v,ev='input')=>{$(id).value=v;$(id).dispatchEvent(new Event(ev))};
    ctx.fillStyle='#101d2e';ctx.fillRect(0,0,sheet.width,sheet.height);
    for(const [j,[pose,yaw]] of poses.entries()){
     if(![...$('motion').options].some(o=>o.value===pose))throw Error(pose);
     set('motion',pose,'change');if(pose!=='rest')$('peak').click();
     set('pitch',pose==='rest'?0:6);set('yaw',yaw);
     for(const [c,canvas] of [...document.querySelectorAll('canvas')].entries()){
      const area=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
      if(!area.some((v,n)=>n%4===3&&v>128))throw Error('Empty render');
      ctx.drawImage(canvas,size*c,size*j,size,size);
      if(w==='none'&&pose==='hover'&&yaw===32){
       const x=i%2*960+320*c,y=Math.floor(i/2)*350;
       overview.fillStyle='#09111e';overview.fillRect(x,y,320,350);
       overview.fillStyle='#132339';overview.fillRect(x+2,y+2,316,346);
       overview.drawImage(canvas,x,y,320,320);
       overview.fillStyle=c===1?'#77f5d6':'#d6e6fa';overview.font='600 20px sans-serif';overview.textAlign='center';
       overview.fillText(name+'  /  '+['경량','표준','중장'][c],x+160,y+324);
      }
     }
    }
    return sheet.toDataURL();
   },{grid,i,name,poses,w});
   writeFileSync(dir+id+'-'+w+'.png',Buffer.from(png.split(',')[1],'base64'));
  }
  await page.click('[data-weapon=none]');await ready();
  console.log(id,'12 poses × 3');
 }
 const png=await grid.evaluate(c=>c.toDataURL());
 writeFileSync(dir+'lineup.png',Buffer.from(png.split(',')[1],'base64'));
 await page.selectOption('#arms','fenrir');await ready();
 await page.selectOption('#legs','rampart');await ready();
 await page.click('#play');
 await page.waitForFunction(()=>+document.querySelector('#time').value>120);
 await page.click('#play');
 await page.selectOption('#frame','heavy');
 const [download]=await Promise.all([page.waitForEvent('download'),page.click('#export')]);
 assert.match(download.suggestedFilename(),/heavy-spire-arms-fenrir-legs-rampart-none/);
 await page.setViewportSize({width:400,height:860});
 await page.screenshot({path:dir+'mobile.png',fullPage:true});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=400));
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
