import './chromium-cache.mjs';
import {pathToFileURL} from 'node:url';
import {mkdir,mkdtemp,copyFile,readFile,writeFile,rm} from 'node:fs/promises';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {createStudioAPI} from '../../studio/local/api.mjs';
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_PATH?pathToFileURL(process.env.PLAYWRIGHT_PATH).href:'playwright');
const base='http://127.0.0.1:'+(process.env.AEGIS_STUDIO_PORT||4179)+'/studio/';
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});

// Never point the write test at the developer's live Studio session.
async function editCopy(){
 const root=await mkdtemp(join(tmpdir(),'studio-browser-'));
 const source='godot/alpha2/game/story/dialogue.ko.json',file=join(root,source);
 const preview=await browser.newPage();
 preview.setDefaultTimeout(8000);
 const server=createServer(async(req,res)=>{
  const path=req.url;
  if(path==='/studio/api/review')return res.writeHead(200,{'Content-Type':'application/json'}).end('{"scenes":[]}');
  if(path.startsWith('/studio/api/'))return api(req,res,path.slice('/studio/api/'.length));
  if(path==='/studio/')return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(
   '<main></main><script type="module">import {mountWorkspace} from "./workbench.mjs";mountWorkspace(document.querySelector("main"),location.hash.slice(1)||"editor",{notify:()=>{}})</script>');
  if(['/studio/workbench.mjs','/studio/icons.mjs','/studio/editor-ui.mjs','/studio/writing.mjs'].includes(path))
   return res.writeHead(200,{'Content-Type':'text/javascript'}).end(await readFile(path.slice(1)));
  res.writeHead(404).end();
 });
 let api;
 try{
  await mkdir(dirname(file),{recursive:true});await copyFile(source,file);
  const original=await readFile(file);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const {port}=server.address();
  api=createStudioAPI(root,port);
  await preview.goto('http://127.0.0.1:'+port+'/studio/');
  const input=preview.locator('[data-key="06_ask"]'),before=await input.inputValue();
  await input.fill('복제본 저장 확인');
  await preview.click('[data-check]');
  await preview.click('dialog[open] .primary');
  await preview.click('[data-restore]');
  assert.ok((await readFile(file,'utf8')).includes('복제본 저장 확인'));
  assert.equal(await preview.locator('dialog[open] ins').textContent(),before);
  await preview.click('dialog[open] .primary');
  await preview.waitForFunction(text=>document.querySelector('[data-key="06_ask"]').value===text,before);
  assert.deepEqual(await readFile(file),original);
  for(const name of ['story/drafts/prologue-v2.json','story/guidelines/voices.json']){
   await mkdir(dirname(join(root,name)),{recursive:true});await copyFile(name,join(root,name));
  }
  // Remain testable after every real line has already been published.
  const draftPath=join(root,'story/drafts/prologue-v2.json');
  const copy=JSON.parse(await readFile(draftPath));
  for(const key of ['06_ask','06_stay','11_call'])copy.lines[key]='검증 전용 '+key;
  await writeFile(draftPath,JSON.stringify(copy));
  await preview.goto('about:blank');
  await preview.goto('http://127.0.0.1:'+port+'/studio/#script');
  for(const [type,key] of [['voices','child.tone'],['revision','06_ask']]){
   await preview.click('[data-id="'+type+'"]');
   const target=preview.locator('[data-key="'+key+'"]'),old=await target.inputValue();
   await target.fill('복사본 검증');
   await preview.click('[data-check]');await preview.click('dialog[open] .primary');
   await preview.click('[data-restore]');
   assert.equal(await preview.locator('dialog[open] ins').textContent(),old);
   await preview.click('dialog[open] .primary');
   await preview.waitForFunction(([k,v])=>document.querySelector('[data-key="'+k+'"]').value===v,[key,old]);
  }
  assert.deepEqual(await readFile(file),original);
  const sourceGame=JSON.parse(original).lines;
  const changed=async()=>Object.entries(JSON.parse(await readFile(file)).lines).filter(([k,line])=>line.text!==sourceGame[k].text).map(([k])=>k);
  const stage=preview.locator('[aria-label="장면 선택"]');
  const gameBackups=preview.locator('select[aria-label="게임 백업"]');
  const button=name=>preview.getByRole('button',{name}).first();
  const confirm=async(name)=>{
   const first=await gameBackups.inputValue();
   await button(name).click();
   await preview.click('dialog[open] .primary');
   await preview.waitForFunction(id=>document.querySelector('[aria-label="게임 백업"]')?.value!==id,first);
   await preview.waitForSelector('[aria-label="게임 백업"]:enabled');
  };
  const restoreGame=async()=>{
   await confirm('게임 복원 검토');
   assert.deepEqual(await readFile(file),original);
  };
  await stage.selectOption('프롤로그 06');
  await preview.locator('input[value="06_ask"]').check();
  await button('선택 적용').click();
  await preview.click('dialog[open] button:not(.primary)');
  assert.deepEqual(await changed(),[]);
  await confirm('선택 적용');
  assert.deepEqual(await changed(),['06_ask']);
  await restoreGame();
  await preview.selectOption('[aria-label="화자"]','child');
  await confirm('프롤로그 06 적용');
  const sceneKeys=await changed();
  assert.ok(sceneKeys.includes('06_ask')&&sceneKeys.includes('06_stay')&&sceneKeys.every(k=>k.startsWith('06_')));
  await restoreGame();
  await confirm('전체 적용');
  const draft=JSON.parse(await readFile(join(root,'story/drafts/prologue-v2.json'))).lines;
  assert.deepEqual((await changed()).sort(),Object.keys(draft).filter(k=>draft[k]!==sourceGame[k].text).sort());
  await restoreGame();
  assert.equal(await gameBackups.locator('option').count(),1);
  await confirm('전체 적용');
  await confirm('게임을 수정 전으로');
  const fixed=JSON.parse(await readFile(draftPath)).before;
  for(const [key,line] of Object.entries(JSON.parse(await readFile(file)).lines))
   assert.equal(line.text,fixed[key]??'');
 }finally{
  await preview.close();server.close();
  await rm(root,{recursive:true,force:true,maxRetries:5});
 }
}
try{
 await mkdir('test-output',{recursive:true});
 const page=await browser.newPage({viewport:{width:1350,height:908}});
 const errors=[];
 page.setDefaultTimeout(8500);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400&&r.url()!==base+'api/validate')errors.push(r.status()+' '+r.url())});
 page.on('dialog',d=>d.accept());
 const shot=name=>page.screenshot({path:'test-output/v4-'+name+'.png'});
 const tab=id=>page.goto(base+'#'+id);
 const checkSize=async()=>{
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
   [...document.querySelectorAll('.wb:not([hidden])')].every(b=>b.scrollWidth<=b.clientWidth+1)),'가로 넘침 '+page.url());
 };
 const visible='.wb:not([hidden]) ';
 const field=key=>page.locator(visible+'[data-key="'+key+'"]');
 const select=key=>page.locator(visible+'button[data-id="'+key+'"]').click();
 await page.goto(base+'#home',{waitUntil:'networkidle'});
 await page.locator('#production .production-line').waitFor();await shot('home');
 await page.locator('#production [href="#review"]').click();
 await page.locator('.v2-tab[data-tab=scene]').waitFor();
 await page.locator('.v2-art img').first().evaluate(i=>i.decode());
 await shot('mech');
 await page.locator('.v2-tab[data-tab=pilot]').click();
 await page.locator('.v2-select').selectOption('CH-002');
 await page.locator('.v2-tab[data-tab=scene]').click();
 await page.locator('[data-frame="6"]').click();
 assert.equal(await page.locator('.v2-stage img').getAttribute('alt'),'CG-05C');
 await page.locator('.v2-stage img').evaluate(i=>i.decode());await shot('scene');
 await page.locator('.v2-play').click();
 await tab('editor');
 await field('06_ask').waitFor();
 await page.locator('.ed-actions input').fill('06_ask');
 await field('06_ask').fill('연습용 대사');
 await page.click('[data-check]');await page.waitForSelector('.wb-diff ins');
 await shot('changes');
 await page.locator('dialog[open] button').first().click();
 await tab('review');
 assert.equal(await page.locator('.v2-play').textContent(),'재생');
 await tab('editor');
 assert.equal(await field('06_ask').inputValue(),'연습용 대사');
 await select('images');await field('after.3').selectOption('CG-02');
 await page.locator('img[alt*="01_ask"]').first().evaluate(i=>i.decode());
 await select('stats');await field('S.max').fill('120');
 await page.click('[data-check]');await page.waitForSelector('.ed-msg .warn');
 await select('stage');await field('turnLimit').waitFor();await page.waitForSelector('.wb-map');await shot('stage');
 await tab('ops');await page.waitForSelector('[data-run]');
 await page.click('[data-mode="git"]');await page.waitForSelector('.ops-list');
 await shot('git');
 await page.click('[data-mode="audit"]');
 await page.getByRole('button',{name:'참조 검사',exact:true}).click();
 await page.waitForSelector('.ops-list');
 await page.click('[data-mode="jobs"]');await page.waitForSelector('[data-run]');
 await shot('jobs');
 await tab('script');
 await page.selectOption('[aria-label="장면 선택"]',{label:'프롤로그 06'});
 await field('06_ask').waitFor();
 await shot('writing');
 await page.selectOption('[aria-label="장면 선택"]',{label:'프롤로그 09'});
 await page.getByText('무음 연출 · 09_duel').waitFor();
 const output=page.waitForEvent('download');
 await page.getByText('대본 내려받기 ↓').click();
 const download=await output;
 await download.saveAs('test-output/prologue-v2.md');
 assert.match(await readFile('test-output/prologue-v2.md','utf8'),/08_answer/);
 await page.selectOption('[aria-label="장면 선택"]',{label:'프롤로그 06'});
 await page.locator('.writer-bar strong').waitFor();
 await page.selectOption('[aria-label="장면 선택"]',{label:'프롤로그 01'});
 await page.locator('.writer-before').first().waitFor();
 await page.locator('.wb:not([hidden])').evaluate(host=>host.scrollTop=540);
 await shot('before-after');
 await page.selectOption('[aria-label="장면 선택"]',{label:'프롤로그 06'});
 await page.selectOption('[aria-label="화자"]','child');
 assert.ok(!await field('06_stay').isVisible());
 await select('voices');await field('child.tone').waitFor();
 await shot('voices');
 for(const [width,height] of [[390,844],[844,390]]){
  await page.setViewportSize({width,height});
  for(const key of ['ops','editor','review','script']){
   await tab(key);await page.waitForSelector('.wb:not([hidden])[data-mode="'+key+'"]');await checkSize();
   if(width===390)await shot(key+'-small');
  }
 }
 assert.deepEqual(errors,[]);
 await editCopy();
 console.log('PASS Studio V4 review, scene playback, 4 editor types, validation, isolated save/restore, Git, candidates, responsive layouts');
}finally{await browser.close()}
