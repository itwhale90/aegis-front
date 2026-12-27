import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {targetsFor} from '../../studio/targets.mjs';

const registry=JSON.parse(readFileSync(new URL('../../studio/pages.json',import.meta.url)));
const pages=registry.map(p=>({...p,kind:'page',registered:true}));
const gallery=JSON.parse(readFileSync(new URL('../../assets/special-mechs/gallery.json',import.meta.url)));
const {targets,match}=targetsFor(pages,gallery.entries);

test('Studio splits gallery models and scene targets without relying on registry order',()=>{
 const atlas='/story/atlas/index.html#prologue/';
 assert.equal(match(atlas+'02').name,'프롤로그 · 02');
 assert.equal(match(atlas+'06').category,'story');
 assert.notEqual(match(atlas+'02').url,match(atlas+'06').url);
 const reg='/mech-viewer.html?id=05-regulus';
 assert.equal(match(reg+'#main').url,reg+'#main');
 assert.match(targets.get(reg).name,/레귤루스/);
 assert.match(targets.get('/mech-check.html?id=09-fenrir').name,/펜리르/);
});

test('Studio dynamic tabs stay within the registered embedded paths and known models',()=>{
 for(const key of ['/mech-viewer.html?id=unknown','/tools/foundry/../index.html','/studio/','/terrain-lab.html',
  '/','//example.com/mech-viewer.html','https://example.com','/deleted.html','/tools/foundry/index.html\\other']){
  assert.equal(match(key),undefined,key);
 }
});
