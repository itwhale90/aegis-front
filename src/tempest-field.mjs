import {squadInitial,mapOf} from './stages.mjs';
import {battleScene} from './render.mjs';
import {boardProjection,DEFAULT_TILT} from './board-projection.mjs';
import {createMechRenderer} from './mech-renderer.mjs';
import {makeTempest,poseTempest,seconds} from './tempest-model.mjs';
import {pixelEffect,preloadPixelFx} from './pixel-fx.mjs';
import {Vector3} from '../assets/three/three.module.min.js';

const $=id=>document.getElementById(id),board=$('board');
const state=squadInitial(),{width,height}=mapOf(state);
// Reuse the infantry marker and meter only in this isolated display scene.
state.units.t={...state.units.a3,id:'t',x:3,y:2};
state.selected='t';
const units=Object.values(state.units);
for(const [id,x,y] of [['a1',3,4],['a2',1,4],['a3',0,0],['a4',2,0],['e1',7,3],['e3',6,3],['e4',5,3]]){
 Object.assign(state.units[id],{x,y});
}
const model=makeTempest();
const tubes=Array.from({length:12},(_,i)=>model.pods[i%2].tubes[i>>1]);
const {render,available}=createMechRenderer(true,{type:'tempest',model,pose:poseTempest,
 project:camera=>tubes.map(port=>port.getWorldPosition(new Vector3()).project(camera))});
const ui={view:'angled',rotation:0,tilt:DEFAULT_TILT,cellSize:94,busy:true,depthScale:{far:1,near:1}};
let projection,zoom=1,target=state.units.e3,busy=false,area,ports;
const cells=Array.from({length:width*height},(_,i)=>({x:i%width,y:Math.floor(i/width)}));
const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const point=p=>projection.point(p);
const actor=u=>board.querySelector('[data-unit="'+u.id+'"]');
function draw(u,clip=0,t=0){
 const v=u.id==='t'&&clip===3?projection.vector(distance(target,u)?target.x-u.x:1,target.y-u.y):projection.vector(u.team==='ally'?1:-1,0);
 const sprite=actor(u).querySelector('.mech-sprite');
 const canvas=sprite.querySelector('canvas')||document.createElement('canvas');
 if(!canvas.parentNode){canvas.className='flight-model';sprite.append(canvas)}
 const pitch=ui.tilt*Math.PI/180;
 const yaw=Math.atan2(-v.x,v.y/Math.sin(pitch));
 const projected=render(canvas,{type:u.id==='t'?'tempest':u.type,team:u.team,paint:1,yaw,pitch,clip,t});
 if(u.id==='t'){
  const matrix=board.getScreenCTM().inverse().multiply(actor(u).querySelector('.grounded-sprite').getScreenCTM());
  ports=projected.map(p=>new DOMPoint(p.x*55,-p.y*55).matrixTransform(matrix));
 }
}
function frame(){
 const positions=units.map(point);
 const xs=positions.map(p=>p.x),ys=positions.map(p=>p.y);
 const cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2-40;
 const w=(Math.max(...xs)-Math.min(...xs)+180)/zoom,h=(Math.max(...ys)-Math.min(...ys)+190)/zoom;
 board.setAttribute('viewBox',[cx-w/2,cy-h/2,w,h].join(' '));
}
function scene(){
 projection=boardProjection(state,ui.view,ui.rotation,ui.tilt);
 frame();
 board.innerHTML=battleScene(state,ui,projection,true).markup;
 actor(state.units.t).setAttribute('aria-label','템페스트');
 board.querySelector('.map-unit').insertAdjacentHTML('beforebegin','<g id="aim"/>');
 board.insertAdjacentHTML('beforeend','<g id="shots"/>');
 for(const u of units)draw(u);
 aim();
}
function aim(){
 area=[target,...cells.filter(c=>distance(target,c)===1)];
 $('aim').innerHTML=area.map((p,i)=>`<rect transform="${projection.tile(p.x,p.y)}" x="2" y="2" width="76" height="76" fill="#ff6633" fill-opacity="${i?.18:.45}" stroke="#ffb468" stroke-width="${i?2:4}"/>`).join('');
 const hits=units.filter(u=>u.team==='enemy'&&distance(u,target)<=1);
 $('count').textContent='포착 '+hits.length+'기　·　'+area.length+'칸';
}
board.onclick=e=>{
 if(busy)return;
 const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(board.getScreenCTM().inverse());
 const u=state.units[e.target.closest('[data-unit]')?.dataset.unit];
 const hit=cells.findLast(c=>{
  const v=projection.inverse(p.x,p.y+projection.lift(c.x,c.y));
  return Math.abs(v.x-c.x*80-40)<=40&&Math.abs(v.y-c.y*80-40)<=40;
 });
 if(u||hit){target=u||hit;aim()}
};
for(const [id,step] of [['left',-.5],['right',.5]])$(id).onclick=()=>{ui.rotation+=step;scene()};
function scale(step){zoom=Math.max(.65,Math.min(1.85,zoom+step));frame()}
$('plus').onclick=()=>scale(.15);
$('minus').onclick=()=>scale(-.15);
board.onwheel=e=>{e.preventDefault();if(!busy)scale(-Math.sign(e.deltaY)*.1)};
$('reset').onclick=()=>{zoom=1;ui.rotation=0;target=state.units.e3;scene()};
preloadPixelFx();
if(available)scene();
else{$('count').textContent='WebGL 2 지원이 필요합니다';$('launch').disabled=true}


