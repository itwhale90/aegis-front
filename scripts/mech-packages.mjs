import {readdirSync,readFileSync,statSync} from 'node:fs';

const base=new URL('../mechs/',import.meta.url);

// The viewer and gallery share the same relative asset paths. Only publish runtime files.
export function readPackages(){
 return readdirSync(base,{withFileTypes:true}).filter(d=>d.isDirectory()).map(({name})=>{
  const dir=new URL(name+'/',base);
  const mech=JSON.parse(readFileSync(new URL('mech.json',dir),'utf8'));
  const {id,images,frames,model,viewer}=mech;
  const check=(condition,field)=>{
   if(!condition)throw Error('mechs/'+name+'/mech.json · '+field);
  };
  check(id===name&&/^[0-9]{2,}-[a-z0-9-]+$/.test(id),'id');
  for(const key of ['name','nameEn','role','version'])check(mech[key]?.trim(),key);
  for(const list of [images,frames]){
   check(list.length&&new Set(list.map(v=>v.id)).size===list.length,'missing or duplicate entries');
   check(list.every(v=>v.id&&v.label),'id / label');
  }
  check(frames.every(v=>Number.isFinite(v.yaw)),'yaw');
  check(images.every(i=>frames.some(f=>f.id===i.frame)),'image frame');
  check(images.some(i=>i.id==='original'),'original');
  check(/^04-model\/[a-z0-9-]+\.glb$/.test(model),model);
  check(/^05-motion\/[a-z0-9-]+\.mjs$/.test(viewer),viewer);
  const files=['mech.json',model,...readdirSync(new URL('05-motion/',dir))
   .filter(file=>file.endsWith('.mjs')).map(file=>'05-motion/'+file)];
  check(files.includes(viewer),viewer);
  for(const {file} of images){
   check(/^0[123]-[a-z]+\/[a-z0-9-]+\.(png|svg)$/.test(file),file);
   files.push(file);
  }
  for(const file of files)check(statSync(new URL(file,dir)).isFile(),file);
  return {mech,files:files.map(file=>'mechs/'+id+'/'+file)};
 });
}
