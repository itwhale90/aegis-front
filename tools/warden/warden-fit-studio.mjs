import * as T from '../../assets/three/three.module.min.js';
import {GLTFLoader} from '../../assets/three/GLTFLoader.js';
import {frames,makeFrame} from '../frame/humanoid-frame.mjs';
import {attachBlender} from './warden-sockets.mjs';
import {balanced,flight,fitted,ref,groups,preset,restore,fitPose,measure} from './warden-fit-data.mjs';
import {size,scene,camera,depthMaterial,markParts,capture,finish} from './warden-render.mjs';

const $=s=>document.querySelector(s),view=$('#view'),ctx=view.getContext('2d'),N=view.width;
const off=document.createElement('canvas');off.width=off.height=size;
const art=new Image(),mask=document.createElement('canvas');
const H=ref.bottom-ref.top,unit=.86*N/H;
const refXY=(x,y)=>[N/2+(x-ref.cx)*unit,.07*N+(y-ref.top)*unit];
const rig=makeFrame(frames.find(f=>f.id==='W'));
let v={...balanced},backup={...flight},mode=3,tab=2,side=0,ready=false,pending=false,dirty=true,proj,rect;
const mint='#75ead4',rose='#ffac90';
const activate=(s,i)=>[...$(s).children].forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
const neutral=Object.fromEntries(groups.slice(2).flatMap(g=>g[1].map(([key])=>[key,0])));
const pin=$('#pin');
for(const [key,[label]] of Object.entries(ref.points))pin.add(new Option(label,key));
function schedule(model=true){
 dirty||=model;
 if(!ready||pending)return;
 pending=true;requestAnimationFrame(draw);
}
function choose(i){
 mode=i;activate('#views',i);
 $('.legend').hidden=mode===3;
 $('#opacity').hidden=mode>0;
 $('#pins').hidden=mode!==2;
 $('#common').hidden=mode!==1;
 schedule(false);
}
[...$('#views').children].forEach((b,i)=>b.onclick=()=>choose(i));
pin.onchange=()=>schedule(false);
for(const input of document.querySelectorAll('#opacity input')){
 input.oninput=()=>{input.nextElementSibling.value=input.value+'%';schedule(false)};
 input.oninput();
}
function currentFields(){
 const list=groups[tab][1];
 return tab<3?list:list.filter(([key])=>key.endsWith(String(side)));
}
function showFields(i=tab){
 tab=i;activate('#tabs',i);
 $('#sides').hidden=i<3;activate('#sides',side);
 $('#fields').replaceChildren();
 for(const [key,label,min,max,,,suffix='%'] of currentFields()){
  const row=document.createElement('label');
  row.innerHTML='<span>'+label+'</span><input type="range" id="'+key+'" min="'+min+'" max="'+max+'" value="'+v[key]+'"><output>'+v[key]+suffix+'</output>';
  const input=row.querySelector('input');
  input.onpointerdown=()=>{backup={...v}};
  input.onkeydown=e=>{if(!e.repeat)backup={...v}};
  input.oninput=()=>{
   if(comparing&&i>=2)compare(false);
   v[key]=input.valueAsNumber;row.lastChild.value=v[key]+suffix;
   $('#note').textContent='';schedule();
  };
  $('#fields').append(row);
 }
}
groups.forEach(([title],i)=>{
 const button=document.createElement('button');
 button.textContent=title;button.onclick=()=>showFields(i);$('#tabs').append(button);
});
[...$('#sides').children].forEach((b,i)=>b.onclick=()=>{side=i;showFields()});
$('#clear').onclick=()=>{
 const next={...v};
 for(const [key,,,,value] of currentFields())next[key]=value;
 apply(next);
};
const wrap=yaw=>((yaw+180)%360+360)%360-180;
$('#prev').onclick=()=>apply({...v,yaw:wrap(v.yaw-45)});
$('#next').onclick=()=>apply({...v,yaw:wrap(v.yaw+45)});
$('#front').onclick=()=>apply({...v,yaw:0,pitch:0});
$('#home').onclick=()=>apply({...v,yaw:flight.yaw,pitch:flight.pitch});
let comparing=false;
function compare(on){
 comparing=on;
 $('#compare').textContent=on?'내 자세로 복귀':'이전 자세 보기';
 $('#compare').setAttribute('aria-pressed',on);
 schedule();
}
$('#compare').onclick=()=>compare(!comparing);
function apply(values,msg=''){
 if(comparing&&Object.keys(neutral).some(k=>values[k]!==v[k]))compare(false);
 backup={...v};v=values;showFields();schedule();$('#note').textContent=msg;
}
$('#base').onclick=()=>{compare(false);apply(preset())};
$('#suggest').onclick=()=>{compare(false);apply(preset(true))};
function selectFlight(pose){
 compare(false);
 const cameraView=mode===3?{yaw:v.yaw,pitch:v.pitch,zoom:v.zoom,dx:0,dy:0}:{yaw:flight.yaw,pitch:flight.pitch};
 apply({...pose,...cameraView});
}
$('#flight').onclick=()=>selectFlight(flight);
$('#balanced').onclick=()=>selectFlight(balanced);
$('#fit').onclick=()=>{compare(false);apply({...fitted})};
$('#undo').onclick=()=>apply(backup);
const slot=(version=2)=>'aegis-front:warden-fit:v'+version+':'+$('#slot').selectedIndex;
$('#slot').onchange=()=>$('#note').textContent='';
$('#save').onclick=()=>{
 if(comparing)compare(false);
 try{
  localStorage.setItem(slot(),JSON.stringify({version:2,values:v}));
  $('#note').textContent=$('#slot').value+'에 체형·자세·시점을 저장했어.';
 }catch{$('#note').textContent='브라우저 저장 공간을 확인해 줘.'}
};
$('#load').onclick=()=>{
 if(comparing)compare(false);
 try{
  const raw=localStorage.getItem(slot())??localStorage.getItem(slot(1));
  if(!raw){$('#note').textContent='비어 있는 슬롯이야.';return}
  apply(restore(raw),'저장한 체형·자세·시점을 불러왔어.');
 }catch{$('#note').textContent='저장값을 읽을 수 없어.'}
};
let drag;
view.onpointerdown=e=>{
 if(e.button!==0)return;
 backup={...v};view.setPointerCapture(e.pointerId);drag=[e.clientX,v.yaw];
};
view.onlostpointercapture=()=>drag=null;
view.onpointermove=e=>{
 if(!drag)return;
 const yaw=Math.round(drag[1]+(e.clientX-drag[0])*360/view.clientWidth);
 v.yaw=wrap(yaw);
 if($('#yaw')){$('#yaw').value=v.yaw;$('#yaw').nextElementSibling.value=v.yaw+'°'}
 schedule();
};

