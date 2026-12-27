import {boardProjection,DEFAULT_TILT} from '../../web/src/camera/board-projection.mjs';
import {pilots,svgField,grid,map} from './terrain-study.mjs';
import {createMechRenderer} from '../../web/src/mechs/mech-renderer.mjs';
import {factoryScene} from '../../web/src/terrain/terrain-model.mjs';
import {baseSpriteSource,spriteSheetSize} from '../../web/src/mechs/sprites.mjs';

const $=s=>document.querySelector(s);
const style=new URLSearchParams(location.search).get('style');
const pair=style==='orbit';
const angles=pair||style==='angles',ink=angles||style==='ink';
if(ink){
 document.body.classList.add('ink');
 document.title=$('h1').textContent='3D 전장 · 외곽선과 픽셀';
 $('small').textContent='AEGIS FRONT　/　ENVIRONMENT 02';
 $('#other').href='terrain-lab.html';$('#other').textContent='← A/B/C 비교';
 $('#ink-controls').hidden=false;
 const names=['기존 3D','외곽선','굵은 픽셀','외곽선 + 굵은 픽셀'];
 $('#modes').innerHTML='<button>전체</button>'+names.map((_,i)=>'<button>C'+(i+1)+'</button>').join('');
 $('#panes').innerHTML=names.map((name,i)=>'<article><h2><b>C'+(i+1)+'</b>'+name+'</h2><div class="view"></div></article>').join('');
}
if(angles){
 document.body.classList.add('angles');
 document.title=$('h1').textContent='C2 · 정면 시점 비교';
 $('small').textContent='AEGIS FRONT　/　ENVIRONMENT 03';
 $('#angle-link').hidden=true;
 $('#other').href='?style=ink';$('#other').textContent='← 외곽선 비교';
 $('#ink-controls').hidden=true;$('#adjust').hidden=false;
 const titles=['기존 정면','약한 보정','중간 보정','직접 조절'];
 $('#modes').innerHTML='<button>전체</button>'+titles.map((_,i)=>'<button>'+(i+1)+'</button>').join('');
 $('#panes').innerHTML=titles.map((name,i)=>'<article><h2><b>0'+(i+1)+'</b>'+name+' <span></span></h2><div class="view"></div></article>').join('');
}
if(pair){
 document.body.classList.add('pair');
 document.title=$('h1').textContent='C2 · 8방향 보정 비교';
 $('small').textContent='AEGIS FRONT　/　ENVIRONMENT 04';
 $('#other').href='?style=angles';$('#other').textContent='← 보정 각도 비교';
 $('#adjust').hidden=true;
 $('#modes').innerHTML='<button>나란히</button><button>정면만</button><button>전체 보정</button>';
 $('#panes').innerHTML=['정면만 12° 보정','전체 12° 보정'].map((name,i)=>'<article><h2><b>0'+(i+1)+'</b>'+name+' <span></span></h2><div class="view"></div></article>').join('');
 $('#stops').hidden=false;
 for(let i=0;i<8;i++){
  const b=document.createElement('button');b.textContent=i*45+'°';
  b.onclick=()=>rotate((i-turn+12)%8-4);
  $('#stops').append(b);
 }
}else if(angles){
 $('#angle-link').hidden=false;$('#angle-link').href='?style=orbit';$('#angle-link').textContent='8방향 보정 비교 →';
}
const first=angles&&!pair?1:0;
const views=[...document.querySelectorAll('.view')];
const mech=createMechRenderer(true),pitch=DEFAULT_TILT*Math.PI/180,unit=80*.72*Math.SQRT2;
let turn=first,zoom=1,dx=0,dy=0,show=true,drag,model;
const canvas=document.createElement('canvas');
if(!ink)views[2].append(canvas);
if(mech.available)model=factoryScene(canvas,ink?views:null,{grid,map});
else for(const view of ink?views:[views[2]])view.innerText='3D 시안은 WebGL 2가 필요합니다.';
const sheets=views.map(view=>{
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 view.append(svg);return svg;
});
const sprites=new Map();
function mechImage(v,rotation){
 const yaw=rotation+(v.team==='ally'?-Math.PI/4:Math.PI*.75)+(angles&&$('#stance').checked?Math.PI/18:0);
 const key=yaw+v.id;
 if(sprites.has(key))return sprites.get(key);
 let art;
 if(mech.available){
  const c=document.createElement('canvas');
  mech.render(c,{...v,yaw,pitch,aligned:true,paint:1});
  art='<image href="'+c.toDataURL()+'" x="-55" y="-89" width="110" height="110" style="image-rendering:pixelated"/>';
 }else{
  const {url,frame}=baseSpriteSource(v.type),size=spriteSheetSize(v.type);
  art='<svg x="-32" y="-70" width="64" height="64" viewBox="'+frame.join(' ')+'"><image href="'+url+'" width="'+size.width+'" height="'+size.height+'"/></svg>';
 }
 if(sprites.size>=128)sprites.delete(sprites.keys().next().value);
 sprites.set(key,art);return art;
}
function actors(p,rotation){
 return pilots.map(v=>({...v,...p.point(v)})).sort((a,b)=>a.y-b.y).map(v=>{
  const ally=v.team==='ally',rim=ally?'<ellipse rx="29" ry="12"/>':'<path d="M-30 0L0 -15L30 0L0 15Z"/>';
  return '<g transform="translate('+v.x+','+v.y+')"><g stroke="'+(ally?'#65cfff':'#ff7b69')+'" stroke-width="3" fill="#18202a99">'+rim+'</g>'+mechImage(v,rotation)+'</g>';
 }).join('');
}
const frames=[];
const bearing=(index,i)=>index*45+(i===1||index%2?12:0);
let animation=0,delta=0;
function draw(only,between){
 const custom=Number($('#offset').value);
 $('#degrees').textContent=custom+'°';
 const adjustments=[0,7.5,12,custom];
 sheets.forEach((s,i)=>{
  if(only!==undefined&&only!==i)return;
  const offset=angles?adjustments[i]:0;
  const degrees=pair?(between?.[i]??bearing(turn,i)):turn*45+offset,rotation=degrees*Math.PI/180;
  const p=boardProjection({mapId:'study'},'angled',degrees/90);
  frames[i]={rotation,center:p.ground(320,320)};
  if(pair){
   const value=bearing(turn,i),change=value-bearing(turn-delta,i);
   s.closest('article').querySelector('h2 span').textContent=value+'° · '+(delta?'회전 '+Math.abs(change)+'°':'다음 ↷ '+(bearing(turn+1,i)-value)+'°');
  }else if(angles)s.closest('article').querySelector('h2 span').textContent='+'+offset+'°  ·  '+degrees+'°';
  s.innerHTML=(!ink&&i<2?svgField(p,i===1):'')+(show?actors(p,rotation):'');
 });
 if(pair){
  [...$('#stops').children].forEach((b,i)=>b.ariaPressed=String(turn===i));
  $('#match').textContent=turn%2?'같은 시점':'시점 차이 12°';
 }
 $('#angle').textContent=turn*45+'°';$('#units').ariaPressed=String(show);
 camera(only);
}
function camera(only){
 const offset=ink?15:34,span=500/zoom;
 sheets.forEach((s,i)=>{
  if(only!==undefined&&only!==i)return;
  const {center,rotation}=frames[i],cx=center.x+dx,cy=center.y-offset+dy;
  s.setAttribute('viewBox',[cx-span,cy-.8*span,2*span,1.6*span].join(' '));
  if(angles||i===2)model?.(Math.PI/4+rotation,pitch,span/unit,dx/unit,(offset-dy)/unit,angles?i:undefined);
 });
 $('#scale').textContent=Math.round(zoom*100)+'%';$('#zoom').value=Math.round(zoom*100);
}
$('#offset').oninput=()=>{
 if($('#panes').classList.contains('single'))select(4);
 draw(3);
};
$('#stance').onchange=()=>draw();
function rotate(step){
 if(!pair){turn=(turn+step*(angles?2:1)+8)%8;draw();return;}
 if(!step)return;
 cancelAnimationFrame(animation);
 delta=step;
 const start=frames.map(f=>f.rotation*180/Math.PI);
 turn=(turn+step+8)%8;
 const end=start.map((a,i)=>a+((bearing(turn,i)-a+540)%360)-180);
 const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:320;
 const time=performance.now();
 function tick(now){
  const t=duration?Math.min(1,Math.max(0,(now-time)/duration)):1;
  if(t>=1){draw();return;}
  draw(undefined,start.map((a,i)=>a+(end[i]-a)*t*t*(3-2*t)));
  animation=requestAnimationFrame(tick);
 }
 tick(time);
}
$('#next').onclick=()=>rotate(1);$('#prev').onclick=()=>rotate(-1);
for(const el of document.querySelectorAll('#ink-controls select'))el.onchange=()=>camera();
$('#reset').onclick=()=>{$('#weight').value='2';$('#pixel').value='2';cancelAnimationFrame(animation);delta=0;turn=first;dx=dy=0;$('#offset').value='17.5';$('#stance').checked=false;zoom=1;show=true;draw();};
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
for(const [i,article] of [...document.querySelectorAll('article')].entries()){
 if(!ink)continue;
 const button=document.createElement('button');button.textContent='⤢';button.setAttribute('aria-label',(angles?'시점 ':'C')+(i+1)+' 확대 또는 전체 보기');
 button.onclick=()=>select($('#panes').classList.contains('single')?0:i+1);
 article.querySelector('h2').append(button);
}
select(0);draw();
