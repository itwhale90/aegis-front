// Check only the generated site. Never fall back to developer files or the network.
import './chromium-cache.mjs';
import {pathToFileURL} from 'node:url';
import {existsSync,readdirSync,statSync,readFileSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import assert from 'node:assert/strict';

const root=resolve('dist');
const hosted=process.argv.includes('--studio');
const pages=readdirSync(root,{recursive:true}).filter(f=>f.endsWith('.html')).map(f=>f.replaceAll('\\','/'));
for(const name of ['index.html','mech-gallery.html','map-editor.html'])assert.ok(pages.includes(name),name);
const excluded=['story/secrets','studio/local','studio/api','studio/editor-ui.mjs','studio/ops-ui.mjs','studio/launch.mjs','studio/services.mjs','studio/alpha.json','server.mjs','archive','tmp','.local','test-output','godot','.git','에이전트'];
if(!hosted)excluded.push('studio','production','docs','기획문서','story','tools/foundry','art/characters','art/events');
for(const privatePath of excluded){
 assert.ok(!existsSync(resolve(root,privatePath)),'Private input in dist: '+privatePath);
}
if(hosted){
 for(const path of ['production/drafts','tools/foundry/frames/air.html','tools/foundry/examples/index.html','art/concepts','art/characters/style-study'])assert.ok(!existsSync(resolve(root,path)),path);
 const catalog=JSON.parse(readFileSync(resolve(root,'studio/pages.json')));
 assert.ok(catalog.hosted);
 assert.deepEqual(catalog.issues,[]);
 assert.deepEqual(catalog.pages.filter(p=>p.registered).map(p=>p.id),JSON.parse(readFileSync('studio/pages.json')).map(p=>p.id));
 for(const file of catalog.docs)assert.ok(existsSync(resolve(root,file)),file);
 assert.ok(!readdirSync(root,{recursive:true}).some(f=>/\.(blend|cmd|ps1|py|bat)$/.test(f)));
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
  const f=resolve(root,'.'+decodeURIComponent(req.pathname)+(req.pathname.endsWith('/')?'index.html':''));
  if(req.origin+'/'!==origin||!f.startsWith(root+sep)||!existsSync(f)||!statSync(f).isFile()){
   if(req.pathname!=='/favicon.ico')errors.push(req.href);
   return route.fulfill({status:404,body:'Not found'});
  }
  return route.fulfill({path:f,...(/\.m?js$/.test(f)?{contentType:'text/javascript'}:/\.html$/.test(f)?{contentType:'text/html; charset=utf-8'}:{})});
 });

 for(const p of pages){
  await page.goto(origin+p+(query[p]??''),{waitUntil:'networkidle',timeout:30000});
  if(p==='index.html'){
   assert.equal(await page.getAttribute('#launch','href'),'https://aegis-front-alpha2.vercel.app/');
   assert.equal(await page.locator('#story-atlas-link,a[href*="tools/foundry"]').count(),0);
   assert.equal(await page.locator('a[href="studio/"]').count(),Number(hosted));
  }
  if(p==='studio/index.html'){
   await page.locator('body.hosted #quick a').first().waitFor();
   await page.goto(origin+'studio/#review');
   await page.locator('.v2-tab[data-tab=scene]').click();
   await page.locator('.v2-stage').waitFor();
   for(const mode of ['editor','ops']){
    await page.goto(origin+'studio/#'+mode);
    await page.locator('.pane:not([hidden]) .wb-card h2').filter({hasText:'로컬 PC'}).waitFor();
   }
   await page.locator('a.gold[href="#games"]').click();
   assert.equal(await page.locator('#alpha2').getAttribute('href'),'https://aegis-front-alpha2.vercel.app/');
   await page.goto(origin+'studio/#open/'+encodeURIComponent('/기획문서/05_UI/17_AEGIS FRONT STUDIO 통합 운영툴 기획서.md'));
   await page.locator('.pane:not([hidden]) h1').filter({hasText:'통합 운영툴'}).waitFor();
   await page.goto(origin+'studio/#open/'+encodeURIComponent('/story/atlas/index.html#library'));
   const frame=page.frameLocator('.pane:not([hidden]) iframe');
   await frame.locator('[data-doc="world/01_세계관.md"]').first().waitFor();
   assert.equal(await frame.locator('[data-doc^="secrets/"]').count(),0);
   await page.goto(origin+'studio/#open/'+encodeURIComponent('/tools/foundry/index.html'));
   await page.frameLocator('.pane:not([hidden]) iframe').locator('#export:enabled').waitFor();
  }
  if(p==='tools/foundry/index.html')await page.locator('#export:enabled').waitFor();
  if(hosted)console.log('Checked',p,errors.length);
  else assert.deepEqual(errors,[],p+' '+errors.join(', '));
 }
 assert.deepEqual(errors,[]);
 console.log('Public pages loaded:',pages.length);
}finally{await browser.close()}