function missile(layer,index,to){
 const ns='http://www.w3.org/2000/svg';
 const group=document.createElementNS(ns,'g');
 group.innerHTML='<path stroke="#cfdedc" opacity=".55" stroke-width="3" fill="none"/><g><path d="M-6 -2 L-25 0 -6 2" fill="#ff9d39"/><path d="M-6 -1 L-17 0 -6 1" fill="#fffdd3"/><path d="M-7 -5 L-2 -2 H5 L10 0 5 2 H-2 L-7 5Z" fill="#ff6847" stroke="#271b29"/><path d="M-6 -1.5 H4 V1.5 H-6Z" fill="#fff4dd"/></g>';
 layer.append(group);
 const start=ports[index],end=point(to);
 const dx=end.x-start.x,dy=end.y-start.y;
 const arc=65+index%3*17,spread=(index%2?1:-1)*(22+index*2);
 const at=t=>[start.x+t*dx+spread*4*t*(1-t),start.y+t*dy-arc*4*t*(1-t)];
 return t=>{
  const p=at(t),q=at(t+.01);
  group.firstChild.setAttribute('d','M'+[.32,.24,.16,.08,0].map(d=>at(Math.max(0,t-d))).join(' L'));
  group.lastChild.setAttribute('transform','translate('+p+') rotate('+Math.atan2(q[1]-p[1],q[0]-p[0])*180/Math.PI+')');
  if(t>=1)group.remove();
 };
}
function launch(){
 if(busy)return;
 busy=true;
 const controls=document.querySelectorAll('button');
 controls.forEach(b=>b.disabled=true);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const layer=$('shots'),start=performance.now(),duration=seconds[3]*1000;
 const hit=new Set();
 const rounds=tubes.map((_,i)=>({to:area[i%area.length],time:duration*(.26+i/24),flight:290+i%3*30}));
 function tick(now){
  const age=now-start;
  if(!reduced&&age<duration)draw(state.units.t,3,age/duration);
  for(const [i,r] of rounds.entries()){
   const t=(age-r.time)/r.flight;
   if(t<0||r.done)continue;
   if(!reduced){
    if(!r.move){
     r.move=missile(layer,i,r.to);
     pixelEffect(layer,'muzzle-pistol',ports[i],{duration:108,scale:.32,end:12,angle:-55});
    }
    r.move(Math.min(1,t));
   }
   if(t<1)continue;
   r.done=true;
   if(hit.has(r.to))continue;
   hit.add(r.to);
   const p=point(r.to);
   if(!reduced){
    const blast=document.createElementNS('http://www.w3.org/2000/svg','g');
    blast.setAttribute('transform','translate('+p.x+' '+p.y+')');
    blast.innerHTML='<ellipse rx="31" ry="14" fill="#ff893f" stroke="#ffdf77" stroke-width="2"/><path fill="#fff3b2" d="M-16 0L-25 -19 -11 -13 -14 -33 -3 -23 5 -48 8 -19 22 -27 14 -9 24 -6 10 1Z"/>';
    layer.append(blast);
    for(const part of blast.children)part.animate([{transform:'scale(.2)',opacity:1},{transform:'scale(1)',opacity:0}],{duration:235,fill:'forwards'});
   }
   pixelEffect(layer,'heavy-landing',p,{duration:350,scale:.63,fade:true});
   pixelEffect(layer,'hit-spark',{x:p.x,y:p.y-17},{duration:215,scale:.7});
   for(const u of units)if(u.team==='enemy'&&!distance(u,r.to)){
    actor(u).querySelector('canvas').animate([{filter:'brightness(3)'},{filter:'none'}],{duration:210});
   }
  }
  if(age<duration+350)return requestAnimationFrame(tick);
  draw(state.units.t);
  layer.replaceChildren();
  controls.forEach(b=>b.disabled=false);
  busy=false;
 }
 requestAnimationFrame(tick);
}
$('launch').onclick=launch;

