import assert from 'node:assert/strict';

export async function check(browser){
 const page=await browser.newPage({viewport:{width:1016,height:901},reducedMotion:'reduce'});
 const errors=[];
 page.setDefaultTimeout(9000);
 page.on('pageerror',error=>errors.push(error.message));
 page.on('response',res=>{if(res.status()>=400)errors.push(res.url())});
 const frame=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 const pixels=()=>page.locator('#rig').evaluate(c=>c.toDataURL());
 try{
  await page.goto('http://127.0.0.1:'+(process.env.AEGIS_STUDIO_PORT||4179)+'/mech-viewer.html?id=09-fenrir#original');
  await page.waitForSelector('fieldset:enabled');
  assert.ok(await page.isVisible('#source'));
  const angles={main:33,card:25,face:16,original:33};
  const ids=[...Object.keys(angles),'plan','final','parts'];
  for(const id of ids){
   await page.click('[data-image='+id+']');
   if(id in angles)assert.equal(Number(await page.inputValue('#yaw')),angles[id]);
   assert.equal(await page.locator('#picture').evaluate(async img=>{
    await img.decode();
    if(img.src.endsWith('.svg'))return img.naturalWidth>0;
    const c=document.createElement('canvas'),ctx=c.getContext('2d');
    c.width=c.height=96;
    ctx.drawImage(img,0,0,96,96);
    const rgba=ctx.getImageData(0,0,96,96).data;
    return rgba[3]===0&&rgba.some((v,i)=>i%4===3&&v>245);
   }),true,id);
  }
  // Verify the face is a native-resolution cutout, preserving the booster at the edge.
  assert.ok(await page.evaluate(async()=>{
   const [main,face]=['main','face'].map(id=>document.querySelector('[data-image='+id+'] img'));
   await Promise.all([main.decode(),face.decode()]);
   if(face.naturalWidth!==348||face.naturalHeight!==348)return false;
   const pixels=(image,x,y)=>{
    const c=document.createElement('canvas');
    c.width=c.height=348;
    const ctx=c.getContext('2d');
    ctx.drawImage(image,x,y,348,348,0,0,348,348);
    return ctx.getImageData(0,0,348,348).data;
   };
   const expected=pixels(main,528,234);
   return pixels(face,0,0).every((v,i)=>v===expected[i]);
  }));
  await page.goto('http://127.0.0.1:'+(process.env.AEGIS_STUDIO_PORT||4179)+'/mech-viewer.html?id=09-fenrir#card');
  await page.waitForSelector('fieldset:enabled');
  assert.equal(await page.getAttribute('[data-image=card]','aria-pressed'),'true');
  await frame();
  const body=await pixels();
  await page.click('#frames [value=claw]');
  await frame();
  const hand=await pixels();
  assert.ok(hand!==body&&await page.isDisabled('#seek'));
  await page.fill('#yaw','125');
  await frame();
  assert.ok(hand!==await pixels());
  await page.click('#frames [value=card]');
  await frame();
  assert.ok(await page.isEnabled('#seek')&&body===await pixels());
  for(const [width,height] of [[400,825],[720,360]]){
   await page.setViewportSize({width,height});
   assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth&&[...document.querySelectorAll('aside button')].every(b=>b.scrollWidth<=b.clientWidth+1&&b.scrollHeight<=b.clientHeight+1)));
  }
  await page.click('#check');
  await page.waitForSelector('figure canvas');
  await page.check('#compact');
  for(const id of ['hover','boost','rend','hit','down']){
   await page.selectOption('select',id);
   await page.setChecked('#fx',id==='boost');
   const count=await page.locator('figure canvas').evaluateAll(nodes=>nodes.filter(c=>
    c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v)
   ).length);
   assert.equal(count,8,id);
  }
  assert.deepEqual(errors,[]);
 }finally{await page.close()}
}
