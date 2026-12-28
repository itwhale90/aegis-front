import './chromium-cache.mjs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_PATH?pathToFileURL(process.env.PLAYWRIGHT_PATH).href:'playwright');
const browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:1150,height:840}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
 await page.goto('http://127.0.0.1:'+(process.env.AEGIS_STUDIO_PORT||4179)+'/studio/#audio');
 await page.waitForSelector('.aud-row',{timeout:6000});
 assert.equal(await page.locator('.aud-row').count(),8);
 for(const which of ['bgm','sfx','both']){
  const button=page.locator('[data-listen='+which+']');
  await button.click();
  await page.waitForTimeout(450);
  assert.equal(await button.getAttribute('aria-pressed'),'true');
 }
 await page.screenshot({path:'test-output/sound-lab.png'});
 await page.click('.aud-stop');
 const row=page.locator('.aud-row').first();
 for(const b of [0,1]){
  const button=row.locator('.aud-pair button').nth(b);
  await button.click();await page.waitForTimeout(250);
  assert.equal(await button.getAttribute('aria-pressed'),'true');
 }
 await row.locator('input').press('ArrowLeft');
 assert.ok(await page.locator('.aud-save').isEnabled());
 await row.locator('.aud-level button').click();
 assert.ok(await page.locator('.aud-save').isDisabled());
 // Exercise the same file-backed editor on an isolated copy only.
 const {createAudioCatalog}=await import('../../studio/local/audio.mjs');
 const {mkdir,copyFile}=await import('node:fs/promises');
 const {join}=await import('node:path');
 const root=join(process.cwd(),'test-output','studio-audio-isolated');
 await mkdir(join(root,'art/audio'),{recursive:true});
 await copyFile('art/audio/catalog.json',join(root,'art/audio/catalog.json'));
 const copy=createAudioCatalog(root);
 await page.route('**/studio/api/audio*',async route=>{
  const save=route.request().url().endsWith('audio-save');
  await route.fulfill({json:save?await copy.save(route.request().postDataJSON()):await copy.read()});
 });
 await page.reload();
 const slider=row.locator('input');
 const prev=Number(await slider.inputValue());
 await slider.press(prev===6?'ArrowLeft':'ArrowRight');
 const expected=await slider.inputValue();
 await page.click('.aud-save');
 await page.waitForFunction(()=>!document.querySelector('.aud-run').disabled);
 await page.reload();
 assert.equal(await slider.inputValue(),expected);
 await page.click('[data-kind=bgm]');
 assert.equal(await page.locator('.aud-row:visible').count(),2);
 await page.setViewportSize({width:390,height:800});
 await page.waitForTimeout(250);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.deepEqual(errors,[]);
 console.log('PASS Studio audio');
}finally{await browser.close()}
