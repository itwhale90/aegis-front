import {archivedSource} from './scripts/build/initial-mechs.mjs';
import http from 'node:http';
import {readFile,readdir,realpath} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {alpha2URL,available,studioHealth,studioPort,studioURL} from './studio/services.mjs';
import {pageCatalog} from './studio/page-catalog.mjs';
import {createStudioAPI} from './studio/local/api.mjs';

const root=await realpath(fileURLToPath(new URL('.',import.meta.url)));
const studioAPI=createStudioAPI(root,studioPort);
const archive='archive/web-prototypes';
const types={'.wav':'audio/wav','.ogg':'audio/ogg','.html':'text/html; charset=utf-8','.md':'text/plain; charset=utf-8','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.gif':'image/gif','.webp':'image/webp','.jpg':'image/jpeg','.json':'application/json','.glb':'model/gltf-binary','.woff2':'font/woff2'};
const invalid=name=>name.split(/[\\/]/).some(part=>part.startsWith('.')||part.includes(':'));
// Check both the request and the resolved file, including Windows aliases.
async function localFile(name){
 if(path.isAbsolute(name))throw Error();
 const file=await realpath(path.resolve(root,archivedSource(name)));
 const relative=path.relative(root,file);
 if(path.isAbsolute(relative)||invalid(relative)||/^(?:studio[\\/]local|test-output[\\/]studio-v4)(?:[\\/]|$)/i.test(relative))throw Error();
 return readFile(file);
}
async function catalog(){
 const docs=['README.md','LESSONS.md','godot/alpha2/README.md','godot/alpha2/MECH_GUIDE.md','story/README.md','mechs/README.md','production/README.md','tools/README.md','scripts/README.md','tmp/README.md'];
 for(const dir of ['기획문서','docs','에이전트']){
  const paths=await readdir(path.join(root,dir),{recursive:true});
  docs.push(...paths.filter(p=>!invalid(p)&&p.endsWith('.md')).sort().map(p=>dir+'/'+p.replaceAll('\\','/')));
 }
 const prototypes=(await readdir(path.join(root,archive))).filter(f=>/^[\w-]+\.html$/.test(f)).sort();
 return {docs,prototypes};
}
function legacy(name){
 const page=name.match(/^\/(?:archive\/web-prototypes|web\/pages)\/([a-z0-9-]+\.html)$/);
 if(page)return '/'+page[1];
 if(name==='/studio')return '/studio/';
 if(name.startsWith('/src/'))return name.replace('/src/',/^\/src\/(battle\/|maps\/|mechs\/packages\.generated\.mjs$)/.test(name)?'/core/':'/web/src/');
 if(/^\/tools\/foundry\/(kits\/|library\/|frames\/(?:v1\/|profiles\.json$|[^/]+\.(glb|blend)$))/.test(name))return name.replace('/tools/foundry/','/production/parts/');
}
async function checkPage(route){
 try{
  const response=await fetch('http://127.0.0.1:'+studioPort+route,{
   method:'HEAD',redirect:'error',signal:AbortSignal.timeout(2500)
  });
  return response.ok&&response.headers.get('content-type')?.startsWith('text/html');
 }catch{return false}
}
http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 try{
  const url=new URL(req.url,'http://localhost');
  const pathname=decodeURIComponent(url.pathname);
  if(invalid(pathname)||pathname.includes('\\'))throw Error();
  if(pathname.startsWith('/studio/api/'))return await studioAPI(req,res,pathname.slice('/studio/api/'.length));
  if(!['GET','HEAD'].includes(req.method))throw Error();
  if(/^\/studio(?:\/|$)/.test(pathname))res.setHeader('Content-Security-Policy',"frame-ancestors 'self'");
  const redirect=legacy(pathname);
  if(redirect){res.writeHead(302,{Location:encodeURI(redirect)+url.search}).end();return}
  const file=pathname==='/'?'index.html':pathname==='/studio/'?'studio/index.html':pathname.slice(1);
  let body;
  if(file==='studio/health.json')body=JSON.stringify(studioHealth);

  else if(file==='studio/alpha2.json')body=JSON.stringify({ready:await available(alpha2URL)});
  else if(file==='studio/pages.json')body=JSON.stringify(await pageCatalog(root,checkPage));
  else if(file==='studio/catalog.json')body=JSON.stringify(await catalog());
  else if(/^[-a-z0-9]+\.html$/.test(file)){
   try{body=await localFile('web/pages/'+file)}
   catch(error){
    if(error.code!=='ENOENT')throw error;
    body=await localFile(archive+'/'+file);
   }
  }else if(/^production\/drafts\/\d{2,}-[a-z0-9-]+\/mech\.json$/.test(file)){
   try{body=await localFile(file)}
   catch(error){
    if(error.code!=='ENOENT')throw error;
    const old=file.replace('production/drafts/','tmp/');
    await localFile(old);
    res.writeHead(302,{Location:'/'+old+url.search}).end();return;
   }
  }else body=await localFile(file);
  if(['index.html','map-editor.html'].includes(file)&&await available(alpha2URL))body=body.toString().replace('https://aegis-front-alpha2.vercel.app/',alpha2URL);
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'}).end(body);
 }catch{res.writeHead(404).end('Not found')}
}).listen(studioPort,'127.0.0.1',()=>console.log('Aegis Front:',studioURL));
