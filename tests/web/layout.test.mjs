import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {posix} from 'node:path';

const root=fileURLToPath(new URL('../../',import.meta.url));
const pageRoot='web/pages/';
const pages=readdirSync(posix.join(root,pageRoot)).filter(name=>name.endsWith('.html'));
const archive='archive/web-prototypes/';
const studies=readdirSync(posix.join(root,archive)).filter(name=>name.endsWith('.html'));
const files=new Set(pages);
for(const page of studies)files.add(archive+page);
for(const dir of ['core','web/src','tools','mechs','assets/three','production/parts','tmp/initial-mechs/models']){
 for(const entry of readdirSync(posix.join(root,dir),{recursive:true})){
  files.add(dir+'/'+entry.replaceAll('\\','/'));
 }
}
// The local server and the public build mount web/pages at the root URL.
const read=file=>readFileSync(posix.join(root,pages.includes(file)?pageRoot+file:file),'utf8');
const scripts=new Set(readdirSync(posix.join(root,'scripts'),{recursive:true}).map(name=>'scripts/'+name.replaceAll('\\','/')));

test('보관한 시안의 기존 주소와 작전 메뉴의 로컬 링크를 유지한다',()=>{
 const names=new Set([...pages,...studies]);
 assert.equal(names.size,pages.length+studies.length,'루트 화면과 보관 화면의 이름이 겹침');
 assert.ok(studies.includes('walk-preview.html'));
 for(const page of [...pages,...studies]){
  const html=read(studies.includes(page)?archive+page:page);
  for(const [,target] of html.matchAll(/href="(?:\.\/)?([a-z0-9-]+\.html)\b/g)){
   assert.ok(names.has(target),page+' → '+target);
  }
 }
 const menu=read('index.html');
 for(const file of ['story/atlas/index.html','tools/foundry/index.html']){
  assert.ok(menu.includes('href="'+file+'"'));
  assert.ok(read(file).length);
 }
});

test('화면과 내부 프레임의 스크립트·스타일 경로가 대소문자까지 일치한다',()=>{
 for(const file of files){
  if(!/\.(html|mjs)$/.test(file))continue;
  // srcdoc inherits its containing page's base URL, not the module directory.
  for(const [,url] of read(file).matchAll(/(?:href|src)=["']([.\w/-]+\.(?:mjs|css))["']/g)){
   const base=file.endsWith('.html')&&!file.startsWith(archive)?posix.dirname(file):'.';
   assert.ok(files.has(posix.join(base,url)),file+' → '+url);
  }
 }
});

test('상대 경로로 연결된 모듈이 존재하고 실전 코드는 비교 도구를 불러오지 않는다',()=>{
 for(const file of files){
  if(!file.endsWith('.mjs'))continue;
  for(const [,url] of read(file).matchAll(/(?:from\s*|import\s*\(?\s*)['"](\.\.?\/[^'"]+\.(?:mjs|js))['"]/g)){
   const target=posix.join(posix.dirname(file),url);
   const production=file.includes('/06-production/')&&target.startsWith('scripts/');
   assert.ok(production?scripts.has(target):files.has(target),file+' → '+target);
   if(file.startsWith('core/'))assert.ok(target.startsWith('core/'),file+' → '+target);
   if(file.startsWith('web/src/'))assert.ok(!target.startsWith('tools/'),file+' → '+target);
  }
 }
});
