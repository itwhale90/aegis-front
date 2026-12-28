import {archivedSource,initialRuntime,modelModules} from './initial-mechs.mjs';
import {packages} from './build-mech-gallery.mjs';
import {access,cp,lstat,mkdir,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

// Game only by default. The test site explicitly opts into the Studio overlay.
const studio=process.argv.includes('--studio');
const pages=[
 'index.html','map-editor.html','impact-lab.html','flight-lab.html',
 'mech-codex.html','mech-gallery.html','mech-lineup.html','mech-viewer.html',
 'mech-check.html','tempest-3d.html','assets/special-mechs/game-ready/soldier-sets.html'
];
const root=new URL('../../',import.meta.url);
const catalog='assets/special-mechs/gallery.json';
const {entries}=JSON.parse(await readFile(new URL(catalog,root),'utf8'));
const runtime=[
 'core','web/src','art/backdrops','assets/pixelfx','assets/roster','assets/three',catalog,
 ...initialRuntime,'tools/mechs/tempest-view.mjs',
 'tools/motion/flight-lab.mjs','tools/motion/flight-study.mjs','tools/motion/flight-lab.css',
 'tools/mech-viewer/viewer.mjs','tools/mech-viewer/viewer.css','tools/mech-viewer/finish-panel.mjs',
 'tools/mech-viewer/check.mjs','tools/mech-viewer/lineup.mjs',
 ...entries.flatMap(entry=>entry.variants.flatMap(v=>[v.file,v.metadata].filter(Boolean))),
 // The comparison page loads joint coordinates separately from the final SVG.
 ...packages.flatMap(({files,mech})=>[...files,'mechs/'+mech.id+'/02-blueprint/final.json'])
];
const dist=new URL('dist/',root);
const out=new URL('dist',root);
const previous=await lstat(out).catch(error=>{
 if(error.code!=='ENOENT')throw error;
});
if(previous){
 if(!previous.isDirectory()||(await readdir(out)).some(name=>['.vercel','.git'].includes(name))){
  throw Error('Expected a disposable build directory at '+fileURLToPath(out));
 }
 await rm(out,{recursive:true});
}
await mkdir(dist);
for(const file of new Set(runtime)){
 const target=new URL(file,dist);
 if(!target.href.startsWith(dist.href))throw Error('Outside web output: '+file);
 await cp(new URL(archivedSource(file),root),target,{recursive:true,filter:source=>!source.endsWith('.html')});
}
// Keep the archive out of dist. Inline the three archived implementations
// at their public module paths, replacing the development re-exports.
for(const name of modelModules){
 await cp(new URL('tmp/initial-mechs/models/'+name,root),new URL('web/src/mechs/'+name,dist));
}
for(const page of pages){
 const html=(await readFile(new URL(page.includes('/')?page:'web/pages/'+page,root),'utf8'))
  .replace(/<!-- local-only -->[\s\S]*?<!-- \/local-only -->/g,'')
  .replace(/<!-- studio-only -->([\s\S]*?)<!-- \/studio-only -->/g,studio?'$1':'');
 if(html.includes('local-only'))throw Error('Unclosed local section in '+page);
 await writeFile(new URL(page,dist),html);
}
if(studio){
 const {buildStudio}=await import('./build-studio.mjs');
 await buildStudio(root,dist);
}
// Fail the build if public navigation points to a private or retired file.
for(const page of pages){
 const url=new URL(page,dist);
 for(const [,target] of (await readFile(url,'utf8')).matchAll(/(?:src|href)="([^"]+)"/g)){
  const link=new URL(target,url);
  if(link.protocol==='file:'){
   if(!link.href.startsWith(dist.href))throw Error('Outside web output: '+target);
   await access(link);
  }
 }
}
console.log('Public web pages checked:',pages.length);
