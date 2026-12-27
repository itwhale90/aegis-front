// npm start on 4179. Each flow uses a disposable context in the same Chromium.
import './chromium-cache.mjs';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {initial} from '../../core/maps/stages.mjs';
import {check as checkModels} from './browser-mech-pipeline.mjs';
import {check as checkCombat} from './browser-command-impact.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_PATH?pathToFileURL(process.env.PLAYWRIGHT_PATH).href:'playwright');
const out='test-output/browser-current/';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:860}});
 const errors=[];
 page.setDefaultTimeout(15000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',res=>{if(res.status()>=400&&!res.url().endsWith('/favicon.ico'))errors.push(res.url())});
 const origin='http://127.0.0.1:4179/';
 const shot=name=>page.screenshot({path:out+name+'.png'});
 const idle=()=>page.waitForFunction(()=>document.body.dataset.busy==='false');
 // Migrate a pre-factory save once and verify both slots through the game menu.
 await page.addInitScript(s=>{
  if(!localStorage.getItem('aegis-front:v1'))localStorage.setItem('aegis-front:v1',JSON.stringify(s));
 },initial());
 await page.goto(origin);await idle();
 assert.deepEqual(await page.evaluate(()=>['aegis-front:v1','aegis-front:other-battle:v1'].map(k=>JSON.parse(localStorage.getItem(k)).mapId)),['factory','legacy']);
 await page.click('#open-game-menu');await page.click('#resume-other');await idle();
 await page.waitForSelector('#board [data-unit=a1]');
 assert.equal(await page.locator('#board [data-unit=a6]').count(),0);
 await page.goto(origin);await idle();
 await page.waitForSelector('#board [data-unit=a6] canvas');
 await shot('factory');
 await page.click('#open-game-menu');
 const atlas=page.locator('#story-atlas-link');
 assert.ok(await atlas.isVisible());
 const url=new URL(await atlas.getAttribute('href'),origin);
 await page.click('a[href="tools/foundry/index.html"]');
 await page.waitForSelector('#export:enabled');
 assert.match(await page.textContent('#chassis'),/C 중장갑 대기 · B\+D\+B 부유 \/ C 도약/);
 for(const frame of ['light','standard','heavy']){
  await page.click('[data-frame="'+frame+'"]');
  await page.waitForSelector('#export:enabled');
  await page.selectOption('#part-weapon','rifle');
  await page.waitForSelector('#export:enabled');
  const recipe=await page.evaluate(()=>JSON.parse(localStorage.getItem('aegis-foundry:recipe:v2')));
  assert.equal(recipe.frame,frame);assert.equal(recipe.parts.weapon,'rifle');
 }
 await shot('foundry');
 await page.goto(url.href);
 await page.click('nav a[href="#cast"]');
 await page.locator('.net-node').last().click();
 await page.waitForSelector('.chart.focused .net-node.chosen');
 const selected=await page.locator('.net-node.chosen').getAttribute('data-person');
 const edges=await page.locator('.bond').evaluateAll(nodes=>nodes.map(n=>[n.dataset.a,n.dataset.b,!n.classList.contains('muted')]));
 assert.ok(edges.some(e=>e[2])&&edges.some(e=>!e[2]));
 for(const [a,b,lit] of edges)assert.equal(lit,a===selected||b===selected);
 await shot('atlas');
 await page.click('nav a[href="#prologue"]');
 await page.waitForSelector('main img[src*="CG-"]');
 await page.locator('main img[src*="CG-"]').first().evaluate(img=>img.decode());
 await shot('prologue');
 await page.click('nav a[href="#library"]');
 await page.locator('main [data-doc]').first().click();
 await page.waitForFunction(()=>document.querySelector('#reader[open] .paper')?.innerText.length>100);
 assert.deepEqual(errors,[]);
 await page.close();
 console.log('PASS factory, legacy save, SD-02 frames, atlas, prologue and archive documents');
 await checkModels(browser);
 await checkCombat(browser);
 console.log('PASS codex, map editor, test battle, combat effects and camera');
} finally {await browser.close()}
