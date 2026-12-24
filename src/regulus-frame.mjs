import * as T from '../assets/three/three.module.min.js';
import {GLTFLoader} from '../assets/three/GLTFLoader.js';
const $=id=>document.getElementById(id),rad=T.MathUtils.degToRad;
const [gltf,record]=await Promise.all([new GLTFLoader().loadAsync('art/regulus/regulus-r1.glb'),fetch('art/regulus/05-joints.json').then(r=>r.json())]);
const scene=new T.Scene(),model=gltf.scene,renderer=new T.WebGLRenderer({alpha:true,antialias:true});
const cam=new T.OrthographicCamera(-88,88,71.5,-71.5,1,500);
const sun=new T.DirectionalLight(0xfff5ed,2.45),rim=new T.DirectionalLight(0xd9ebff,2);
sun.position.set(-3,6,4);rim.position.set(2,4,-4);
scene.add(model,sun,rim,new T.HemisphereLight(0xe6efff,0x9ca2b1,1.5));
const find=id=>model.getObjectByName(id);
const pivots=new Map(),parts=[];
for(const p of record.points)for(const s of p.X?['L','R']:['']){
 const obj=find(p.id+s);
 pivots.set(obj.name,obj);
}
model.traverse(o=>{if(o.isMesh)parts.push(o)});
const state={frame:true,guides:true,gear:true};
const angles=[0,45,90,135,180,-135,-90,-45];
const thumbs=angles.map(a=>{
 const button=document.createElement('button'),c=document.createElement('canvas');
 c.width=240;c.height=195;button.append(c,a+'°');
 button.onclick=()=>rotate(a);$('angles').append(button);return c;
});
const norm=a=>((a+540)%360)-180;
const views=new Map([[0,'정면'],[-90,'좌향 측면'],[90,'우향 측면'],[-180,'후면']]);
const coords=(node,w,h)=>{
 const pos=node.getWorldPosition(new T.Vector3()).project(cam);
 return [(1+pos.x)*w/2,(1-pos.y)*h/2];
};
const keypoints=['booster','nozzle','knee'];
function draw(canvas,angle,skeleton=false,mini=false){
 const {width:w,height:h}=canvas,ctx=canvas.getContext('2d');
 if(renderer.domElement.width!==w)renderer.setSize(w,h,false);
 for(const o of parts)o.visible=o.name.startsWith('Frame')||(!skeleton&&(!o.name.startsWith('Pack')||state.gear));
 cam.position.set(-210*Math.sin(rad(angle)),60,210*Math.cos(rad(angle)));cam.lookAt(0,60,0);
 renderer.render(scene,cam);ctx.clearRect(0,0,w,h);ctx.drawImage(renderer.domElement,0,0);
 if(mini)return;
 const path=([x,y],[u,v])=>{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()};
 if(state.guides){
  ctx.lineWidth=1.7;ctx.setLineDash([7,7]);ctx.font='bold 20px system-ui';
  for(const id of keypoints){
   if(id!=='knee'&&!state.gear)continue;
   const node=find(id+'R'),[,y]=coords(node,w,h);
   ctx.strokeStyle='#ffc364b0';path([0,y],[w,y]);ctx.fillStyle='#ffcf7d';
   const p=record.points.find(p=>p.id===id);
   ctx.fillText(p.label+'  '+node.getWorldPosition(new T.Vector3()).y.toFixed(1),12,y-6);
  }
  ctx.setLineDash([]);
 }
 if(skeleton){
  ctx.strokeStyle='#70ffde';ctx.lineWidth=3.2;
  for(const [id,node] of pivots){
   if(/^(crest|crown|packTop)/.test(id))continue;
   if(!state.gear&&/^(jetMount|booster|nozzle)/.test(id))continue;
   const parent=id.startsWith('hip')?find('waist'):node.parent;
   const pt=coords(node,w,h);
   if(pivots.has(parent.name))path(pt,coords(parent,w,h));
   ctx.fillStyle='#78e7d5';ctx.beginPath();ctx.arc(...pt,6,0,Math.PI*2);ctx.fill();
  }
 }
 if(state.guides)for(const id of keypoints)for(const s of ['L','R']){
  if(id!=='knee'&&!state.gear)continue;
  const pt=coords(find(id+s),w,h);ctx.fillStyle='#122136';ctx.strokeStyle='#ffc76e';ctx.lineWidth=3;
  ctx.beginPath();ctx.arc(...pt,8,0,Math.PI*2);ctx.fill();ctx.stroke();
 }
}
let pending=false,refresh=true;
function update(all=true){
 refresh||=all;
 if(pending)return;pending=true;
 requestAnimationFrame(()=>{
  pending=false;
  for(const s of ['L','R']){
   find('shoulder'+s).rotation.z=rad($('shoulder').value)*(s==='L'?-1:1);
   find('knee'+s).rotation.x=rad($('knee').value);
  }
  for(const input of document.querySelectorAll('input'))input.nextElementSibling.textContent=input.value+'°';
  const a=+$('yaw').value,b=norm(a-90);
  $('left').textContent='01　/　'+(views.get(norm(a))||'사선')+'  '+a+'°';
  $('right').textContent='02　/　'+(views.get(b)||'사선')+'  '+b+'°';
  draw($('a'),a);draw($('b'),b,state.frame);
  thumbs.forEach((c,i)=>{
   c.parentNode.setAttribute('aria-pressed',norm(a)===norm(angles[i]));
   if(refresh)draw(c,angles[i],false,true);
  });
  refresh=false;
  $('status').textContent='단위 U　·　뿔 제외 본체 100　/　'+(state.frame?'두 번째 뷰는 내부 프레임':'두 화면 모두 장갑 표시');
 });
}
function rotate(angle){$('yaw').value=norm(Math.round(angle));update(false)}
for(const k of Object.keys(state))$(k).onclick=()=>{$(k).setAttribute('aria-pressed',state[k]=!state[k]);update(k==='gear')};
for(const input of document.querySelectorAll('input'))input.oninput=()=>update(input.id!=='yaw');
$('reset').onclick=()=>{for(const input of document.querySelectorAll('input'))input.value=0;update()};
for(const canvas of [$('a'),$('b')]){
 let start;
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);start=[e.clientX,+$('yaw').value]};
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))rotate(start[1]+(e.clientX-start[0])*300/canvas.clientWidth)};
}
update();
