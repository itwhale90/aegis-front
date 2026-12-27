import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,unlink,rm,symlink} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {pageCatalog} from '../../studio/page-catalog.mjs';
import {available,alphaURL,alpha2URL} from '../../studio/services.mjs';

const atlas={id:'atlas',name:'기록실',category:'world',status:'active',source:'story/atlas/index.html',url:'/story/atlas/index.html',display:'embedded',tags:['설정']};
async function fixture(t,registry){
 const root=await mkdtemp(join(tmpdir(),'aegis-studio-catalog-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 async function add(file,data=''){
  await mkdir(dirname(join(root,file)),{recursive:true});
  await writeFile(join(root,file),data);
 }
 await add('studio/pages.json',JSON.stringify(registry));
 return {root,add};
}

test('Studio keeps multiple scene URLs, probes once, and discovers local pages on refresh',async t=>{
 const {root,add}=await fixture(t,[atlas,{...atlas,id:'cast',url:atlas.url+'?id=01#cast'}]);
 await Promise.all([atlas.source,'story/계획 초안.md','기획문서/새 문서.md','README.md','web/pages/lesson.html','godot/alpha2/web-index.html',
  '.git/secret.html','test-output/generated.html','dist/build.html','tools/node_modules/pkg/index.html','tools/.local/private.md'].map(p=>add(p)));
 const checks=[];
 const {pages,docs,issues}=await pageCatalog(root,async url=>{checks.push(url);return true});
 assert.deepEqual(issues,[]);
 assert.deepEqual(checks,[atlas.url]);
 assert.equal(pages.length,4);
 assert.equal(pages.find(p=>p.id==='cast').url,atlas.url+'?id=01#cast');
 assert.equal(pages.find(p=>p.kind==='template').health,'unknown');
 assert.equal(pages.find(p=>p.url==='/lesson.html').registered,false);
 assert.deepEqual(docs.sort(),['README.md','story/계획 초안.md','기획문서/새 문서.md'].sort());
 await unlink(join(root,'web/pages/lesson.html'));
 await add('archive/web-prototypes/example.html','<title>기체 비교</title>');
 const next=await pageCatalog(root);
 assert.equal(next.pages.some(p=>p.url==='/lesson.html'),false);
 assert.equal(next.pages.find(p=>p.url==='/example.html').status,'archived');
 assert.equal(next.pages.find(p=>p.url==='/example.html').name,'기체 비교');
});

test('Studio reports duplicate IDs, external addresses and missing or conflicting sources without probing them',async t=>{
 const {root,add}=await fixture(t,[atlas,atlas,{...atlas,id:'bad',url:'https://example.invalid/'},
  {...atlas,id:'hidden',source:'.git/test.html',url:'/.git/test.html'},
  {...atlas,id:'tool',source:'web/pages/tool.html',url:'/tool.html'}]);
 await add('web/pages/tool.html');
 await add('archive/web-prototypes/tool.html');
 const {pages,issues}=await pageCatalog(root,()=>assert.fail('invalid probe'));
 assert.equal(pages.filter(p=>p.health==='conflict').length,2);
 assert.equal(pages.find(p=>p.id==='atlas').health,'missing');
 assert.ok(issues.some(i=>i.includes('중복 ID')));
 assert.equal(issues.filter(i=>i.includes('잘못된')).length,2);
});

test('Studio excludes directory links and keeps registration status separate from HTTP health',async t=>{
 const {root,add}=await fixture(t,[atlas]);
 await add(atlas.source);
 await add('.hidden/private.html');
 await symlink(join(root,'.hidden'),join(root,'linked'),'junction');
 const {pages,issues}=await pageCatalog(root,async()=>false);
 assert.equal(pages.length,1);
 assert.equal(pages[0].status,'active');
 assert.equal(pages[0].health,'missing');
 assert.ok(issues[0].includes('연결 실패'));
});

test('Alpha 2 and Alpha endpoints check independent service identities',async t=>{
 t.mock.method(globalThis,'fetch',async()=>new Response('<title>AEGIS FRONT · ALPHA 2 · 전술 작전실</title>'));
 assert.equal(await available(alpha2URL),true);
 assert.equal(await available(alphaURL),false);
 assert.equal(await available('https://example.invalid/'),false);
 assert.equal(fetch.mock.callCount(),2);
});
