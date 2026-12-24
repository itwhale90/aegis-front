import {boardProjection,DEFAULT_TILT} from './board-projection.mjs';
import {pilots,svgField} from './terrain-study.mjs';
import {createMechRenderer} from './mech-renderer.mjs';
import {factoryScene} from './terrain-model.mjs';
import {baseSpriteSource,spriteSheetSize} from './sprites.mjs';

const $=s=>document.querySelector(s),views=[...document.querySelectorAll('.view')];
const mech=createMechRenderer(true),pitch=DEFAULT_TILT*Math.PI/180,unit=80*.72*Math.SQRT2;
let turn=0,zoom=1,dx=0,dy=0,show=true,drag,model;
const canvas=document.createElement('canvas');
views[2].append(canvas);
if(mech.available)model=factoryScene(canvas);
else views[2].innerText='3D 시안은 WebGL 2가 필요합니다.';
const sheets=views.map(view=>{
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 view.append(svg);return svg;
});
const sprites=new Map();
function mechImage(v){
 const key=turn+v.id;
 if(sprites.has(key))return sprites.get(key);
 let art;
 if(mech.available){
  const c=document.createElement('canvas');
  mech.render(c,{...v,yaw:turn*Math.PI/4+(v.team==='ally'?-Math.PI/4:Math.PI*.75),pitch,aligned:true,paint:1});
  art='<image href="'+c.toDataURL()+'" x="-55" y="-89" width="110" height="110" style="image-rendering:pixelated"/>';
 }else{
  const {url,frame}=baseSpriteSource(v.type),size=spriteSheetSize(v.type);
  art='<svg x="-32" y="-70" width="64" height="64" viewBox="'+frame.join(' ')+'"><image href="'+url+'" width="'+size.width+'" height="'+size.height+'"/></svg>';
 }
 sprites.set(key,art);return art;
}
function actors(p){
 return pilots.map(v=>({...v,...p.point(v)})).sort((a,b)=>a.y-b.y).map(v=>{
  const ally=v.team==='ally',rim=ally?'<ellipse rx="29" ry="12"/>':'<path d="M-30 0L0 -15L30 0L0 15Z"/>';
  return '<g transform="translate('+v.x+','+v.y+')"><g stroke="'+(ally?'#65cfff':'#ff7b69')+'" stroke-width="3" fill="#18202a99">'+rim+'</g>'+mechImage(v)+'</g>';
 }).join('');
}
let center;
function draw(){
 const p=boardProjection({mapId:'study'},'angled',turn/2);
 center=p.ground(320,320);
 const units=show?actors(p):'';
 sheets.forEach((s,i)=>{s.innerHTML=(i<2?svgField(p,i===1):'')+units;});
 $('#angle').textContent=turn*45+'°';$('#units').ariaPressed=String(show);
 camera();
}
function camera(){
 const span=500/zoom,cx=center.x+dx,cy=center.y-34+dy;
 sheets.forEach(s=>s.setAttribute('viewBox',[cx-span,cy-.8*span,2*span,1.6*span].join(' ')));
 model?.(Math.PI/4+turn*Math.PI/4,pitch,span/unit,dx/unit,(34-dy)/unit);
 $('#scale').textContent=Math.round(zoom*100)+'%';$('#zoom').value=Math.round(zoom*100);
}
function rotate(step){turn=(turn+step+8)%8;draw();}
$('#next').onclick=()=>rotate(1);$('#prev').onclick=()=>rotate(-1);
$('#reset').onclick=()=>{turn=dx=dy=0;zoom=1;show=true;draw();};
$('#units').onclick=()=>{show=!show;draw();};
$('#zoom').oninput=e=>{zoom=e.target.value/100;camera();};
function select(n){
 [...$('#modes').children].forEach((b,i)=>b.ariaPressed=String(n===i));
 $('#panes').classList.toggle('single',!!n);
 views.forEach((v,i)=>v.parentElement.hidden=n!==0&&i+1!==n);
}
[...$('#modes').children].forEach((b,i)=>b.onclick=()=>select(i));
window.onkeydown=e=>{if(e.repeat)return;const key=e.key.toLowerCase();if(key==='q'||key==='e')rotate(key==='q'?-1:1);};
for(const view of views){
 view.oncontextmenu=e=>e.preventDefault();
 view.onwheel=e=>{
  e.preventDefault();
  const r=view.getBoundingClientRect(),prev=zoom;
  zoom=Math.min(2.4,Math.max(.85,Math.round(zoom*100-Math.sign(e.deltaY)*10)/100));
  const scale=1000*(1/prev-1/zoom)/r.width;
  dx+=(e.clientX-r.left-r.width/2)*scale;dy+=(e.clientY-r.top-r.height/2)*scale;
  camera();
 };
 view.onpointerdown=e=>{
  view.setPointerCapture(e.pointerId);
  drag={x:e.clientX,y:e.clientY,id:e.pointerId,rotate:e.button===2};
 };
 view.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  const x=e.clientX-drag.x,y=e.clientY-drag.y;
  if(drag.rotate){if(Math.abs(x)<38)return;rotate(Math.sign(x));}
  else{
   const ratio=1000/view.clientWidth/zoom;
   dx=Math.max(-410,Math.min(410,dx-x*ratio));dy=Math.max(-320,Math.min(320,dy-y*ratio));camera();
  }
  drag.x=e.clientX;drag.y=e.clientY;
 };
 view.onlostpointercapture=()=>{drag=null;};
}
select(0);draw();
