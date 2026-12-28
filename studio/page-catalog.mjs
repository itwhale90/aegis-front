import {open,readdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';

const excluded=new Set(['node_modules','vendor','dist','build','exports','out','runtime','test-output','coverage','review']);
const categories=new Set(['games','mecha','characters','world','story','combat','maps','library']);
const statuses=new Set(['active','draft','review','legacy','archived']);
const displays=new Set(['embedded','reader','external']);

// Walk only real directories. Junctions and symlinks do not contribute files to the catalog.
async function discover(root,issues){
 const html=[],docs=[];
 let hasRegistry=false;
 async function walk(dir){
  let entries;
  try{entries=await readdir(join(root,dir),{withFileTypes:true})}
  catch{issues.push('목록 조회 실패 · '+dir);return}
  await Promise.all(entries.map(entry=>{
   const name=entry.name,source=dir?dir+'/'+name:name;
   if(name.startsWith('.')||/[:\\]/.test(name))return;
   if(entry.isDirectory()){
    if(!excluded.has(name.toLowerCase()))return walk(source);
   }else if(entry.isFile()){
    if(source==='studio/pages.json')hasRegistry=true;
    if(name.endsWith('.html'))html.push(source);
    if(name.endsWith('.md'))docs.push(source);
   }
  }));
 }
 await walk('');
 return {hasRegistry,html:html.sort(),docs:docs.sort((a,b)=>Number(b==='README.md')-Number(a==='README.md')||a.localeCompare(b,'ko'))};
}

// Read only the header of discovered studies. Never execute their scripts.
async function titleOf(file){
 try{
  const handle=await open(file);
  try{
   const {bytesRead,buffer}=await handle.read(Buffer.alloc(4096));
   return buffer.toString('utf8',0,bytesRead).match(/<title\b[^>]*>([^<]+)<\/title>/i)?.[1].trim().replace(/\s+/g,' ').slice(0,120);
  }finally{await handle.close()}
 }catch{return ''}
}

// Match server.mjs aliases without discarding query/hash variants in the registry.
function route(source){
 if(source==='web/pages/index.html')return '/';
 if(source==='studio/index.html')return '/studio/';
 const alias=source.match(/^(?:web\/pages|archive\/web-prototypes)\/([a-z0-9-]+\.html)$/);
 if(alias)return '/'+alias[1];
 return '/'+source.split('/').map(encodeURIComponent).join('/');
}
function kindOf(source){
 if(source==='web/pages/index.html')return 'landing';
 if(source==='studio/index.html')return 'studio';
 if(source.startsWith('godot/')&&source.endsWith('/web-index.html'))return 'template';
 return 'page';
}
function valid(entry){
 return entry&&typeof entry.id==='string'&&/^[a-z0-9][a-z0-9-]*$/.test(entry.id)
  &&typeof entry.name==='string'&&entry.name.trim()&&categories.has(entry.category)
  &&statuses.has(entry.status)&&displays.has(entry.display)
  &&Array.isArray(entry.tags)&&entry.tags.every(t=>typeof t==='string')
  &&typeof entry.source==='string'&&/^[^/].*\.html$/.test(entry.source)
  &&entry.source.split('/').every(part=>part&&!part.startsWith('.')&&!/[:\\]/.test(part))
  &&typeof entry.url==='string'&&entry.url.split(/[?#]/)[0]===route(entry.source);
}

export async function pageCatalog(root,probe){
 const issues=[],pages=[],ids=new Set(),destinations=new Set(),linked=new Set();
 const {html,docs,hasRegistry}=await discover(root,issues);
 const files=new Set(html);
 const aliases=new Map();
 for(const source of html){
  const url=route(source);
  if(!aliases.has(url))aliases.set(url,[]);
  aliases.get(url).push(source);
 }
 // A root-level HTML alias always serves web/pages first and then archive/web-prototypes.
 // Never report a different page that happened to respond at the same URL as healthy.
 function add(entry,registered){
  const {source}=entry;
  const url=route(source);
  const kind=kindOf(source);
  let health='unknown';
  if(!files.has(source)){
   health='missing';
   issues.push('파일 없음 · '+source);
  }else if(aliases.get(url).length>1||(/^\/[a-z0-9-]+\.html$/.test(url)&&!source.includes('/'))||
    (url==='/index.html'&&files.has('web/pages/index.html'))){
   health='conflict';
   issues.push('주소 충돌 · '+url+' · '+source);
  }else if(kind==='page'&&registered)health='ok';
  pages.push({...entry,kind,registered,health});
  linked.add(source);
 }
 let registry=[];
 try{
  if(!hasRegistry)throw Error();
  const data=JSON.parse(await readFile(join(root,'studio/pages.json'),'utf8'));
  if(!Array.isArray(data))throw Error();
  registry=data;
 }catch{issues.push('등록 목록을 읽을 수 없습니다 · studio/pages.json')}
 for(const [index,entry] of registry.entries()){
  if(!valid(entry)){issues.push('잘못된 등록 정보 또는 주소 · '+(entry?.id||index+1));continue}
  if(kindOf(entry.source)!=='page'){issues.push('등록할 수 없는 화면 · '+entry.source);continue}
  if(ids.has(entry.id)){issues.push('중복 ID · '+entry.id);continue}
  ids.add(entry.id);
  // Different scene hashes and model queries are separate tabs, but the
  // same exact destination cannot own two entries in the Studio URL map.
  if(destinations.has(entry.url)){issues.push('중복 주소 · '+entry.url);continue}
  destinations.add(entry.url);
  add(entry,true);
 }
 const extras=html.filter(source=>kindOf(source)!=='landing'&&!linked.has(source));
 const titles=await Promise.all(extras.map(source=>titleOf(join(root,source))));
 for(const [i,source] of extras.entries()){
  const status=source==='studio/index.html'?'active':/^(godot\/)?archive\//.test(source)?'archived':/^(production\/drafts\/|art\/(concepts|characters\/(drafts|face-study|style-study)|mechs\/empire-roller|factions\/)|tools\/foundry\/(flight\/|rifle\/|examples\/|imperial\.html)|web\/pages\/(flight-lab|impact-lab|mech-lineup|mech-detail)\.html)/.test(source)?'archived':source.startsWith('tmp/')?'legacy':'draft';
  const parts=source.split('/');
  const name=titles[i]||(parts.at(-1)==='index.html'&&parts.length>1?parts.at(-2):parts.at(-1).slice(0,-5));
  add({id:'file:'+source,name,source,url:route(source),category:'library',status,display:'external',tags:[]},false);
 }
 if(probe){
  // Only a canonical, existing project HTML path can reach the fixed loopback probe.
  const checks=new Map();
  await Promise.all(pages.filter(p=>p.health==='ok').map(async page=>{
   const url=route(page.source);
   if(!checks.has(url))checks.set(url,probe(url));
   if(!await checks.get(url)){
    page.health='missing';
    issues.push('로컬 연결 실패 · '+url);
   }
  }));
 }
 return {pages,docs,issues};
}
