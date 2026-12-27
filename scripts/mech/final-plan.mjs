import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {draftFolder} from './draft-paths.mjs';
import {Vector3} from '../../assets/three/three.module.min.js';
import {GLTFLoader} from '../../assets/three/GLTFLoader.js';
import {parents,fieldFrame} from '../../web/src/mechs/humanoid.mjs';
import {views,project,geometry} from './orthographic.mjs';

const round=x=>+x.toFixed(4);
const pos=o=>o.getWorldPosition(new Vector3()).toArray().map(round);
export function measure(root,mech,pose){
 root.updateMatrixWorld(true);
 const joints={},nodes={};
 for(const [id,parent] of Object.entries(parents)){
  const obj=root.getObjectByName(id);
  const expected=parent?nodes[parent]:root.getObjectByName('waist')?.parent;
  if(!obj||obj.parent!==expected)throw Error('Joint hierarchy '+id);
  joints[id]=pos(obj);nodes[id]=obj;
 }
 const {weapon,hand,tip,length,exhaust}=mech.rig;
 const mount=root.getObjectByName(weapon);
 const release=mech.rig.release;
 const released=release&&pose?.clip===release.clip&&pose.phase>release.start;
 if(!mount||mount.parent!==nodes[hand]||(!released&&mount.position.length()>.01))throw Error('Weapon grip '+hand);
 const end=new Vector3(...tip).normalize().multiplyScalar(length);
 const at=mount.localToWorld(end.clone());
 const gap=pos(mount).map((v,i)=>v-joints[hand][i]);
 return {id:mech.id,version:mech.version,axes:'+X screen right / +Y up / +Z forward (U)',joints,
  sockets:{weapon,hand,origin:pos(mount),gripGap:round(Math.hypot(...gap)),tip:at.toArray().map(round),
   exhaust:exhaust.map(key=>{
    const outlet=nodes[key]??root.getObjectByName(key);
    if(!outlet||outlet.isMesh)throw Error('Exhaust socket '+key);
    return {key,position:pos(outlet)};
   })}};
}
export async function loadGLB(url){
 return new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(url)).buffer,'');
}
const standardMarks=['neck','shoulderL','elbowL','gripL','hipL','kneeL','ankleL','boosterL','nozzleL'];
export async function finalPlan(base){
 const mech=JSON.parse(readFileSync(new URL('mech.json',base)));
 const {scene}=await loadGLB(new URL(mech.model,base));
 const record=measure(scene,mech),tris=geometry(scene);
 // Optional equipment sockets have their own positions outside the neutral frame.
 const outlet=record.sockets.exhaust[0];
 const marks=standardMarks.map(id=>id==='nozzleL'&&outlet&&!record.joints[outlet.key]?outlet.key:id);
 record.bounds={};
 record.field=fieldFrame;
 const skeleton=new URL('02-blueprint/skeleton.json',base);
 const initial=new URL('02-blueprint/joints.json',base);
 const planned=existsSync(skeleton)?JSON.parse(readFileSync(skeleton)).joints:{};
 if(!existsSync(skeleton)&&existsSync(initial)){
  for(const {id,X,Y,Z} of JSON.parse(readFileSync(initial)).points){
   if(record.joints[id])planned[id]=[X,Y,Z];
   else{planned[id+'L']=[-X,Y,Z];planned[id+'R']=[X,Y,Z]}
  }
 }
 record.changes={};
 for(const [key,p] of Object.entries(planned)){
  const delta=record.joints[key].map((value,i)=>round(value-p[i]));
  if(delta.some(v=>Math.abs(v)>.001))record.changes[key]=delta;
 }
 const parts=[`<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="1280" viewBox="0 0 1800 1280" font-family="Consolas,monospace" fill="#e9f2ff">
 <rect width="1800" height="1280" fill="#091525"/>
 <text x="40" y="67" font-size="38" font-weight="bold">${mech.id.toUpperCase()}　/　${mech.study?.modelRevision??mech.version}　 +　 AS BUILT</text>
 <text x="1756" y="64" font-size="21" text-anchor="end" fill="#81f6de">REST POSE　/　ORTHOGRAPHIC　/　U</text>`];
 let i=0;
 for(const [name,view] of Object.entries(views)){
  const {image,project:pixel,width,height}=project(tris,view);
  record.bounds[name]={width:round(width),height:round(height)};
  parts.push(`<g transform="translate(${30+i%3*584} ${104+Math.floor(i/3)*575})">
   <rect width="566" height="554" rx="10" fill="#112337" stroke="#355167"/>
   <text x="20" y="38" font-size="23" fill="#83f1df">0${i+1}　${name}</text>
   <text x="545" y="38" text-anchor="end" font-size="19">${width.toFixed(2)} × ${height.toFixed(2)}</text>
   <image x="27" y="43" width="512" height="512" href="data:image/png;base64,${image}"/>`);
  if(name==='FRONT'||name==='LEFT'){
   marks.forEach((key,j)=>{
    const [x,y]=pixel(record.joints[key]??outlet.position);
    parts.push(`<g transform="translate(${round(x+27)} ${round(y+43)})"><circle r="6" fill="#87ffeb" stroke="#041521" stroke-width="2"/><text x="8" y="-6" font-size="18" stroke="#031527" stroke-width="4" paint-order="stroke">${j+1}</text></g>`);
   });
  }
  parts.push('</g>');i++;
 }
 parts.push('<g transform="translate(1220 730)" font-size="21"><text fill="#83f1df">JOINTS</text><text x="230">X　　　 Y　　　 Z</text>');
 for(const [i,key] of [...marks,'tip'].entries()){
  const p=record.joints[key]??(key==='tip'?record.sockets.tip:outlet.position);
  parts.push(`<g transform="translate(0 ${45+i*42})"><text>${i+1} ${key}</text>`+p.map((v,j)=>`<text x="${284+j*112}" text-anchor="end">${v.toFixed(2)}</text>`).join('')+'</g>');
 }
 parts.push('</g></svg>');
 return {'final.json':JSON.stringify(record,null,2)+'\n','final.svg':parts.join('\n')+'\n'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const id=process.argv[2]??'05-regulus';
 if(!/^\d{2,}-[a-z0-9-]+$/.test(id))throw Error('Invalid mech ID');
 const base=process.argv.includes('--draft')?draftFolder(id):new URL('../../mechs/'+id+'/',import.meta.url);
 for(const [file,data] of Object.entries(await finalPlan(base)))writeFileSync(new URL('02-blueprint/'+file,base),data);
 console.log(id+' · 02-blueprint/final.svg + final.json');
}
