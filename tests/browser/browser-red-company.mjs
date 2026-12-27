import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

const origin='http://127.0.0.1:4179/';
const ids=['37-flint','38-crag','39-swift','40-spire'];
export async function check(browser){
 for(const mobile of [false,true]){
  const viewport=mobile?{width:400,height:860}:{width:1131,height:901};
  const page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile});
  const shot=label=>page.screenshot({path:'test-output/red-'+viewport.width+'-'+label+'.png'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
  page.setDefaultTimeout(9000);
  try{
   await page.goto(origin+'mech-lineup.html?unit=velka&compare=39-swift');
   await page.waitForSelector('#fleet .current canvas');
   assert.deepEqual(await page.locator('#fleet article:not(.reference) strong').allTextContents(),['V04','V05']);
   await page.click('#together');
   assert.equal(await page.locator('#fleet canvas').count(),4);
   assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
   await shot('lineup');
   await page.click('#compare');
   for(const id of ids){
    await page.click('#pick button[value="'+id+'"]');
    await page.waitForFunction(id=>{
     const img=document.querySelector('.reference img');
     return img?.src.includes(id)&&img.naturalWidth>0;
    },id);
    const swift=id==='39-swift';
    const versions=swift?['V04','V05']:['V03','V04'];
    assert.deepEqual(await page.locator('#fleet article:not(.reference) strong').allTextContents(),versions);
    assert.equal(await page.isVisible('#archiveVersion'),swift);
    assert.equal(await page.locator('#fleet .previous a').getAttribute('download'),id+'-'+versions[0]+'.glb');
    if(swift){
     await page.click('#reset');
     await shot(id+'-hover-v05');
    }
    await page.selectOption('#clip',id==='40-spire'?'special':'strike');
    await page.click('#peak');
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
    // Both releases have separate animated meshes. A stale URL must not
    // silently show two copies of the active model.
    const images=await page.locator('#fleet canvas').evaluateAll(list=>list.map(c=>c.toDataURL()));
    assert.equal(images.length,2);
    assert.notEqual(images[0],images[1]);
    await shot(id+'-'+versions[1].toLowerCase());
    if(swift){
     await page.selectOption('#archiveVersion','V03');
     await page.waitForFunction(()=>document.querySelector('.previous strong')?.textContent==='V03');
     assert.match(page.url(),/previous=V03/);
     const older=await page.locator('#fleet canvas').evaluateAll(list=>list.map(c=>c.toDataURL()));
     assert.notEqual(older[0],images[0]);
     assert.equal(await page.locator('.current strong').textContent(),'V05');
     await page.selectOption('#archiveVersion','V04');
     await page.waitForFunction(()=>document.querySelector('.previous strong')?.textContent==='V04');
     assert.doesNotMatch(page.url(),/previous=/);
    }
   }
   await page.click('#together');
   assert.equal(await page.locator('#fleet canvas').count(),4);
   if(!mobile)for(const id of ids){
    await page.goto(origin+'mech-viewer.html?id='+id+'#face');
    await page.waitForSelector('fieldset:enabled');
    await page.waitForFunction(()=>document.querySelector('#picture').naturalWidth>0);
    const exact=await page.evaluate(async id=>{
     const base='mechs/'+id+'/';
     const {images}=await (await fetch(base+'mech.json')).json();
     const main=new Image();main.src=base+images.find(i=>i.id==='main').file;
     await main.decode();
     const face=document.querySelector('#picture');
     const [x,y,w,h]=images.find(i=>i.id==='face').crop;
     if(face.naturalWidth!==w||face.naturalHeight!==h)return false;
     const pixels=(image,left,top)=>{
      const c=document.createElement('canvas');c.width=w;c.height=h;
      c.getContext('2d').drawImage(image,-left,-top);
      return c.toDataURL();
     };
     return pixels(main,x,y)===pixels(face,0,0);
    },id);
    assert.ok(exact,id+' portrait');
    await shot(id+'-face');
    await page.click('#check');await page.waitForSelector('figure canvas');
    await page.check('#compact');
    const keys=await page.locator('select option').evaluateAll(list=>list.map(i=>i.value));
    for(const key of keys){
     await page.selectOption('select',key);
     const count=await page.locator('figure canvas').evaluateAll(list=>list.filter(c=>
      c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v)).length);
     assert.equal(count,8,id+' '+key);
    }
    console.log('PASS',id,'source crop and',keys.length,'clips x8');
   }
   await page.goto(origin+'?field=red-company',{waitUntil:'networkidle'});
   const game=mobile?page.frames().find(f=>f.url().includes('screen=battle')):page.mainFrame();
   const idle=()=>game.waitForFunction(()=>document.body.dataset.busy==='false');
   const snapshot=()=>game.evaluate(()=>JSON.parse(localStorage.getItem('aegis-front:red-company:v1')));
   const click=async selector=>{
    const loc=game.locator(selector).first();
    await loc.waitFor({state:'visible'});
    const rect=await loc.boundingBox();
    const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
    if(mobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
   };
   await idle();await shot('field');
   await click('#squad [data-select=a4]');
   await page.waitForTimeout(520);
   await click('[data-dock-weapon="beam"]');
   const target='#board [data-unit=e2] .team-ring';
   await click(target);
   await game.waitForSelector('[data-unit=e2] .forecast-badge.hit-hp');
   await shot('beam');
   assert.match(await game.locator('[data-unit=e2] .forecast-badge.hit-hp').textContent(),/5.*2/);
   await click(target);
   await idle();
   const s=await snapshot();
   assert.equal(s.units.e2.hp,2);assert.equal(s.units.e3.hp,4);assert.equal(s.units.e3.shieldHp,0);
   assert.ok(s.units.a4.acted);
   assert.equal(await game.evaluate(()=>localStorage.getItem('aegis-front:v1')),null);
   await shot('after');
   console.log('PASS',viewport.width,'beam, second hit, separate save');
   assert.deepEqual(errors,[]);
  }catch(e){await shot('error');throw e}finally{await page.close()}
 }
}
if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
 const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 try{await check(browser)}finally{await browser.close()}
}
