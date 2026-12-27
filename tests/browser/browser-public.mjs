// Check only the generated site. Never fall back to developer files or the network.
import './chromium-cache.mjs';
import {pathToFileURL} from 'node:url';
import {existsSync,readdirSync,statSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import assert from 'node:assert/strict';

const root=resolve('dist');
const pages=readdirSync(root,{recursive:true}).filter(f=>f.endsWith('.html')).map(f=>f.replaceAll('\\','/'));
for(const name of ['index.html','mech-gallery.html','map-editor.html'])assert.ok(pages.includes(name),name);
for(const privatePath of ['studio','production','docs','기획문서','story','archive','tmp','.local','test-output','tools/foundry','art/characters','art/events']){
 assert.ok(!existsSync(resolve(root,privatePath)),'Private input in dist: '+privatePath);
}
const query={'mech-viewer.html':'?id=05-regulus','mech-check.html':'?id=05-regulus','mech-lineup.html':'?unit=velka'};
const {chromium}=await import(process.env.PLAYWRIGHT_PATH?pathToFileURL(process.env.PLAYWRIGHT_PATH).href:'playwright');
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1120,height:760},serviceWorkers:'block'});
 const origin='http://localhost:5284/';
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const req=new URL(route.request().url());
  const f=resolve(root,'.'+decodeURIComponent(req.pathname));
  if(req.origin+'/'!==origin||!f.startsWith(root+sep)||!existsSync(f)||!statSync(f).isFile()){
   if(req.pathname!=='/favicon.ico')errors.push(req.href);
   return route.fulfill({status:404,body:'Not found'});
  }
  return route.fulfill({path:f,...(/\.m?js$/.test(f)?{contentType:'text/javascript'}:{})});
 });
 for(const p of pages){
  await page.goto(origin+p+(query[p]??''),{waitUntil:'networkidle',timeout:20000});
  if(p==='index.html'){
   await page.click('#open-game-menu');
   assert.equal(await page.locator('#story-atlas-link,a[href*="tools/foundry"],a[href*="studio/"]').count(),0);
  }
  assert.deepEqual(errors,[],p+' '+errors.join(', '));
 }
 console.log('Public pages loaded:',pages.length);
}finally{await browser.close()}