// Isolate the navy backdrop for the comparison layer only.
function prepareMask(){
 mask.width=art.width;mask.height=art.height;
 const c=mask.getContext('2d');c.drawImage(art,0,0);
 const pixels=c.getImageData(0,0,mask.width,mask.height),d=pixels.data;
 for(let i=0;i<d.length;i+=4){
  const bg=d[i]<20&&d[i+1]<26&&d[i+2]>19&&d[i+2]<46&&d[i+2]-d[i]>10;
  d[i+3]=bg?0:255;
 }
 c.putImageData(pixels,0,0);
}
function render(){
 $('#angle').value=v.yaw+'°';
 for(const [id,pose] of [['flight',flight],['balanced',balanced]]){
  $('#'+id).setAttribute('aria-pressed',!comparing&&Object.keys(neutral).every(k=>v[k]===pose[k]));
 }
 $('#front').setAttribute('aria-pressed',v.yaw===0&&v.pitch===0);
 $('#home').setAttribute('aria-pressed',v.yaw===flight.yaw&&v.pitch===flight.pitch);
 fitPose(rig,comparing?{...v,...neutral}:v);
 const {bounds,points}=measure(rig,v.pitch),body=bounds.body;
 const height=body.max.y-body.min.y,scale=H*unit*v.zoom/100/height;
 const center=body.getCenter(new T.Vector3());
 const dx=N/2+v.dx*H*unit/100,dy=N/2+v.dy*H*unit/100;
 const project=p=>[dx+(p.x-center.x)*scale,dy-(p.y-center.y)*scale];
 proj=Object.fromEntries(Object.entries(points).map(([k,p])=>[k,project(p)]));
 const span=Math.max(height,body.max.x-body.min.x)*1.12;
 camera.zoom=8.3/span;camera.updateProjectionMatrix();
 camera.rotation.set(T.MathUtils.degToRad(v.pitch),0,0);
 camera.position.copy(center).add(new T.Vector3(0,0,14)).applyQuaternion(camera.quaternion);
 const color=capture();
 scene.overrideMaterial=depthMaterial;
 const depth=capture().data;
 scene.overrideMaterial=null;
 finish('Y',color,depth,off,v.outer,v.inner);
 rect=[dx-span*scale/2,dy-span*scale/2,span*scale,span*scale];
 const metrics=[];
 for(const [key,label] of [['head','머리'],['chest','흉부']]){
  const box=ref.boxes[key],b=bounds[key];
  metrics.push([label+' 폭',(box[2]-box[0])/H,(b.max.x-b.min.x)/height],
    [label+' 높이',(box[3]-box[1])/H,(b.max.y-b.min.y)/height]);
 }
 metrics.push(['머리 / 흉부 폭',metrics[0][1]/metrics[2][1],metrics[0][2]/metrics[2][2]]);
 $('tbody').innerHTML=metrics.map(([label,r,m])=>{
  const diff=+(100*(m-r)).toFixed(1);
  return '<tr><td>'+label+'</td><td>'+(r*100).toFixed(1)+'%</td><td>'+(m*100).toFixed(1)+'%</td><td style="color:'+(Math.abs(diff)<2?mint:rose)+'">'+(diff>0?'+':'')+diff.toFixed(1)+'</td></tr>';
 }).join('');
}
function guides(){
 let sum=0,count=0;
 for(const [key,[,x,y]] of Object.entries(ref.points)){
  if(pin.value&&pin.value!==key)continue;
  const [a,b]=refXY(x,y),[u,w]=proj[key];
  sum+=Math.hypot(a-u,b-w);count++;
  ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(u,w);
  ctx.strokeStyle='#e9f3ff';ctx.lineWidth=3;ctx.stroke();
  ctx.strokeStyle='#07101e';ctx.lineWidth=4;
  ctx.save();ctx.translate(a,b);ctx.rotate(Math.PI/4);ctx.fillStyle=rose;ctx.fillRect(-9,-9,18,18);ctx.strokeRect(-9,-9,18,18);ctx.restore();
  ctx.beginPath();ctx.arc(u,w,10,0,Math.PI*2);ctx.fillStyle=mint;ctx.fill();ctx.stroke();
 }
 $('#distance').textContent=(pin.value?'거리 ':'평균 ')+(100*sum/count/(H*unit)).toFixed(1)+'% · 전고';
}
$('#align').onclick=()=>{
 if(!ready)return;
 if(dirty)render();
 const aligned={...v};
 const keys=Object.keys(ref.points);
 for(const [i,name] of ['dx','dy'].entries()){
  const delta=keys.reduce((sum,k)=>{
   const [,x,y]=ref.points[k];
   return sum+refXY(x,y)[i]-proj[k][i];
  },0)/keys.length;
  aligned[name]=T.MathUtils.clamp(Math.round(v[name]+100*delta/(H*unit)),-20,20);
 }
 apply(aligned,'16개 기준점의 평균 위치를 맞췄어.');
};
function draw(){
 pending=false;
 if(dirty){render();dirty=false}
 ctx.clearRect(0,0,N,N);
 const refRect=[...refXY(0,0),art.width*unit,art.height*unit];
 ctx.save();
 if(mode===1){
  ctx.drawImage(mask,...refRect);ctx.globalCompositeOperation='source-in';
  ctx.fillStyle='#af604e';ctx.fillRect(0,0,N,N);
  const tint=maskLayer.getContext('2d');
  tint.globalCompositeOperation='copy';tint.drawImage(off,0,0);
  tint.globalCompositeOperation='source-in';tint.fillStyle='#4b9e9a';tint.fillRect(0,0,size,size);
  ctx.globalCompositeOperation='lighter';ctx.imageSmoothingEnabled=false;ctx.drawImage(maskLayer,...rect);
 }else{
  if(mode!==3){
   ctx.globalAlpha=mode===2 ? .36:$('#art').value/100;ctx.drawImage(art,...refRect);
  }
  ctx.globalAlpha=mode===3?1:mode===2 ? .47:$('#model').value/100;
  ctx.imageSmoothingEnabled=false;ctx.drawImage(off,...rect);
 }
 ctx.restore();
 if(mode===2)guides();
}
const maskLayer=off.cloneNode();
choose(3);showFields();
try{
 art.src='art/warden/v/01-key.png';
 const [glb]=await Promise.all([new GLTFLoader().loadAsync('assets/warden/warden-x.glb'),art.decode()]);
 attachBlender(rig,glb.scene);markParts(rig);scene.add(rig.root);
 prepareMask();ready=true;$('#state').hidden=true;schedule();
}catch(err){$('#state').textContent='원화 또는 X 모델을 불러오지 못했어. '+err.message}
