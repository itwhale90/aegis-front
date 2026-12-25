import {GLTFLoader} from '../../assets/three/GLTFLoader.js';
import {models,frame,pose} from './mech-standard.mjs';
import {groups,restore} from '../warden/warden-fit-data.mjs';
import {attachBlender} from '../warden/warden-sockets.mjs';
import {scene,camera,markParts,capture,depthMaterial,finish,size} from '../warden/warden-render.mjs';

const $=s=>document.querySelector(s);
const angles=[0,45,90,135,180,-135,-90,-45];
const cache=new Map(),drafts={},loader=new GLTFLoader();
let id,rig,v,tab=0,request=0,queued=false;
const key=()=>'aegis-front:workshop:v1:'+id;
const press=(b,on)=>b.setAttribute('aria-pressed',on);
function button(parent,text,click){
 const b=document.createElement('button');
 b.textContent=text;b.onclick=click;parent.append(b);return b;
}
const tiles=angles.map(a=>{
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=size;
 const b=button($('#angles'),a+'°',()=>{v.pitch=0;v.yaw=a;draw();if(tab===5)panel()});
 b.prepend(canvas);return canvas;
});
// Use one fixed scale across all azimuths, widening only for extended poses.
let zoom=.94;
function frameZoom(){
 pose(rig,v);
 const r=v.pitch*Math.PI/180;
 let extent=0;
 rig.root.traverseVisible(o=>{
  if(!o.isMesh)return;
  const a=o.geometry.attributes.position,m=o.matrixWorld.elements;
  for(let i=0;i<a.count;i++){
   const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
   const X=m[0]*x+m[4]*y+m[8]*z+m[12],Y=Math.abs(m[1]*x+m[5]*y+m[9]*z+m[13]+.44);
   const Z=m[2]*x+m[6]*y+m[10]*z+m[14],radius=Math.sqrt(X*X+Z*Z);
   extent=Math.max(extent,radius,Y,Y*Math.cos(r)+radius*Math.abs(Math.sin(r)));
  }
 });
 return Math.min(.94,4.15*(1-(v.outer+3)/104)/extent);
}
function render(canvas,angle,pitch){
 pose(rig,v,angle);
 const r=pitch*Math.PI/180;
 const distance=Math.max(5,4.15/zoom+1);
 camera.near=14-distance;camera.far=14+distance;
 camera.position.set(0,14*Math.sin(r)-.44,14*Math.cos(r));
 camera.lookAt(0,-.44,0);
 camera.zoom=zoom;camera.updateProjectionMatrix();
 const src=capture();
 scene.overrideMaterial=depthMaterial;
 let z;
 try{z=capture().data}finally{scene.overrideMaterial=null}
 finish('Y',src,z,canvas,v.outer,v.inner,v.polish);
}
function draw(all=true){
 if(!rig)return;
 if(all)zoom=frameZoom();
 render($('#view'),v.yaw,v.pitch);
 const c=$('#tiny').getContext('2d');
 c.globalCompositeOperation='copy';c.drawImage($('#view'),0,0);
 $('#angle').textContent=v.yaw+'°';$('#yaw').value=v.yaw;
 $('#readout').textContent=models[id].name+'  /  '+(v.base?'X':'H0'+(id==='warden'?1:2));
 tiles.forEach((c,i)=>press(c.parentNode,(v.yaw-angles[i])%360===0&&v.pitch===0));
 if(all&&!queued){
  queued=true;requestAnimationFrame(()=>{
   queued=false;
   if(rig)tiles.forEach((c,i)=>render(c,angles[i],0));
  });
 }
}
function rotate(a){v.yaw=a;draw(false)}
const tabs=['체형','장갑','상체','팔','다리','표현'];
tabs.forEach((t,i)=>button($('nav'),t,()=>{tab=i;panel()}));
const layers=[['머리',/^Head/],['흉부 · 등',/^Hull/],['어깨',/^Shoulder/],['팔 · 손',/^(Arm|Cuff|Elbow|Hand)/],['하체',/^(Thigh|Knee|Shin|Boot)/],['무장',/^Rifle/]];
function visibility(){
 rig?.root.traverse(o=>{
  if(o.name.startsWith('Socket_')){
   const key=o.name.slice(7);
   const label=id==='strider'&&key==='Rifle'?'팔 · 손':layers.find(([,re])=>re.test(key))?.[0];
   o.visible=!v.hidden.includes(label);
  }
  if(/^(Blade|Sword)/.test(o.name))o.visible=!v.hidden.includes('무장');
 });
}
function panel(){
 [...$('nav').children].forEach((b,i)=>press(b,tab===i));
 const box=$('#controls');box.replaceChildren();box.scrollTop=0;
 if(tab===1){
  if(id==='warden'){
   for(const base of [false,true])press(button(box,base?'기존 X':'표준 H01',()=>{v.base=base;select(id)}),base===v.base);
  }
  for(const [label] of layers){
   const b=button(box,label,()=>{
    v.hidden.includes(label)?v.hidden.splice(v.hidden.indexOf(label),1):v.hidden.push(label);
    press(b,!v.hidden.includes(label));visibility();draw();
   });
   b.style.cssText='display:block;width:100%;margin-top:6px';
   press(b,!v.hidden.includes(label));
  }
  return;
 }
 if(tab===5){
  const b=button(box,'장갑 명암 보정',()=>{v.polish=!v.polish;press(b,v.polish);draw()});press(b,v.polish);
 }
 const list=tab===5?groups[1][1].filter(([k])=>['outer','inner','pitch'].includes(k)):groups[tab][1];
 for(const [k,label,min,max,,,unit='%'] of list){
  if(/^(swing|thigh)/.test(k)){
   const h=document.createElement('h3');h.textContent=k.endsWith('0')?'정면 기준 왼쪽':'정면 기준 오른쪽';box.append(h);
  }
  const row=document.createElement('label'),range=document.createElement('input'),out=document.createElement('output');
  row.textContent=id==='strider'?label.replace('소총','검').replace('총구','손목'):label;
  range.type='range';range.min=min;range.max=max;range.value=v[k];range.id=k;
  out.textContent=v[k]+unit;
  range.oninput=()=>{v[k]=+range.value;out.textContent=v[k]+unit;draw()};
  row.append(range,out);box.append(row);
 }
}
function defaults(){return {...models[id].values,hidden:[],base:false,polish:true}}
async function select(next){
 const ticket=++request;
 if(rig)scene.remove(rig.root);
 rig=null;id=next;v=drafts[id]??=defaults();
 $('#status').textContent='모델 준비 중…';panel();
 $('#stage').style.visibility='hidden';$('#angles').style.visibility='hidden';
 for(const k of Object.keys(models))press($('#'+k),id===k);
 const url=v.base?'assets/warden/warden-x.glb':'assets/mechs/'+id+'-standard.glb';
 $('#file').href=url;$('#ref').classList.toggle('strip',id==='strider');
 $('img').src=models[id].art;
 if(!cache.has(url))cache.set(url,loader.loadAsync(url).then(g=>{
  const m=frame();attachBlender(m,g.scene);markParts(m);return m;
 }));
 try{
  const m=await cache.get(url);if(ticket!==request)return;
  rig=m;scene.add(rig.root);visibility();
  panel();
  draw();$('#stage').style.visibility='';$('#angles').style.visibility='';$('#status').textContent='8방향 · 정투영 고정　/　GLB는 기본 자세';
 }catch(e){cache.delete(url);$('#status').textContent=e.message;console.error(e)}
}
for(const k of Object.keys(models))$('#'+k).onclick=()=>{history.replaceState(null,'','#'+k);select(k)};
$('#save').onclick=()=>{
 try{localStorage.setItem(key(),JSON.stringify({version:1,id,v}));$('#status').textContent=models[id].name+' 설정 저장 완료'}
 catch{$('#status').textContent='저장 공간을 확인해 주세요'}
};
$('#load').onclick=()=>{
 try{
  const data=JSON.parse(localStorage.getItem(key()));
  if(data?.version!==1||data.id!==id||!Array.isArray(data.v.hidden))throw Error();
  drafts[id]={...restore(JSON.stringify({version:2,values:data.v})),hidden:data.v.hidden,base:id==='warden'&&!!data.v.base,polish:!!data.v.polish};
  select(id);
 }catch{$('#status').textContent='불러올 수 있는 설정이 없어요'}
};
$('#reset').onclick=()=>{drafts[id]=defaults();select(id)};
$('#match').onclick=()=>{v.pitch=4;v.yaw=id==='warden'?30:42;draw();panel()};
$('#front').onclick=()=>{v.pitch=0;v.yaw=0;draw();panel()};
$('#axis').onclick=e=>press(e.target,$('#stage').classList.toggle('guide'));
$('#yaw').oninput=e=>rotate(+e.target.value);
const view=$('#view');
let start;
view.onpointerdown=e=>{view.setPointerCapture(e.pointerId);start=[e.clientX,v.yaw]};
view.onpointermove=e=>{if(view.hasPointerCapture(e.pointerId))rotate((start[1]+Math.round((e.clientX-start[0])*360/view.clientWidth)+3780)%360-180)};
select(location.hash==='#strider'?'strider':'warden');
