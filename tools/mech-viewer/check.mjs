import {previewFrame,cancelPreviewFrame} from '../../web/src/preview-frames.mjs';
import {WebGLRenderer} from '../../assets/three/three.module.min.js';
import {DEFAULT_TILT} from '../../web/src/camera/board-projection.mjs';
import {stopAngle} from '../../web/src/camera/camera-motion.mjs';
import {readDraft} from '../../web/src/mechs/draft.mjs';

const $=s=>document.querySelector(s),params=new URLSearchParams(location.search);
async function setup(){
 const local=['localhost','127.0.0.1'].includes(location.hostname);
 const stage=local&&params.has('draft')?'draft':local&&params.has('test')?'test-output':'mechs';
 const id=params.get('draft')??params.get('test')??params.get('id')??'05-regulus';
 if(!/^\d{2,}-[a-z0-9-]+$/.test(id))throw Error('올바른 기체 번호가 필요합니다.');
 const draft=stage==='draft'?await readDraft(id):null;
 const dir=draft?.dir??new URL('../../'+stage+'/'+id+'/',import.meta.url);
 const mech=draft?.mech??await (await fetch(new URL('mech.json',dir))).json();
 const {createFieldRig}=await import(new URL(mech.fieldViewer??'05-motion/field.mjs',dir).href);
 const rig=await createFieldRig(new URL(mech.model,dir).href,new WebGLRenderer({alpha:true}));
 $('h1').textContent=mech.name+' · '+(mech.study?.modelRevision??mech.version);
 $('#plan').href=new URL('02-blueprint/final.svg',dir);
 $('#back').hidden=stage!=='mechs';
 $('#back').href='./mech-viewer.html?id='+id;
 const select=$('select'),slider=$('[type=range]');
 for(const [key,clip] of Object.entries(rig.clips))select.add(new Option(clip.label,key));
 const views=Array.from({length:8},(_,i)=>{
  const yaw=stopAngle(i)*Math.PI/2-Math.PI/4;
  const figure=document.createElement('figure'),canvas=document.createElement('canvas');
  figure.innerHTML='<figcaption>0'+(i+1)+'<output>'+Math.round((yaw*180/Math.PI+360)%360)+'°</output></figcaption><div class="stage"></div>';
  figure.lastChild.append(canvas);$('main').append(figure);
  return {canvas,yaw};
 });
 let active=false,frame,last;
 const draw=()=>{
  const t=slider.value/1000;
  $('output').textContent=Math.round(t*100)+'%';
  for(const {canvas,yaw} of views)rig.draw(canvas,yaw,DEFAULT_TILT*Math.PI/180,select.value,t,null,'ally',$('#fx').checked);
 };
 function tick(now){
  if(last)slider.value=(+slider.value+(now-last)/rig.clips[select.value].duration)%1000;
  last=now;draw();frame=previewFrame(tick);
 }
 function play(on){active=on;last=null;cancelPreviewFrame(frame);if(on)frame=previewFrame(tick);$('#play').textContent=on?'일시 정지':'재생'}
 select.onchange=$('#peak').onclick=()=>{play(false);slider.value=1000*rig.clips[select.value].peak;draw()};
 slider.oninput=()=>{play(false);draw()};
 $('#fx').onchange=draw;
 $('#compact').onchange=()=>$('main').classList.toggle('compact',$('#compact').checked);
 $('#play').onclick=()=>play(!active);
 draw();$('[role=status]').hidden=true;
}
setup().catch(e=>{$('[role=status]').textContent='검수 준비 실패 · '+e.message;console.error(e)});
