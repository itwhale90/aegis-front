import './chromium-cache.mjs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_PATH?pathToFileURL(process.env.PLAYWRIGHT_PATH).href:'playwright');
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1270,height:860}});
 page.setDefaultTimeout(20000);
 const origin='http://127.0.0.1:4179';
 const errors=[];
 browser.contexts()[0].on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/studio/',{waitUntil:'networkidle'});
 const shot=id=>page.screenshot({path:'test-output/studio-'+id+'.png',fullPage:true});
 await shot('home');
 const local=(await (await page.request.get(origin+'/studio/alpha.json')).json()).ready;
 assert.equal(await page.locator('#alpha').getAttribute('href'),local?'http://127.0.0.1:4390/':'https://aegis-front-alpha.vercel.app/');
 for(const n of ['02','03','04','01']){
  await page.click('#next');assert.equal(await page.textContent('#slide'),n);
  await page.locator('#scene').evaluate(el=>el.decode());
 }
 await page.click('#prev');assert.equal(await page.textContent('#slide'),'04');
 await page.click('#next');
 const urls=new Set(await page.locator('main a').evaluateAll(as=>as.map(a=>a.href)));
 for(const [link,selector] of [['/tools/foundry/index.html','#export:enabled'],['/mech-gallery.html','img'],['/map-editor.html','svg'],['/story/atlas/index.html','main'],['/','#board [data-unit=a6]']]){
  const [child]=await Promise.all([page.waitForEvent('popup'),page.click('#home a[href="'+link+'"]')]);
  await child.waitForSelector(selector,{timeout:30000});await child.close();
 }
 await page.click('nav a[href="#tools"]');
 const [review]=await Promise.all([page.waitForEvent('popup'),page.click('#tools a[href*="mech-detail"]')]);
 await review.waitForSelector('#sheet canvas');await review.close();
 await page.click('nav a[href="#home"]');
 await page.setViewportSize({width:390,height:844});await shot('mobile');
 for(const id of ['tools','world','library']){
  await page.click('nav a[href="#'+id+'"]');
  await page.waitForSelector('#'+id);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 await page.waitForSelector('#results button');
 const {docs,prototypes}=await (await page.request.get(origin+'/studio/catalog.json')).json();
 for(const item of docs.concat(prototypes))urls.add(origin+'/'+item);
 await page.locator('#results button').first().click();await page.waitForSelector('dialog[open] table');
 await page.screenshot({path:'test-output/studio-guide.png'});await page.keyboard.press('Escape');
 await page.fill('#search','기체');await page.locator('#results button').first().click();
 await page.waitForSelector('dialog[open]');assert.ok((await page.textContent('dialog article')).length>30);
 await page.keyboard.press('Escape');await page.click('[data-mode=prototypes]');
 assert.equal(await page.locator('#results a').count(),prototypes.length);
 await page.click('nav a[href="#home"]');await page.click('#help');await page.waitForSelector('dialog[open]');
 for(const url of urls){
  if(new URL(url).origin!==origin)continue;
  const r=await page.request.get(url);
  assert.ok(r.ok(),url);await r.dispose();
 }
 for(const [path,target] of [['/web/pages/mech-gallery.html?q=abc','/mech-gallery.html?q=abc'],['/src/battle/roster.mjs','/core/battle/roster.mjs'],['/src/ui/style.css','/web/src/ui/style.css'],['/production/drafts/09-fenrir/mech.json','/tmp/09-fenrir/mech.json']]){
  const r=await page.request.get(origin+path);
  assert.ok(r.ok(),path);assert.equal(r.url(),origin+target);
 }
 for(const path of ['/.git/config','/.local/','/%2egit/config'])assert.equal((await page.request.get(origin+path)).status(),404);
 assert.deepEqual(errors,[]);
 console.log('STUDIO PASS',docs.length,'docs',prototypes.length,'prototypes, 6 launched pages, desktop + mobile');
}finally{await browser.close()}
