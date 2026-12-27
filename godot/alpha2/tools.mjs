// Bootstrap only pinned portable tools. Keep all generated files outside Git.
import {createReadStream,existsSync,mkdirSync,mkdtempSync,renameSync,rmSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';

export function run(file,args,options={}){
 const result=spawnSync(file,args,{stdio:'inherit',windowsHide:true,...options});
 if(result.error)throw result.error;
 if(result.status!==0)throw Error(file+' '+args[0]+' failed ('+(result.signal??result.status)+')');
 return result.stdout;
}
async function matches(file,hash){
 if(!existsSync(file))return false;
 const sum=createHash('sha256');
 for await(const chunk of createReadStream(file))sum.update(chunk);
 return sum.digest('hex')===hash;
}
function system(tool){
 return join(process.env.SystemRoot,'System32',tool+'.exe');
}
async function install(dir,{url,archiveHash,files,cache}){
 mkdirSync(dir,{recursive:true});
 const staging=mkdtempSync(join(dir,'setup-'));
 try{
  let archive=cache;
  if(!archive||!await matches(archive,archiveHash)){
   archive=join(staging,'download');
   console.log('[Alpha] Downloading '+url);
   run(system('curl'),['-fSL','--proto','=https','--retry','2','--connect-timeout','20','--max-time','600','-o',archive,url]);
   if(!await matches(archive,archiveHash))throw Error('Archive checksum failed: '+url);
  }
  run(system('tar'),['-xf',archive,'-C',staging,...files.map(f=>f.entry)]);
  for(const f of files){
   if(!await matches(join(staging,f.entry),f.hash))throw Error('Executable checksum failed: '+f.entry);
  }
  for(const f of files){
   const dest=join(dir,f.name);
   if(!await matches(dest,f.hash))renameSync(join(staging,f.entry),dest);
  }
 }finally{
  rmSync(staging,{recursive:true,force:true});
 }
}

export async function godot(){
 const dir=resolve('../shared/runtime');
 const stem='Godot_v4.8-stable_win64';
 const files=[
  {name:stem+'.exe',hash:'8c7728414c31641c0ce9411dc0e00f2f06915890d7fbf94e63b6592379ee491c'},
  {name:stem+'_console.exe',hash:'ed6b4ff9746751385a42427bc2000307002a220d3672a9aed9c0fea44669527e'}
 ].map(f=>({...f,entry:f.name}));
 const [gui,consoleExe]=files.map(f=>join(dir,f.name));
 if(!await matches(gui,files[0].hash)||!await matches(consoleExe,files[1].hash)){
  await install(dir,{
   url:'https://github.com/godotengine/godot-builds/releases/download/4.8-stable/'+stem+'.exe.zip',
   archiveHash:'a7e86c1dcbf8a1846f5f26c3d35a2bdd222459b5fc74c52f13f4422941e38001',
   cache:join(dir,'godot48.zip'),files
  });
 }
 if(!existsSync(join(dir,'_sc_')))writeFileSync(join(dir,'_sc_'),'');
 return {gui,consoleExe};
}

export async function esbuild(){
 const version='0.25.12';
 const dir=resolve('runtime');
 const name='esbuild-'+version+'.exe';
 const hash='cae1bbc86f4df800b01d99e28aea0a154b02243de6797e98f48a9b88a64a7be0';
 const exe=join(dir,name);
 const caches=['.local','test-output'].flatMap(base=>['alpha','v6'].map(id=>
  resolve('../..',base,id+'-tools/node_modules/@esbuild/win32-x64/esbuild.exe')));
 for(const file of [exe,resolve('../alpha/runtime',name),...caches]){
  if(await matches(file,hash))return file;
 }
 await install(dir,{
  url:'https://registry.npmjs.org/@esbuild/win32-x64/-/win32-x64-'+version+'.tgz',
  archiveHash:'c77076b48f96323cae6257bd515e5ea96ecf38ab8f7fa34364d4fc4ae5905b74',
  files:[{entry:'package/esbuild.exe',name,hash}]
 });
 return exe;
}
