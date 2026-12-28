// Static test-site overlay. The live catalog and the PC launchers stay local.
import {copyFile,mkdir,readFile,readdir,writeFile,access} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {pageCatalog} from '../../studio/page-catalog.mjs';
import {review} from '../../studio/local/review.mjs';

const assets=['art/audio/combat','art/vfx','tools/foundry','production/parts','art/characters/portraits','art/factions','story/atlas'];
const files=[
 ...['00A','00B','00C','01','02','02B','03A','03B','04','05','05A','05B','08'].map(id=>'art/events/prologue/CG-'+id+'.png'),
 ...['05','05A','05B','05C'].map(id=>'art/events/prologue/v02/CG-'+id+'.png'),
 'studio/vfx.mjs','studio/vfx-compare.mjs','studio/eteru-lab.mjs','studio/godot-beam.mjs','art/vfx/LICENSE','art/vfx/NOTICE',
 'art/vfx/eteru-audio/LICENSE.txt','art/vfx/eteru-audio/NOTICE.txt',
 'art/vfx/eteru-previews/LICENSE.txt','art/vfx/eteru-previews/NOTICE.txt',
 'art/characters/drafts/duchy/ranks.png',
 ...['09','19'].map(age=>'art/characters/drafts/01-hero/liber-E-age'+age+'-v01.png'),
 'studio/voice-ui.mjs','art/audio/voices/catalog.json',
 ...['A','B','C'].flatMap(cast=>['border','ruins','peace','lead'].map(id=>'art/audio/voices/'+cast+'/01_'+id+'.wav')),
 'studio/audio-ui.mjs','studio/combat-audio.mjs','art/audio/catalog.json',
 'studio/furnace-score.mjs','art/audio/furnace/catalog.json',
 ...['A','B','C','D','danger','offense','sortie','victory','defeat'].map(id=>'art/audio/furnace/'+id+'.ogg'),
 ...JSON.parse(await readFile(new URL('../../art/audio/catalog.json',import.meta.url),'utf8')).items
  .flatMap(item=>[item.src,item.original]).filter(Boolean).map(path=>{
   if(!/^\/art\/audio\/(original|prologue)\/[a-z0-9_-]+\.wav$/.test(path))throw Error(path);
   return path.slice(1);
  }),
 'studio/workbench.css','studio/workbench.mjs','studio/review.mjs','studio/review.css',
 'mechs/09-fenrir/03-illustration/main.png',
 ...['index.html','crest.svg','terrain.svg','studio.css','library.css','studio.mjs','library.mjs','targets.mjs','reader.mjs','icons.mjs'].map(f=>'studio/'+f),
 'story/00_핵심설정.md','story/README.md',
 'tools/README.md','mechs/README.md','production/README.md'
];
// A new draft must never become public just because it was committed.
const guides=JSON.parse(await readFile(new URL('./studio-docs.json',import.meta.url),'utf8'));
const runtime=/\.(?:m?js|css|html|png|webp|jpg|gif|svg|glb|json|ogg)$/i;
const retired=/^tools\/foundry\/(?:examples\/(?:view|pattern-view)|imperial|frames\/(?:legs|leg-studies|air|idle|run|run-map|run-model)|flight\/flight|rifle\/rifle)\.mjs$/;
const tooling=/\/(?:build|check|draw|sheets|extract-head|hero-arms|hero-legs|velka)\.mjs$/;

export async function buildStudio(root,out){
 const {pages,issues}=await pageCatalog(fileURLToPath(root));
 if(issues.length)throw Error(issues.join('\n'));
 const live=pages.filter(p=>p.registered),docs=[];
 const activePages=new Set(live.map(p=>p.source));
 async function emit(source,target=source){
  const input=new URL(source,root),output=new URL(target,out);
  if(!input.href.startsWith(root.href)||!output.href.startsWith(out.href))throw Error(source);
  await mkdir(new URL('.',output),{recursive:true});
  if(source.endsWith('.html')){
   let text=await readFile(input,'utf8');
   // The downloadable modeling sources are not part of the browser build.
   text=text.replace(/<a\b[^>]*\.blend"[^>]*>[^<]*<\/a>/g,'');
   if(source==='story/atlas/index.html')text=text.replace('<html ','<html data-hosted ');
   await writeFile(output,text);
  }else await copyFile(input,output);
  if(target.endsWith('.md'))docs.push(target);
 }
 async function tree(dir){
  for(const entry of await readdir(new URL(dir+'/',root),{withFileTypes:true})){
   if(entry.name.startsWith('.'))continue;
   const source=dir+'/'+entry.name;
   if(source==='art/audio/combat/context.json')continue;
   if(source.endsWith('.html')&&!activePages.has(source))continue;
   if(retired.test(source)||/^production\/parts\/kits\/heron-d\/rd-02.*\.glb$/.test(source))continue;
   if(entry.isDirectory()){
    await tree(source);
   }else if(entry.isFile()&&(runtime.test(source)||/^art\/audio\/combat\/(?:original|A|B|C)\/[a-z0-9_-]+\.wav$/.test(source))&&!tooling.test(source))await emit(source);
  }
 }
 for(const name of ['weapon2','impact2','weapon0','duel/pass'])await emit('godot/shared/sfx/'+name+'.wav','art/vfx/sfx/'+name+'.wav');
 for(const card of await readdir(new URL('godot/alpha2/cards/',root)))if(/^(RN|VT)-[a-z]+\.png$/.test(card))await emit('godot/alpha2/cards/'+card,'art/service/'+card);
 for(const file of files)await emit(file);
 for(const dir of assets)await tree(dir);
 for(const doc of guides){
  if(!/^(기획문서|story\/(world|scenario|characters|drafts|guidelines))\/[^:?#%\\]+\.md$/.test(doc)||doc.includes('..'))throw Error(doc);
  await emit(doc);
 }
 for(const {url} of live){
  const path=new URL(url,'https://studio.invalid').pathname;
  await access(new URL(path==='/'?'index.html':path.slice(1),out));
 }
 docs.sort((a,b)=>a.localeCompare(b,'ko'));
 await writeFile(new URL('studio/review.json',out),JSON.stringify(await review(fileURLToPath(root),{hosted:true})));
 await writeFile(new URL('studio/pages.json',out),JSON.stringify({hosted:true,pages:live,docs,issues}));
 console.log('Studio:',live.length,'registered,',docs.length,'documents');
}
