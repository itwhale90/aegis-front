import {previewFrame,cancelPreviewFrame} from '../../../web/src/preview-frames.mjs';
import {WebGLRenderer} from '../../../assets/three/three.module.min.js';
import {loadStudio} from '../design.mjs';
import {createRoad} from './run-map.mjs';
import {createRunner,placement} from './run-model.mjs';
import {drawWake,drawSlipstream,drawTracks} from './run-fx.mjs';
import {clamp,travel} from './run-motion.mjs';

const $=id=>document.getElementById(id);
const lanes=[...document.querySelectorAll('article')].map((node,i)=>({
 ctx:node.querySelector('canvas').getContext('2d'),roller:!!i,
 state:node.querySelector('.timing span'),time:node.querySelector('output'),rail:node.querySelector('i')
}));
let running=!matchMedia('(prefers-reduced-motion: reduce)').matches;
let mode='track',clock=0,stamp=0,raf,studio,renderer,view,road;
let speed=1.25,amount=1,previousSpeed=125,previousFx=100;
const leadIn=320,settle=850;
const cells=()=>+$('length').value;
const duration=()=>Math.max(...lanes.map(l=>travel(cells(),speed,0,l.roller).duration));
const span=()=>leadIn+duration()+settle;
const seconds=ms=>(ms/1000).toFixed(2)+' s';

