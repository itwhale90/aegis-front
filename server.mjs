import http from 'node:http';
import {readFile,realpath} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=await realpath(fileURLToPath(new URL('.',import.meta.url)));
const archive='archive/web-prototypes';
// Check both the request and the resolved file. Windows also accepts backslashes
// and aliases such as a directory name with a trailing dot.
async function localFile(name){
 if(path.isAbsolute(name))throw Error();
 const file=await realpath(path.resolve(root,name));
 const relative=path.relative(root,file);
 if(path.isAbsolute(relative)||relative.split(path.sep).some(part=>part.startsWith('.')||part.includes(':')))throw Error();
 return readFile(file);
}
http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');
  const pathname=decodeURIComponent(url.pathname);
  if(pathname.split(/[\\/]/).some(part=>part.startsWith('.')||part.includes(':')))throw Error();
  // Prototypes keep their root URL so relative URLs, query strings and bookmarks work.
  const oldPage=pathname.match(/^\/archive\/web-prototypes\/([a-z0-9-]+\.html)$/);
  if(oldPage){
   res.writeHead(302,{Location:'/'+oldPage[1]+url.search});res.end();return;
  }
  const file=pathname==='/'?'index.html':pathname.slice(1);
  let body;
  try{body=await localFile(file)}
  catch(error){
   if(error.code!=='ENOENT'||!/^[-a-z0-9]+\.html$/.test(file))throw error;
   body=await localFile(archive+'/'+file);
  }
  res.writeHead(200,{'Content-Type':({'.html':'text/html; charset=utf-8','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png'})[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(body);
 }catch{res.writeHead(404);res.end('Not found');}
}).listen(4179,'127.0.0.1',()=>console.log('Aegis Front: http://127.0.0.1:4179'));
