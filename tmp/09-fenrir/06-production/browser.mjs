import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

export async function check(browser){
 const page=await browser.newPage({viewport:{width:1420,height:990},reducedMotion:'reduce'});
 const errors=[];
 page.setDefaultTimeout(10000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
 const root='http://127.0.0.1:4179/';
 const url=root+'tmp/09-fenrir/';
 const $=sel=>page.locator(sel);
 const shot=async name=>page.screenshot({path:'test-output/fen-'+name+'.png',fullPage:true});
 const redraw=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 const input=async(sel,v)=>{
  await $(sel).evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input'))},v);
  await redraw();
 };
 const pixels=async sel=>$(sel).evaluateAll(cs=>cs.map(c=>{
  const w=c.width,h=c.height;
  const p=c.getContext('2d').getImageData(0,0,w,h).data;
  let count=0,edge=0,sum=0;
  for(let i=0;i<w*h;i++)if(p[i*4+3]){
   count++;sum+=i*p[i*4];
   if(i%w===0||i%w===w-1||i<w||i>=w*(h-1))edge++;
  }
  return {count,edge,sum};
 }));
 const checkPixels=async n=>{
  const p=await pixels('canvas:visible');
  assert.equal(p.length,n);
  for(const c of p)assert.ok(c.count>350&&!c.edge,JSON.stringify(c));
  return p.map(c=>c.sum);
 };
 try{
  await page.goto(url+'compare.html');
  await page.waitForSelector('.stats:not([hidden])');
  await page.waitForFunction(()=>document.querySelector('.ref img').naturalWidth>0);
  await redraw();
  assert.equal(await $('#match').innerText(),'28 / 28');
  await checkPixels(2);
  await shot('final');
  const original=await checkPixels(2);
  await $('#baseline').selectOption('3');await redraw();
  const first=await checkPixels(2);
  assert.equal(first[0],original[0]);
  assert.notEqual(first[1],original[1]);
  await $('#baseline').selectOption('4');await redraw();
  const f07=await checkPixels(2);
  assert.notEqual(f07[1],original[1]);
  await $('#baseline').selectOption('5');await redraw();
  assert.notEqual((await checkPixels(2))[1],original[1]);
  await $('#baseline').selectOption('6');await redraw();
  assert.notEqual((await checkPixels(2))[1],original[1]);
  await $('#baseline').selectOption('7');await redraw();
  assert.notEqual((await checkPixels(2))[1],original[1]);
  await $('#baseline').selectOption('8');await redraw();
  assert.deepEqual(await checkPixels(2),original);
  for(const k of ['neck','gripL','gripR','boosterL','mantleL','waist','hips','kneeL']){
   await $('#detail').selectOption(k);await redraw();
   const zoomed=await pixels('canvas:visible');
   assert.equal(zoomed.length,2);
   zoomed.forEach((v,i)=>assert.ok(v.count>5000&&v.sum!==original[i]));
  }
  await $('#detail').selectOption('');await redraw();
  assert.deepEqual(await checkPixels(2),original);
  await $('[data-clip=rend]').click();await input('#seek',470);
  const strike=await checkPixels(2);
  await input('#seek',1000);
  (await checkPixels(2)).forEach((s,i)=>assert.notEqual(s,strike[i]));
  await input('#seek',470);assert.deepEqual(await checkPixels(2),strike);
  await $('#group').click();
  await $('#neutral').click();
  await $('#bones').click();
  await redraw();
  assert.equal(await $('canvas:visible').count(),3);
  await $('#bones').click();
  for(const angle of ['0','90','180','top']){
   await $('[data-angle="'+angle+'"]').click();await redraw();await checkPixels(3);
  }
  await $('#reset').click();await $('#hover').click();await $('#pair').click();await redraw();
  await $('.cards').screenshot({path:'test-output/fen-close.png'});
  const box=await $('.fen canvas').boundingBox();
  await page.mouse.move(box.x+40,box.y+60);await page.mouse.down();
  await page.mouse.move(box.x+141,box.y+111,{steps:3});await page.mouse.up();
  assert.notEqual(await $('#yaw').inputValue(),'32');
  const before=await $('#yaw').inputValue();
  await $('#spin').click();
  await page.waitForFunction(previous=>document.querySelector('#yaw').value!==previous,before);
  await $('#pause').click();await $('#reset').click();
  await $('[data-clip=rend]').click();await $('#peak').click();await redraw();
  assert.equal(await $('#seek').inputValue(),'470');
  await input('#yaw',56);
  await $('.fen').screenshot({path:'test-output/fen-strike.png'});
  const peak=await checkPixels(1);
  await input('#seek',0);assert.notDeepEqual(await checkPixels(1),peak);
  await input('#seek',470);assert.deepEqual(await checkPixels(1),peak);
  await $('#fx').click();await redraw();assert.notDeepEqual(await checkPixels(1),peak);
  await $('#fx').click();await $('#reset').click();await $('#hover').click();await $('#evolution').click();
  await page.setViewportSize({width:400,height:844});await redraw();
  await shot('final-mobile');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),400);
  for(const clip of ['hover','boost','rend','hit','down']){
   await $('[data-clip='+clip+']').click();await $('#peak').click();
   for(const a of [0,45,90,135,180,-135,-90,-45]){
    await input('#yaw',a);await checkPixels(2);
   }
  }
  for(const name of ['parts','profiles','final']){
   await page.goto(url+'02-blueprint/'+name+'.svg');
   assert.equal(await $('svg').count(),1);
   await $('svg').evaluate(svg=>{svg.setAttribute('width','790');svg.setAttribute('height','800')});
   await $('svg').screenshot({path:'test-output/fen-'+name+'-plan.png'});
  }
  await page.goto(url+'hand.html');
  await page.waitForSelector('.hands canvas');
  await page.waitForSelector('[role=status]',{state:'hidden'});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),400);
  for(const side of ['L','R']){
   await $('#side').selectOption(side);
   const rendered=[];
   for(const pose of [0,32,55,100]){
    await $('[data-pose="'+pose+'"]').click();
    rendered.push((await checkPixels(4))[1]);
   }
   assert.equal(new Set(rendered).size,4);
   await input('#yaw',44);await input('#tilt',-37);await checkPixels(4);
   await $('#reset').click();
   assert.equal((await checkPixels(4))[1],rendered[3]);
  }
  await page.goto(root+'mech-check.html?draft=09-fenrir');
  await page.waitForSelector('figure canvas');
  await $('#compact').check();
  for(const clip of ['hover','boost','rend','hit','down']){
   await page.selectOption('select',clip);await $('#peak').click();
   await checkPixels(8);
   if(clip==='hover'||clip==='rend')await shot('field-'+clip);
  }
  assert.deepEqual(errors,[]);
  console.log('Fenrir OK · desktop / 400px / 5 clips × 8 views / projected and field sizes');
 }finally{await page.close()}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH).href);
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 try{await check(browser)}finally{await browser.close()}
}