// Keep one zoom level through the pass, including the widest separation
// between the two units. A lens that pumps on braking masks their progress.
let lensKey='',separation=0;
function travelBound(n){
 const key=n+'/'+speed;
 if(key!==lensKey){
  separation=.8;
  for(let i=0;i<=100;i++){
   const ms=duration()*i/100;
   const a=travel(n,speed,ms,false).distance,b=travel(n,speed,ms,true).distance;
   separation=Math.max(separation,Math.abs(a-b)*n/2+Math.abs((a+b)/2-.5)*1.6);
  }
  lensKey=key;
 }
 return separation;
}
function render(){
 if(!view||$('lab').disabled)return;
 const ms=clock-leadIn,n=cells(),overview=mode==='field';
 const states=lanes.map(l=>travel(n,speed,ms,l.roller));
 const center=overview?.5:(states[0].distance+states[1].distance)/2;
 for(const [i,{ctx,roller,state,time,rail,model}] of lanes.entries()){
  const {width:w,height:h}=ctx.canvas;
  const motion=states[i],{distance,power,launch,brake}=motion;
  const limit=travelBound(n);
  const unit=overview?Math.min(w/(view.dx*n+2.7),h/(view.dy*n+2.35)):
   Math.min(h*.54,h/(1.54+2*limit*view.dy),w/(2*limit+3.1));
  const track=overview?0:Math.min(1.6,w/unit*.16);
  const displacement=(distance-center)*n+(center-.5)*track;
  const x=w*.5+unit*view.dx*displacement;
  const y=h*.5+unit*(.48+view.dy*displacement);
  ctx.imageSmoothingEnabled=false;
  view.draw(ctx,unit,x,y,distance,n);
  const data=model.draw(view,ms,n,speed,amount>0);
  const mech=placement(data,view,x,y,unit,roller);
  const wake={roller,ms,power,launch,brake,unit,dir:view.dir,anchors:mech.anchors,amount};
  if(!overview)drawSlipstream(ctx,wake);
  if(roller)drawTracks(ctx,wake,motion);
  mech.under(ctx);
  drawWake(ctx,wake);
  mech.paint(ctx);
  drawWake(ctx,{...wake,front:true});
  const cut=Math.min(clock,span()-clock);
  if(running&&cut<135){
   ctx.fillStyle='rgba(5,14,25,'+(1-clamp(cut/135))+')';
   ctx.fillRect(0,0,w,h);
  }
  state.textContent=motion.state;
  time.textContent=seconds(clamp(motion.t)*motion.duration);
  rail.style.transform='scaleX('+distance+')';
 }
 $('seek').value=Math.round(clamp(ms/duration())*1000);
 $('clock').value=seconds(Math.max(0,Math.min(duration(),ms)));
}
function resize(){
 for(const {ctx} of lanes){
  const c=ctx.canvas,dpr=Math.min(devicePixelRatio,1.5);
  c.width=Math.round(c.clientWidth*dpr);c.height=Math.round(c.clientHeight*dpr);
 }
 render();
}
function tick(now){
 if(stamp)clock=(clock+(now-stamp)*+$('rate').value)%span();
 stamp=now;render();
 raf=previewFrame(tick);
}
function play(on){
 cancelPreviewFrame(raf);stamp=0;running=on;
 $('play').textContent=on?'일시 정지':'재생';
 if(on)raf=previewFrame(tick);
}
function restart(){clock=0;play(true);render()}
function syncLinks(){
 const query=new URLSearchParams({kit:'heron-d',legs:'roller2',frame:$('frame').value,weapon:$('weapon').value});
 $('parts').href='index.html?'+query+'&pose=dash&yaw=90';
 $('studio').href='../index.html?'+query;
}
function failed(error){
 play(false);$('lab').disabled=true;$('status').hidden=false;
 $('status').textContent='전장 시안을 열 수 없습니다. '+error.message;
 console.error(error);
}
async function build(){
 const resume=running;
 play(false);$('lab').disabled=true;$('status').hidden=false;
 try{
  const models=await Promise.all(lanes.map(l=>createRunner(studio,renderer,$('frame').value,$('weapon').value,l.roller)));
  lanes.forEach((l,i)=>{l.model?.dispose();l.model=models[i]});
  syncLinks();$('status').hidden=true;$('lab').disabled=false;
  resize();play(resume);
 }catch(e){failed(e)}
}
$('play').onclick=()=>{play(!running);render()};
$('restart').onclick=restart;
$('seek').oninput=()=>{play(false);clock=leadIn+duration()*+$('seek').value/1000;render()};
$('frame').onchange=$('weapon').onchange=build;
$('length').onchange=()=>{clock=running?0:leadIn+duration()*+$('seek').value/1000;render()};
$('speed').oninput=()=>{
 const progress=(clock-leadIn)/duration();
 speed=+$('speed').value/100;
 if(speed!==1)previousSpeed=+$('speed').value;
 $('mult').value=$('speed').value+'%';
 $('sync').setAttribute('aria-pressed',speed===1);
 clock=Math.max(0,leadIn+duration()*progress);render();
};
$('sync').onclick=()=>{$('speed').value=speed===1?previousSpeed:100;$('speed').oninput()};
$('fx').oninput=()=>{
 amount=+$('fx').value/100;
 if(amount)previousFx=+$('fx').value;
 $('intensity').value=$('fx').value+'%';
 $('clear').setAttribute('aria-pressed',!amount);
 $('clear').textContent=amount?'효과 끄기':'효과 켜기';render();
};
$('clear').onclick=()=>{$('fx').value=amount?0:previousFx;$('fx').oninput()};
const buttons=document.querySelectorAll('[data-camera]');
for(const button of buttons)button.onclick=()=>{
 for(const b of buttons)b.setAttribute('aria-pressed',b===button);
 mode=button.dataset.camera;view=road(mode);stamp=0;render();
};
document.addEventListener('visibilitychange',()=>{stamp=0});
new ResizeObserver(resize).observe(lanes[0].ctx.canvas);
try{
 const query=new URLSearchParams(location.search);
 for(const key of ['weapon','frame']){
  if([...$(key).options].some(o=>o.value===query.get(key)))$(key).value=query.get(key);
 }
 [studio,road]=await Promise.all([loadStudio(),createRoad()]);
 renderer=new WebGLRenderer({alpha:true,antialias:false});
 view=road(mode);
 if(!running)clock=leadIn+.4*duration();
 await build();
}catch(e){failed(e)}
