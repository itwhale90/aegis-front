import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
const {chromium}=await import(process.env.PLAYWRIGHT_PATH?pathToFileURL(process.env.PLAYWRIGHT_PATH).href:'playwright');
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
const dir='test-output/falcon/';
mkdirSync(dir,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1360,height:900}});
 const errors=[];
 page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 page.on('console',m=>{if(m.type()==='error')console.error(m.text())});
 const ready=()=>page.waitForSelector('#export:enabled',{timeout:9000});
 await page.goto('http://127.0.0.1:4179/tools/foundry/index.html?legacy=1&kit=falcon&base=37-flint');
 await ready();await page.screenshot({path:dir+'full.png'});
 for(const id of ['37-flint','38-crag','39-swift','40-spire']){
  if(id!=='37-flint'){
   await page.click('[data-base="'+id+'"]');await ready();
   await page.click('#falcon');await ready();
  }
  const result=await page.evaluate(()=>{
   const $=name=>document.getElementById(name);
   function set(id,v,ev='input'){$(id).value=v;$(id).dispatchEvent(new Event(ev))}
   const sheet=document.createElement('canvas'),size=320;
   sheet.width=size*4;sheet.height=size*5;
   const ctx=sheet.getContext('2d');
   ctx.fillStyle='#111b2a';ctx.fillRect(0,0,sheet.width,sheet.height);
   let n=0;
   function capture(yaw){
    set('yaw',yaw);
    ctx.drawImage($('after'),n%4*size,Math.floor(n/4)*size,size,size);n++;
   }
   set('pitch',6);
   for(const yaw of [0,45,90,135,180,-135,-90,-45])capture(yaw);
   for(const mode of ['upper','face']){
    set('focus',mode,'change');
    for(const yaw of [0,36,90,168])capture(yaw);
   }
   set('focus','full','change');
   for(const clip of ['accelerate','brake','attack',$('motion').querySelector('[value=beam]')?'beam':$('motion').querySelector('[value=block]')?'block':'hit']){
    set('motion',clip,'change');$('peak').click();capture(40);
   }
   return {png:sheet.toDataURL(),recipe:localStorage.getItem('aegis-foundry:recipe:v1')};
  });
  const recipe=JSON.parse(result.recipe);
  assert.equal(recipe.parts.head,'falcon@V01');
  writeFileSync(dir+id+'.png',Buffer.from(result.png.split(',')[1],'base64'));
  writeFileSync(dir+id+'.json',JSON.stringify(recipe,null,2)+'\n');
  await page.click('#mini');await page.screenshot({path:dir+id+'-mini.png'});
  console.log('OK',id);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
