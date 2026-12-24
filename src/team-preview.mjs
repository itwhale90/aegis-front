import {battleScene,updateBoard} from './render.mjs';
import {elevationInitial} from './stages.mjs';
import {boardProjection,DEFAULT_TILT,normalizeRotation} from './board-projection.mjs';
import {installMapGestures} from './map-gestures.mjs';

const state=elevationInitial();
Object.assign(state.units.e4,{x:4,y:4});
Object.assign(state.units.e3,{x:5,y:3});
state.units.a4.acted=true;
state.selected='a1';
const ui={view:'angled',rotation:0,tilt:DEFAULT_TILT,cellSize:70,busy:true,dir:'E'};
const main=document.querySelector('main');
const variants=['기존 방식','체력바 중심','부분 도색','조합형'];
const styles=`
body{margin:0;background:#1a2529;overflow:hidden}
body #board{width:100%;height:100vh;min-height:0;max-height:none;aspect-ratio:auto}
#board .hover-air,#board .idle-flame{animation:none}
.map-unit{--team:#60c6ff}
.map-unit:has(.enemy-label){--team:#ff6654}
.bars #board .unit-label{display:none}
.bars #board .hp-slot.filled:not(.extra){fill:var(--team);stroke:none}
.bars .unit-readout>g:first-child{transform:translateY(-62px)}
.bars .team-ring{opacity:.45}
.paint #board .idle-flame,.paint #board .idle-flame path{fill:var(--team)}
.paint #board .mech-sprite::after{content:"";display:block;width:100%;height:100%;background:var(--team);mask-image:var(--atlas);mask-size:var(--size);mask-position:var(--pos);mask-repeat:no-repeat;clip-path:polygon(0 18%,39% 22%,34% 36%,0 32%,0 18%,51% 29%,80% 30%,79% 37%,51% 36%,51% 29%);opacity:.76}
.paint #board [data-mech=cannon]::after{clip-path:polygon(12% 36%,44% 39%,39% 51%,9% 47%)}
.combo #board .team-ring{opacity:1;stroke:var(--team)}
.combo #board .selected-corners{stroke:#ffcf56}
`;
async function panel(label,i){
 const host=document.createElement('section');
 const frame=document.createElement('iframe');
 frame.title=label;
 const title=document.createElement('b');
 title.textContent=label;
 const ready=new Promise(resolve=>frame.onload=resolve);
 const mode=['','bars','paint','bars paint combo'][i];
 frame.srcdoc=`<!doctype html><link rel="stylesheet" href="style.css"><style>${styles}</style><body class="${mode}" data-map="elevation"><svg id="board"></svg>`;
 host.append(frame,title);
 main.append(host);
 await ready;
 return frame.contentDocument.querySelector('#board');
}
const boards=await Promise.all(variants.map(panel));
function decorate(board,index){
 if(index<2)return;
 for(const sprite of board.querySelectorAll('.mech-sprite')){
  const css=sprite.style;
  css.setProperty('--atlas',css.backgroundImage);
  css.setProperty('--size',css.backgroundSize);
  css.setProperty('--pos',css.backgroundPosition);
 }
 if(index===3){
  for(const ring of board.querySelectorAll('.team-ring[data-team=enemy]')){
   const hex=board.ownerDocument.createElementNS(board.namespaceURI,'polygon');
   hex.setAttribute('points','-25,0 -13,-10 13,-10 25,0 13,10 -13,10');
   hex.setAttribute('class','team-ring');
   hex.setAttribute('fill','none');
   hex.setAttribute('stroke-width','2');
   hex.setAttribute('vector-effect','non-scaling-stroke');
   ring.replaceWith(hex);
  }
 }
}
let zoom=1,frame=0;
function draw(){
 frame=0;
 const p=boardProjection(state,ui.view,ui.rotation,ui.tilt);
 const {clientWidth:w,clientHeight:h}=boards[0];
 const scale=Math.min(w/(w<320?410:510),h/356)*zoom;
 ui.cellSize=80*scale;
 const center=p.point(state.units.a1);
 const box=[center.x-w/(2*scale),center.y-40-h/(2*scale),w/scale,h/scale];
 const {markup}=battleScene(state,ui,p,true);
 boards.forEach((board,i)=>{
  board.setAttribute('viewBox',box.join(' '));
  board.dataset.view='angled';
  updateBoard(board,markup);
  decorate(board,i);
 });
 document.querySelector('output').value=Math.round(ui.rotation*90)%360+'° · '+Math.round(zoom*100)+'%';
}
function change(turn=0,factor=1){
 ui.rotation=normalizeRotation(ui.rotation+turn);
 zoom=Math.min(3,Math.max(.6,zoom*factor));
 if(!frame)frame=requestAnimationFrame(draw);
}
document.querySelector('#overlap').onclick=()=>{
 ui.tilt=18;ui.rotation=3.5;zoom=main.clientWidth<650?2.1:1.35;change();
};
document.querySelector('#reset').onclick=()=>{
 ui.tilt=DEFAULT_TILT;ui.rotation=0;zoom=1;change();
};
document.querySelector('#reverse').onclick=()=>change(2);
document.querySelector('#plus').onclick=()=>change(0,1.18);
document.querySelector('#minus').onclick=()=>change(0,1/1.18);
let drag=null;
main.addEventListener('pointerdown',e=>{
 if(drag||!e.isPrimary){drag=null;return;}
 main.setPointerCapture(e.pointerId);
 drag={id:e.pointerId,x:e.clientX};
});
main.addEventListener('pointermove',e=>{
 if(drag?.id!==e.pointerId)return;
 change((e.clientX-drag.x)/180);
 drag.x=e.clientX;
});
for(const type of ['pointerup','pointercancel'])main.addEventListener(type,()=>drag=null);
main.oncontextmenu=e=>e.preventDefault();
installMapGestures({viewport:main,canPan:()=>false,onZoom:factor=>change(0,factor),onTwist:change});
new ResizeObserver(()=>change()).observe(main);
draw();
