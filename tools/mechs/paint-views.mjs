import {createMechRenderer,paintNames} from '../../web/src/mechs/mech-renderer.mjs';

const {render,available}=createMechRenderer(true);
const grid=document.querySelector('.grid');
const buttons=document.querySelectorAll('nav button');
const views=[];
for(const [type,name,code] of [['line','워든','WARDEN'],['shield','아이기스','AEGIS'],['scout','스트라이더','STRIDER'],['cannon','랜서','LANCER']]){
 grid.insertAdjacentHTML('beforeend','<div class="name">'+name+'<small>'+code+'</small></div>');
 for(let paint=0;paint<paintNames.length;paint++){
  const pair=document.createElement('div');
  pair.className='pair';
  for(const team of ['ally','enemy']){
   const canvas=document.createElement('canvas');
   canvas.setAttribute('aria-label',name+' '+(team==='ally'?'아군':'적군')+' '+paintNames[paint]);
   views.push({canvas,type,team,paint});
   pair.append(canvas);
  }
  grid.append(pair);
 }
}
function show(mode){
 buttons.forEach((button,i)=>button.setAttribute('aria-pressed',i===mode));
 for(const {canvas,type,team,paint} of views){
  const yaw=[-45,0,180,team==='ally'?-45:135][mode]*Math.PI/180;
  render(canvas,{type,team,paint,yaw,pitch:Math.PI/6,aligned:mode===1||mode===2});
 }
}
if(available){
 buttons.forEach((button,i)=>button.onclick=()=>show(i));
 show(0);
}else grid.textContent='도색 비교에는 WebGL 2가 필요합니다.';
