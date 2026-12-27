import {previewFrame} from '../../web/src/preview-frames.mjs';
import {battleSpeed} from '../../web/src/effects/flight-motion.mjs';
import {pilots,studyMap,flightPose,duration} from './flight-study.mjs';
import {factoryScene} from '../../web/src/terrain/terrain-model.mjs';
import {pavement} from '../../web/src/terrain/pavement.mjs';
import {furnace} from '../../web/src/terrain/furnace.mjs';
import {createMechRenderer} from '../../web/src/mechs/mech-renderer.mjs';
import {tempestRenderer} from '../../web/src/mechs/tempest-model.mjs';
import {DEFAULT_TILT,boardProjection} from '../../web/src/camera/board-projection.mjs';
import {MAPS} from '../../core/maps/stages.mjs';

const $=id=>document.getElementById(id),canvas=()=>document.createElement('canvas');
const mech=createMechRenderer(true,tempestRenderer()),pitch=DEFAULT_TILT*Math.PI/180;
if(!mech.available){$('pair').textContent='이 시안에는 WebGL 2가 필요합니다.';throw Error('WebGL 2 unavailable')}
const W=1216,H=800,scale=.474,unit=80*.72*Math.SQRT2;
let zoom=1,offset=[0,0],time=0,last=0,running=!matchMedia('(prefers-reduced-motion: reduce)').matches;
const defaults={speed:battleSpeed*100,accel:24,brake:30,lean:100,jet:100};
const settings=Object.fromEntries(['all',...pilots.map(p=>p.type)].map(k=>[k,k==='all'?{...defaults}:{}]));
const common=settings.all;
let cells=4,rate=1;
const specs=[
 ['speed','이동 속도',50,180,5],['accel','가속 구간',5,45,1],['brake','감속 구간',5,45,1],
 ['lean','전방 기울기',0,150,5],['jet','부스터 크기',0,200,5]
];
function slider(parent,title,key,min,max,step,value,unit,change){
 const label=document.createElement('label');label.className='slider';
 label.innerHTML='<span class="row">'+title+'<output></output></span><input type="range" aria-label="'+title+'" id="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'">';
 const input=label.querySelector('input'),out=label.querySelector('output');
 const display=()=>out.textContent=input.value+unit;
 input.oninput=()=>{const progress=Math.min(1,time/span());display();change(+input.value);if(!running)time=span()*progress};display();$(parent).append(label);
}
function controls(){
 $('settings').replaceChildren();$('tuning').replaceChildren();
 slider('settings','비교 거리','cells',1,6,1,cells,'칸',v=>cells=v);
 slider('settings','재생 속도','rate',25,150,25,rate*100,'%',v=>rate=v/100);
 const config=settings[$('pilot').value];
 for(const [key,name,min,max,step] of specs)slider('tuning',name,key,min,max,step,config[key]??common[key],'%',v=>config[key]=v);
}
for(const p of pilots){
 $('pilot').add(new Option(p.name,p.type));
 const row=document.createElement('div');
 row.innerHTML='<button aria-pressed="false" title="확대하거나 접기" style="color:'+p.color+'">'+p.name+'</button><canvas></canvas><output></output>';
 const focus=row.querySelector('button');
 focus.onclick=()=>{
  const enlarge=focus.ariaPressed!=='true';
  for(const other of $('lanes').querySelectorAll('button'))other.ariaPressed='false';
  focus.ariaPressed=String(enlarge);
  $('pilot').value=enlarge?p.type:'all';controls();
 };
 $('lanes').append(row);p.canvas=row.querySelector('canvas');p.label=row.querySelector('output');
}
$('pilot').onchange=controls;
$('reset').onclick=()=>{
 const target=$('pilot').value;
 if(target==='all'){
  Object.assign(common,defaults);
  for(const p of pilots)settings[p.type]={};
  cells=4;rate=1;
 }else settings[target]={};
 time=0;controls();
};
controls();
const cache=new Map();
function sprite(p,level,field){
 const key=p.type+':'+level+':'+field;
 if(!cache.has(key)){
  const c=canvas();
  mech.render(c,{type:p.type,aligned:true,paint:1,pitch:field?pitch:.28,yaw:field?-Math.PI/4:-1.2,clip:1,
   t:Math.asin(Math.min(1,level/Math.ceil(p.lean/3)))/Math.PI,flightLean:level*Math.PI/60});
  cache.set(key,c);
 }
 return cache.get(key);
}
function setupMap(width,height){
 const map=studyMap(width,height),mapId='flight'+width;
 MAPS[mapId]=map;
 const proj=boardProjection({mapId},'angled'),mid=height/2;
 const center=proj.ground(width*40,height*40);
 const point=(x,y)=>{const a=proj.ground(x*80+40,y*80+40);return [W/2+(a.x-center.x)*scale,H/2+20+(a.y-center.y)*scale]};
 const grid=map.tiles.flatMap((row,y)=>row.map((kind,x)=>{
  const cell={x,y,kind,h:map.heights[y][x]};
  return {...cell,canvas:pavement(cell,map)};
 }));
 const article=document.createElement('article'),ground=canvas(),actors=canvas();
 article.innerHTML='<b>'+width+' × '+height+'　<small>'+width*height+'칸</small></b>';
 article.append(ground,actors);$('pair').append(article);
 const scene=factoryScene(ground,null,{grid,map,game:true});
 const px=unit*scale;
 scene.resize(W,H);scene(Math.PI/4,pitch,W/(2*px),0,20/px,undefined,H/(2*px));
 actors.width=W;actors.height=H;
 const ctx=actors.getContext('2d');ctx.imageSmoothingEnabled=false;
 const still=canvas();still.width=W;still.height=H;
 const bg=still.getContext('2d');bg.imageSmoothingEnabled=false;
 for(const {x,y,kind} of grid)if(kind==='furnace'){
  const image=new Image(),[a,b]=point(x,y);
  image.onload=()=>{bg.save();bg.transform(.72*scale,.38*scale,-.72*scale,.38*scale,a,b);bg.drawImage(image,-40,-40);bg.restore()};
  image.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80">'+furnace(x,y,map)+'</svg>');
 }
 const [a,b]=point(width-3,mid);bg.fillStyle='#ffcf5c';bg.font='bold 28px sans-serif';bg.fillText('◆',a-13,b+8);
 const enemy=[[11,-1],[14,1],[10,-3],[15,3],[12,3],[width-4,-2],[width-4,2],[width-2,0]];
 enemy.forEach(([x,y],i)=>{
  const c=canvas(),[a,b]=point(x,y+mid);
  mech.render(c,{type:pilots[i%5].type,team:'enemy',yaw:Math.PI*.75,pitch,aligned:true,paint:1});
  bg.strokeStyle='#ff806b';bg.lineWidth=2;bg.beginPath();bg.ellipse(a,b,14,6,0,0,7);bg.stroke();
  bg.drawImage(c,a-28,b-45,56,56);
 });
 return {article,ctx,still,point,mid};
}
const maps=[setupMap(20,16),setupMap(24,18)];
function camera(){
 $('fit').textContent=Math.round(zoom*100)+'%';
 for(const {article} of maps)for(const c of article.querySelectorAll('canvas'))
  c.style.transform='translate('+offset[0]+'%,'+offset[1]+'%) scale('+zoom+')';
}
function unzoom(){zoom=1;offset=[0,0];camera()}
function magnify(delta){zoom=Math.max(1,Math.min(4,zoom+delta));if(zoom===1)unzoom();else camera()}
$('in').onclick=()=>magnify(.25);$('out').onclick=()=>magnify(-.25);$('fit').onclick=unzoom;
$('pair').onwheel=e=>{e.preventDefault();magnify(e.deltaY<0?.25:-.25)};
let drag;
$('pair').onpointerdown=e=>{
 const c=e.target.closest('canvas');if(!c)return;
 drag={x:e.clientX,y:e.clientY,w:c.clientWidth,h:c.clientHeight,offset};
 $('pair').setPointerCapture(e.pointerId);
};
$('pair').onpointermove=e=>{
 if(!drag)return;
 const limit=(zoom-1)*50,clamp=v=>Math.max(-limit,Math.min(limit,v));
 offset=[clamp(drag.offset[0]+100*(e.clientX-drag.x)/drag.w),clamp(drag.offset[1]+100*(e.clientY-drag.y)/drag.h)];camera();
};
$('pair').onlostpointercapture=()=>drag=null;
const buttons=[...$('modes').children];
buttons.forEach((btn,i)=>btn.onclick=()=>{
 buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
 maps.forEach((m,j)=>m.article.hidden=i!==0&&j+1!==i);
 $('pair').classList.toggle('single',i!==0);unzoom();
});
function play(on){running=on;$('play').textContent=on?'일시 정지':'재생'}
play(running);
$('play').onclick=()=>play(!running);
$('restart').onclick=()=>{time=0;play(true)};
$('seek').oninput=()=>{play(false);time=+$('seek').value/1000*span()};
function config(p){
 const value=k=>(settings[p.type][k]??common[k])/100;
 return {ms:duration(p,cells,value('speed')),a:value('accel'),b:value('brake'),lean:p.lean*value('lean'),jet:value('jet')};
}
const span=()=>Math.max(...pilots.map(p=>config(p).ms));
function drawUnit(ctx,p,x,y,size,field){
 ctx.save();ctx.translate(x,y);ctx.scale(size/104,size/104);
 ctx.beginPath();ctx.ellipse(0,0,25,6,0,0,7);ctx.fillStyle='#030a10ae';ctx.fill();
 if(field){ctx.strokeStyle='#65d1ff';ctx.lineWidth=3;ctx.stroke()}
 ctx.translate(0,-33-p.power*4-Math.sin(time*.005+p.lane)*1.5);
 const flame=p.jet*(.93+.07*Math.sin(time*.09));
 if(flame>0){
  ctx.save();ctx.rotate(field?.48:0);ctx.translate(-11,p.type==='cannon'?8:p.type==='line'?-6:0);
  ctx.scale(flame,Math.sqrt(flame));
  const glow=ctx.createRadialGradient(-19,0,2,-19,0,28);
  glow.addColorStop(0,p.color+'ba');glow.addColorStop(1,p.color+'00');
  ctx.fillStyle=glow;ctx.fillRect(-47,-28,56,56);
  for(const dir of [-1,1]){
   ctx.save();ctx.translate(0,dir*(p.type==='tempest'?12:5));ctx.scale(dir===1?.76:1,1);
   ctx.fillStyle=p.color;ctx.fillRect(-24,-4,24,8);ctx.fillRect(-39,-2,20,4);ctx.fillRect(-55,-1,18,2);
   ctx.fillStyle='#f3ffff';ctx.fillRect(-29,-1,25,2);ctx.fillRect(-18,-2,14,4);
   ctx.restore();
  }
  ctx.restore();
 }
 ctx.drawImage(sprite(p,p.level,field),-52,-52);ctx.restore();
}
function frame(now){
 const max=span();
 if(running&&last)time+=Math.min(65,now-last)*rate;
 last=now;
 if(time>max+530)time=running?0:max;
 $('clock').value=(Math.min(time,max)/1000).toFixed(2)+' s';$('range').textContent=' · '+cells+'칸';
 $('seek').value=1000*time/max;
 for(const p of pilots){
  const {ms,a,b,lean,jet}=config(p),pose=flightPose(time/ms,a,b);
  p.distance=pose.distance*cells;p.power=pose.power;p.jet=jet*p.power;
  p.level=Math.round(lean*p.power/3);
  const c=p.canvas,w=c.clientWidth,h=c.clientHeight;
  if(c.width!==w||c.height!==h){c.width=w;c.height=h}
  const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,w,h);
  const big=h>=110;
  const start=Math.min(w*.28,big?165:98),step=(w-start-(big?Math.min(w*.23,86):42))/6;
  ctx.fillStyle='#394e5d';ctx.fillRect(0,h-10,w,1);
  for(let i=0;i<=6;i++){ctx.fillStyle=i===cells?p.color:'#516673';ctx.fillRect(start+i*step,h-15,2,10)}
  drawUnit(ctx,p,start+p.distance*step,h-10,Math.min((h-9)*1.36,w*.47),false);
  p.label.value=(ms/1000).toFixed(2)+'초';
 }
 for(const {article,ctx,still,point,mid} of maps){
  if(article.hidden)continue;
  ctx.clearRect(0,0,W,H);ctx.drawImage(still,0,0);
  for(const p of pilots){
   const [x,y]=point(2+p.distance,mid+p.lane);
   drawUnit(ctx,p,x,y,56,true);
  }
 }
 previewFrame(frame);
}
previewFrame(frame);
