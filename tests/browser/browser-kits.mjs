import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
const {chromium}=await import(process.env.PLAYWRIGHT_PATH?pathToFileURL(process.env.PLAYWRIGHT_PATH).href:'playwright');
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
const dir='test-output/kits/';
mkdirSync(dir,{recursive:true});
const kits=['regulus','fenrir','paladin','rampart','flint','crag','swift','spire'];
const hosts=['37-flint','38-crag','39-swift','40-spire'];
const url='http://127.0.0.1:4179/tools/foundry/';
try{
 const page=await browser.newPage({viewport:{width:1360,height:900}});
 const errors=[];
 page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 page.on('console',m=>{if(m.type()==='error')console.error(m.text())});
 const ready=()=>page.waitForSelector('#export:enabled',{timeout:10000});
 await page.goto(url+'index.html?legacy=1&kit=regulus&base=37-flint');
 await ready();
 await page.screenshot({path:dir+'studio.png'});
 const overview=await page.evaluateHandle(()=>{
  const canvas=document.createElement('canvas');
  canvas.width=1440;canvas.height=836;
  return canvas;
 });
 for(const [i,id] of kits.entries()){
  if(i>4){
   await page.click('[data-base="'+hosts[i-4]+'"]');await ready();
  }
  const kit=page.locator('[data-kit="'+id+'"]');
  if(i)await kit.click();
  await ready();
  assert.equal(await kit.getAttribute('aria-pressed'),'true');
  const png=await page.evaluate(({overview,i})=>{
   const $=id=>document.getElementById(id);
   function set(id,v,ev='input'){$(id).value=v;$(id).dispatchEvent(new Event(ev))}
   const sheet=document.createElement('canvas'),size=350;
   sheet.width=size*3;sheet.height=size*2;
   const ctx=sheet.getContext('2d');
   ctx.fillStyle='#111b2a';ctx.fillRect(0,0,sheet.width,sheet.height);
   let n=0;
   function capture(yaw){
    set('yaw',yaw);
    ctx.drawImage($('after'),n%3*size,Math.floor(n/3)*size,size,size);n++;
   }
   set('motion','hover','change');set('pitch',6);
   for(const yaw of [0,38,90,158])capture(yaw);
   const grid=overview.getContext('2d'),x=i%4*360,y=Math.floor(i/4)*418;
   grid.fillStyle='#0a1421';grid.fillRect(x,y,360,418);
   grid.drawImage(sheet,350,0,350,350,x+5,y+5,350,350);
   grid.fillStyle='#e4ebfa';grid.font='bold 22px sans-serif';grid.textAlign='center';
   grid.fillText(document.querySelector('[data-kit][aria-pressed=true]').textContent,x+180,y+392);
   set('focus','upper','change');capture(34);
   set('focus','full','change');
   set('motion','attack','change');$('peak').click();capture(42);
   return sheet.toDataURL();
  },{overview,i});
  writeFileSync(dir+id+'.png',Buffer.from(png.split(',')[1],'base64'));
  console.log(id,await page.textContent('#kitName'));
 }
 const grid=await overview.evaluate(canvas=>canvas.toDataURL());
 writeFileSync(dir+'lineup.png',Buffer.from(grid.split(',')[1],'base64'));
 await page.setViewportSize({width:400,height:820});
 await page.locator('[data-kit="fenrir"]').click();await ready();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),400);
 await page.screenshot({path:dir+'small.png',fullPage:true});
 await page.setViewportSize({width:1320,height:860});
 await page.click('#frames');await ready();
 assert.equal(await page.inputValue('#armor'),'fenrir');
 for(const id of kits){
  await page.selectOption('#armor',id);await ready();
  await page.locator('.panels').screenshot({path:dir+'frame-'+id+'.png'});
 }
 await page.selectOption('#armor','regulus');await ready();
 await page.click('[data-weapon="cannon"]');await ready();
 await page.selectOption('#motion','beam');await page.click('#peak');
 await page.locator('.panels').screenshot({path:dir+'cannon.png'});
 await page.check('#legacy');await ready();
 assert.equal(await page.isVisible('#armor'),false);
 await page.uncheck('#legacy');await ready();
 assert.equal(await page.inputValue('#armor'),'regulus');
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
