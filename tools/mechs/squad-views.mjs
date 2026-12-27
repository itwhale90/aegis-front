import {createMechRenderer} from '../../web/src/mechs/mech-renderer.mjs';

const {available,render}=createMechRenderer(true);
const units=[['line','워든','WARDEN'],['shield','아이기스','AEGIS'],['scout','스트라이더','STRIDER'],['cannon','랜서','LANCER']];
const grid=document.querySelector('.grid'),tabs=document.querySelector('#directions'),dialog=document.querySelector('dialog');
const styles=[['clean','깔끔한 선'],['detail','굵은 픽셀']];
const modes=document.querySelectorAll('.tools button');
let direction=0;
function select(index){
 direction=index;
 for(const node of grid.querySelectorAll('[data-dir]'))node.classList.toggle('active',Number(node.dataset.dir)===index);
 Array.from(tabs.children).forEach((tab,i)=>tab.setAttribute('aria-pressed',i===index));
}
function show(mode){
 modes.forEach((button,i)=>button.setAttribute('aria-pressed',i===mode));
 const headings=mode?['정면','우측면','후면','좌측면']:['우전방','우후방','좌후방','좌전방'];
 grid.innerHTML='<div></div>';
 tabs.replaceChildren();
 headings.forEach((name,i)=>{
  const tab=document.createElement('button');
  tab.textContent=name;
  tab.onclick=()=>select(i);
  tabs.append(tab);
  grid.insertAdjacentHTML('beforeend','<div class="heading" data-dir="'+i+'"><b>'+name+'</b><div class="legend"><span>깔끔한 선</span><span>굵은 픽셀</span></div></div>');
 });
 for(const [type,name,code] of units){
  grid.insertAdjacentHTML('beforeend','<div class="label">'+name+'<small>'+code+'</small></div>');
  headings.forEach((heading,i)=>{
   const pair=document.createElement('button');
   pair.className='pair';
   pair.dataset.dir=i;
   const title=name+' · '+heading;
   pair.setAttribute('aria-label',title+' 확대');
   for(const [look,label] of styles){
    const canvas=document.createElement('canvas');
    canvas.setAttribute('aria-label',title+' · '+label);
    render(canvas,{type,look,yaw:-(i*90+(mode?0:45))*Math.PI/180,pitch:(mode?10:30)*Math.PI/180,aligned:true});
    pair.append(canvas);
   }
   pair.onclick=()=>{
    dialog.querySelector('strong').textContent=title;
    const target=dialog.querySelector('.pair');
    target.replaceChildren();
    for(const source of pair.children){
     const copy=source.cloneNode();
     copy.getContext('2d').drawImage(source,0,0);
     target.append(copy);
    }
    dialog.showModal();
   };
   grid.append(pair);
  });
 }
 select(direction);
}
dialog.onclick=e=>{if(e.target===dialog||e.target.closest('button'))dialog.close()};
if(available){
 modes.forEach((button,i)=>button.onclick=()=>show(i));
 show(0);
}else grid.textContent='이 시안은 WebGL 2를 지원하는 브라우저에서 열어주세요.';
