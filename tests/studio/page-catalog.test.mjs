import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,unlink,rm,symlink} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {pageCatalog} from '../../studio/page-catalog.mjs';
import {available,alpha2URL} from '../../studio/services.mjs';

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

test('Only the current game endpoint accepts the correct service identity',async t=>{
 t.mock.method(globalThis,'fetch',async()=>new Response('<title>AEGIS FRONT · ALPHA 2 · 전술 작전실</title>'));
 assert.equal(await available(alpha2URL),true);
 assert.equal(await available('http://127.0.0.1:4390/'),false);
 fetch.mock.mockImplementation(async()=>new Response('<title>AEGIS FRONT · ALPHA · 전술 작전실</title>'));
 assert.equal(await available(alpha2URL),false);
 assert.equal(await available('https://example.invalid/'),false);
 assert.equal(fetch.mock.callCount(),2);
});

test('Studio separates itself, templates and archive pages from new tools even on erroneous registration',async t=>{
 const shell={...atlas,id:'studio',source:'studio/index.html',url:'/studio/'};
 const template={...atlas,id:'godot',source:'godot/alpha2/web-index.html',url:'/godot/alpha2/web-index.html'};
 const {root,add}=await fixture(t,[shell,template,atlas,{...atlas,id:'second'}]);
 await Promise.all([shell.source,template.source,atlas.source,'tmp/old.html','archive/web-prototypes/old-study.html','tools/new.html'].map(p=>add(p)));
 const probes=[];
 const {pages,issues}=await pageCatalog(root,async p=>{probes.push(p);return true});
 assert.deepEqual(probes,[atlas.url]);
 assert.deepEqual(pages.filter(p=>p.registered).map(p=>p.id),['atlas']);
 assert.equal(pages.find(p=>p.source===shell.source).kind,'studio');
 assert.equal(pages.find(p=>p.source===template.source).kind,'template');
 assert.deepEqual(pages.filter(p=>p.kind==='page'&&!p.registered&&p.status==='draft').map(p=>p.source),['tools/new.html']);
 assert.equal(issues.filter(i=>i.includes('등록할 수 없는')).length,2);
 assert.ok(issues.some(i=>i.includes('중복 주소')));
});

test('Studio flags archived index aliases shadowed by the live web root',async t=>{
 const {root,add}=await fixture(t,[]);
 await add('web/pages/index.html');
 await add('archive/web-prototypes/index.html');
 const {pages}=await pageCatalog(root);
 assert.equal(pages.find(p=>p.url==='/index.html').health,'conflict');
 assert.equal(pages.some(p=>p.url==='/'),false);
});

test('Studio production registry resolves local pages and excludes retired studies',async()=>{
 const root=fileURLToPath(new URL('../../',import.meta.url));
 const registry=JSON.parse(await readFile(join(root,'studio/pages.json'),'utf8'));
 const {pages,issues}=await pageCatalog(root);
 const live=pages.filter(p=>p.registered);
 assert.equal(live.length,registry.length,issues.join('\n'));
 assert.equal(live.some(p=>p.category==='games'||p.url==='/'),false);
 for(const p of live){
  assert.equal(p.health,'ok',p.source);
  assert.equal(p.kind,'page');
 }
 assert.ok(!live.some(p=>p.source.startsWith('production/drafts/')));
 for(const filename of ['issue','hands']){
  const page=live.find(p=>p.url==='/tools/foundry/'+filename+'.html');
  assert.equal(page?.category,'mecha');
  assert.equal(page?.display,'embedded');
 }
});
