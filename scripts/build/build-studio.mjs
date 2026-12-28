// Static test-site overlay. The live catalog and the PC launchers stay local.
import {copyFile,mkdir,readFile,readdir,writeFile,access} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {pageCatalog} from '../../studio/page-catalog.mjs';
import {review} from '../../studio/local/review.mjs';

const assets=[
 'art/vfx',
 'tools/foundry','production/parts','production/drafts/42-49-faction-concepts',
 'production/drafts/42-heron-a','production/drafts/42-heron-c','production/drafts/42-heron-d',
 'art/concepts/parts/heron-blades','art/concepts/parts/heron-flight',
 'art/mechs/empire-roller/A-frames','art/characters','art/events','art/factions','story/atlas'
];
const files=[
 'studio/vfx.mjs','art/vfx/LICENSE','art/vfx/NOTICE',
 ...['A','B','F'].map(id=>'art/mechs/empire-roller/'+id+'.png'),
 'studio/voice-ui.mjs','art/audio/voices/catalog.json',
 ...['A','B','C'].flatMap(cast=>['border','ruins','peace','lead'].map(id=>'art/audio/voices/'+cast+'/01_'+id+'.wav')),
 'studio/audio-ui.mjs','art/audio/catalog.json',
 ...JSON.parse(await readFile(new URL('../../art/audio/catalog.json',import.meta.url),'utf8')).items
  .flatMap(item=>[item.src,item.original]).filter(Boolean).map(path=>{
   if(!/^\/art\/audio\/(original|prologue)\/[a-z0-9_-]+\.wav$/.test(path))throw Error(path);
   return path.slice(1);
  }),
 'studio/workbench.css','studio/workbench.mjs','studio/review.mjs','studio/review.css',
 'mechs/09-fenrir/03-illustration/main.png',
 ...['index.html','crest.svg','terrain.svg','studio.css','library.css','studio.mjs','library.mjs','targets.mjs','reader.mjs','icons.mjs'].map(f=>'studio/'+f),
 'tools/detail-review.mjs','tools/field/terrain-lab.mjs','tools/field/terrain-study.mjs',
 'scripts/mech/head-projection.mjs','story/00_핵심설정.md','story/README.md',
 'docs/검증/Studio V1.md','tools/README.md','mechs/README.md','production/README.md'
];
// A new draft must never become public just because it was committed.
const guides=JSON.parse(await readFile(new URL('./studio-docs.json',import.meta.url),'utf8'));
const runtime=/\.(?:m?js|css|html|png|webp|jpg|svg|glb|json)$/i;
const tooling=/\/(?:build|check|draw|sheets|extract-head|hero-arms|hero-legs|velka)\.mjs$/;

export async function buildStudio(root,out){
 const {pages,issues}=await pageCatalog(fileURLToPath(root));
 if(issues.length)throw Error(issues.join('\n'));
 const published=new Set(),docs=[];
 async function emit(source,target=source){
  const input=new URL(source,root),output=new URL(target,out);
  if(!input.href.startsWith(root.href)||!output.href.startsWith(out.href))throw Error(source);
  await mkdir(new URL('.',output),{recursive:true});
  const legacy=source.startsWith('tmp/18-rampart/');
  if(source.endsWith('.html')||source.endsWith('/heron/study.mjs')||(legacy&&source.endsWith('.mjs'))){
   let text=await readFile(input,'utf8');
   // The downloadable modeling sources are not part of the browser build.
   text=text.replace(/<a\b[^>]*\.blend"[^>]*>[^<]*<\/a>/g,'');
   if(source==='story/atlas/index.html')text=text.replace('<html ','<html data-hosted ');
   // The archived inspector moves one level deeper, where readDraft expects it.
   if(legacy)text=text.replace(/(['"])((?:\.\.\/){2,3})(?=assets\/|web\/|mech-[\w-]+\.html)/g,'$1../$2');
   await writeFile(output,text);
  }else await copyFile(input,output);
  published.add(source);
  if(target.endsWith('.md'))docs.push(target);
 }
 async function tree(dir,allowed,dest=dir){
  for(const entry of await readdir(new URL(dir+'/',root),{withFileTypes:true})){
   if(entry.name.startsWith('.'))continue;
   const source=dir+'/'+entry.name,target=dest+'/'+entry.name;
   if(entry.isDirectory()){
    if(entry.name!=='06-production')await tree(source,allowed,target);
   }else if(entry.isFile()&&allowed.test(source)&&!tooling.test(source))await emit(source,target);
  }
 }
 for(const name of ['weapon2','impact2','weapon0','duel/pass'])await emit('godot/shared/sfx/'+name+'.wav','art/vfx/sfx/'+name+'.wav');
 for(const card of await readdir(new URL('godot/alpha2/cards/',root)))if(/^(RN|VT)-[a-z]+\.png$/.test(card))await emit('godot/alpha2/cards/'+card,'art/service/'+card);
 for(const file of files)await emit(file);
 for(const dir of assets)await tree(dir,runtime);
 for(const doc of guides){
  if(!/^(기획문서|story\/(world|scenario|characters|drafts|guidelines))\/[^:?#%\\]+\.md$/.test(doc)||doc.includes('..'))throw Error(doc);
  await emit(doc);
 }
 await tree('docs/검증/studio-v1',/\.png$/);
 await tree('tmp/18-rampart',runtime,'production/drafts/18-rampart');
 await emit('tmp/18-rampart/06-production/detail.json','production/drafts/18-rampart/06-production/detail.json');
 await emit('web/pages/mech-detail.html','mech-detail.html');
 await emit('archive/web-prototypes/terrain-lab.html','terrain-lab.html');
 const live=pages.filter(p=>p.registered||published.has(p.source)&&p.kind==='page'&&!p.source.startsWith('tmp/'));
 for(const {url} of live){
  const path=new URL(url,'https://studio.invalid').pathname;
  await access(new URL(path==='/'?'index.html':path.slice(1),out));
 }
 docs.sort((a,b)=>a.localeCompare(b,'ko'));
 await writeFile(new URL('studio/review.json',out),JSON.stringify(await review(fileURLToPath(root),{hosted:true})));
 await writeFile(new URL('studio/pages.json',out),JSON.stringify({hosted:true,pages:live,docs,issues}));
 console.log('Studio test site:',live.filter(p=>p.registered).length,'registered,',docs.length,'documents');
}
