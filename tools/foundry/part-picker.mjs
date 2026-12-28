import * as T from '../../assets/three/three.module.min.js';
import {GLTFLoader} from '../../assets/three/GLTFLoader.js';
import {inkPass} from '../../web/src/mechs/pixel-ink.mjs';
import {slotOf} from './slots.mjs';

// Render only while the chooser is open. Reuse the studio renderer and keep
// the final 2D snapshots, never an array of live WebGL contexts or rigs.
async function thumbnail(canvas,{bytes,palette,info},members,renderer){
 const {scene,parser}=await new GLTFLoader().parseAsync(bytes.slice().buffer,'');
 const meshes=[],bounds=new T.Box3();
 let ink;
 try{
  scene.updateMatrixWorld(true);
  scene.traverse(o=>{
   if(!o.isMesh)return;
   const entry={o,gray:o.material};
   meshes.push(entry);
   // glTF removes dots in part names. Keep original names for slot lookup.
   const src=info.nodes[parser.associations.get(o)?.nodes];
   const name=src?.name??o.userData.name??o.name;
   const slot=slotOf({parent:o.parent.name,name});
   o.visible=members.includes(slot)&&!name.startsWith('Jet_');
   if(o.visible)bounds.expandByObject(o,true);
  });
  if(bounds.isEmpty())return false;
  const center=bounds.getCenter(new T.Vector3());
  const right=members[0].endsWith('R');
  const camera=new T.OrthographicCamera(-1,1,1,-1,1,800);
  camera.position.copy(center).add(new T.Vector3(right?200:-200,115,members[0]==='weapon'?90:255));
  camera.lookAt(center);
  camera.updateMatrixWorld();
  const rect=bounds.applyMatrix4(camera.matrixWorldInverse);
  const h=Math.max(rect.max.x,rect.max.y,-rect.min.x,-rect.min.y)*1.04;
  Object.assign(camera,{left:-h,right:h,top:h,bottom:-h});
  camera.updateProjectionMatrix();
  ink=inkPass(meshes.filter(m=>m.o.visible),{position:new T.Vector3(-3,6,4)},{position:new T.Vector3(2,4,-4)},true,palette);
  ink(renderer,scene,camera,canvas.getContext('2d'),canvas.width,{outer:2,inner:1});
  return true;
 }finally{
  ink?.dispose();
  for(const {o,gray} of meshes){o.geometry.dispose();gray.dispose()}
 }
}

export function addPartPicker({input,label,list,members,renderer,build}){
 const launch=document.createElement('button');
 launch.type='button';
 launch.textContent='목록';
 launch.className='open-picker';
 launch.setAttribute('aria-label',label+' 이미지 목록');
 launch.title=label+' 이미지 목록';
 launch.setAttribute('aria-haspopup','dialog');
 input.after(launch);
 launch.onclick=async e=>{
  e.preventDefault();
  const box=document.createElement('dialog');
  box.className='part-picker';
  box.setAttribute('aria-label',label+' 부품 선택');
  box.innerHTML='<div><strong></strong><button type="button">닫기</button></div><p>현재 체형과 도색으로 미리 봅니다. 부품을 선택하면 바로 장착됩니다.</p><section></section>';
  box.querySelector('strong').textContent=label+' 부품 선택';
  box.querySelector('button').onclick=()=>box.close();
  box.onclose=()=>box.remove();
  const grid=box.querySelector('section'),jobs=[];
  for(const {label:name,id,disabled} of list){
   if(!id)continue;
   const card=document.createElement('button'),caption=document.createElement('span'),canvas=document.createElement('canvas');
   canvas.width=canvas.height=120;
   card.type='button';
   card.disabled=!!disabled;
   card.setAttribute('aria-pressed',String(input.value===id));
   caption.textContent=name;
   card.append(canvas,caption);
   grid.append(card);
   card.onclick=()=>{
    box.close();
    if(input.value===id||!input.isConnected)return;
    input.value=id;
    input.dispatchEvent(new Event('change',{bubbles:true}));
   };
   if(disabled||id==='none')canvas.replaceWith(disabled||'—');
   else jobs.push({canvas,id});
  }
  document.body.append(box);
  box.showModal();
  for(const {canvas,id} of jobs){
   await new Promise(requestAnimationFrame);
   if(!box.open)break;
   try{
    if(!await thumbnail(canvas,build(id),members,renderer))canvas.replaceWith('장착물 없음');
   }catch(err){
    canvas.replaceWith('미리보기 불가');
    console.warn('부품 미리보기',members,id,err);
   }
  }
 };
}
