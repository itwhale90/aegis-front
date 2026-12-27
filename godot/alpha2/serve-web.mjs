import {createServer} from 'node:http';
import {readFileSync,createReadStream,statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,extname} from 'node:path';
const root=fileURLToPath(new URL('../../test-output/alpha2-web/',import.meta.url));
const port=Number(process.argv[2]||4392);
const types={'.wasm':'application/wasm','.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.pck':'application/octet-stream','.webmanifest':'application/manifest+json','.png':'image/png'};
function latest(){
 const id=readFileSync(join(root,'latest.txt'),'ascii').trim();
 if(!/^[0-9a-f]{32}$/.test(id))throw Error('Run Build-Web.ps1 first');
 return join(root,id,'site');
}
latest();
createServer((req,res)=>{
 const name=req.url.split('?')[0].slice(1)||'index.html';
 const type=types[extname(name)];
 if(!/^[a-z0-9][a-z0-9._-]+$/i.test(name)||!type){res.writeHead(404).end();return}
 try{
  const path=join(latest(),name);
  res.writeHead(200,{'Content-Type':type,'Content-Length':statSync(path).size,'Cache-Control':'no-store'});
  if(req.method==='HEAD')res.end();
  else createReadStream(path).on('error',()=>res.destroy()).pipe(res);
 }catch{res.writeHead(404).end()}
}).listen(port,'127.0.0.1',()=>console.log('Alpha http://127.0.0.1:'+port+'/'));
