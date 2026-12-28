import {loadStudio} from '../tools/foundry/design.mjs';
import {preview} from '../tools/foundry/preview.mjs';
import {Vector3,WebGLRenderer} from '../assets/three/three.module.min.js';

const styles={legacy:'기존',original:'원본',pixel:'픽셀 · 기본',hybrid:'하이브리드'};
const modes=Object.keys(styles);
const ranges={size:['크기',10,80,'%'],gain:['광량',20,160,'%'],life:['지속',50,180,'%'],delay:['시차',-100,100,'ms']};
const swatches={base:'무장 기본색',roen:'로엔 · 청록',empire:'발테르 · 진홍',knight:'흑기사단 · 자주'};
const canvas=()=>document.createElement('canvas');
export async function mountVfx(main,{host,notify}){
 let dead=false,view,renderer,raf,revision=0,playing=false,frame=0,last=0,phase=0,solo='',config,id,data,images,sound;
 const stop=()=>{cancelAnimationFrame(raf);last=0;sound?.pause()};
 host.onLeave=stop;
 host.dispose=()=>{dead=true;stop();view?.dispose();renderer?.dispose();renderer?.forceContextLoss()};
 const [lib,catalog]=await Promise.all([loadStudio(),fetch('/art/vfx/catalog.json').then(r=>r.json())]);
 if(dead)return;
 const options=o=>Object.entries(o).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('');
 main.innerHTML=`<div class="fxlab">
 <div class="fxbar"><h1>이펙트 연구실</h1><small>HERON D06　/　ROLLER</small><output id="perf"></output></div>
 <div class="fxbar">${Object.entries(catalog).map(([k,d])=>'<button data-weapon="'+k+'">'+d.label+'</button>').join('')}
 <select id="solo" aria-label="비교 방식"><option value="">4종 비교</option>${options(styles)}</select></div>
 <div class="fxgrid">${modes.map(k=>'<button data-mode="'+k+'"><b>'+styles[k]+'</b><canvas></canvas><span>⤢</span></button>').join('')}</div>
 <div class="fxbar"><button id="play">▶ 재생</button><button id="hit">타격 순간</button>
 <input type="range" id="time" min="0" max="1000" aria-label="동작 시간"><output id="clock"></output>
 <select id="speed" aria-label="속도"><option value="1">1×</option><option value=".5">0.5×</option><option value=".25">0.25×</option></select>
 <label><input type="checkbox" id="audio"> 효과음</label></div>
 <div class="fxbar"><label>회전 <input type="range" id="yaw" min="-180" max="180" value="47"></label>
 <select id="tone" aria-label="발광색">${options(swatches)}</select>
 <button id="save">기기 저장</button><button id="reset">초기화</button><button id="export">JSON ↓</button></div>
 <div class="fxranges">${Object.entries(ranges).map(([k,[label,min,max]])=>'<label>'+label+'<output></output><input type="range" id="'+k+'" min="'+min+'" max="'+max+'"></label>').join('')}</div>
 <p>기존은 제작실 효과입니다. 원본은 Eteru 수식을 이식한 기본판이며 픽셀과 하이브리드는 같은 장면의 표현을 바꿉니다. 화면을 누르면 확대됩니다.</p>
 <div class="fxbar" id="download"></div></div>`;
 const $=s=>main.querySelector('#'+s),cards=[...main.querySelectorAll('[data-mode]')];
 const mobile=matchMedia('(max-width: 850px)').matches,n=mobile?224:320;
 renderer=new WebGLRenderer({alpha:true,antialias:false});
 const raw=canvas(),stock=canvas();
 const key=()=> 'aegis:fx:1:'+id;
 function defaults(){return {size:data.size,gain:100,delay:0,life:100,tone:'base'}}
 function controls(){
  for(const k in ranges){
   $(k).value=config[k];config[k]=+$(k).value;
   $(k).previousElementSibling.value=config[k]+ranges[k][3];
  }
  $('tone').value=config.tone;
 }
 function draw(){
  if(!view||dead)return;
  const yaw=+$('yaw').value*Math.PI/180;
  const render=(c,weaponFx)=>view.draw(c,data.clip,phase,yaw,.1,data.span,{weaponFx},new Vector3(0,0,data.pan));
  if(!solo||solo==='legacy')render(stock,true);
  if(solo!=='legacy')render(raw,false);
  const anchor=view.anchor(id);
  for(const card of cards){
   const mode=card.dataset.mode;
   card.hidden=!!solo&&solo!==mode;
   if(card.hidden)continue;
   const c=card.querySelector('canvas');
   if(c.width!==n)c.width=c.height=n;
   const g=c.getContext('2d');
   g.clearRect(0,0,n,n);
   g.drawImage(mode==='legacy'?stock:raw,0,0,n,n);
   if(mode==='legacy'||!anchor)continue;
   for(const hit of data.hits){
    const elapsed=(phase-hit)*data.duration-config.delay/1000;
    const t=elapsed/(data.life*config.life/100);
    if(t>=1||elapsed<-.15)continue;
    const d=n*config.size/100,shield=id==='shield',pixel=mode==='pixel';
    g.save();g.translate(Math.round(anchor.x*n),Math.round(anchor.y*n));
    g.rotate(Math.atan2(anchor.dy,anchor.dx));
    const hue={base:0,roen:176,empire:350,knight:303}[config.tone];
    if(hue||config.gain!==100)g.filter='brightness('+config.gain+'%)'+(hue?' hue-rotate('+(hue-(shield?194:id==='blades'?172:29))+'deg)':'');
    const cell=images[mode].naturalWidth/4;
    g.imageSmoothingEnabled=!pixel;
    if(elapsed<0){
     if(shield){
      g.fillStyle='#ffbc62';g.fillRect(-elapsed*n*3,-2,n*.18,4);
     }else if(id==='cannon'){
      g.globalAlpha=(1+elapsed/.15)*.9;
      g.drawImage(images[mode],0,0,cell,cell,-d*.14,-d*.14,d*.28,d*.28);
     }
    }else{
     if(shield)g.globalAlpha=.74;
     const f=Math.floor(t*16);
     g.drawImage(images[mode],f%4*cell,Math.floor(f/4)*cell,cell,cell,-d/2,-d/2,d,d);
     if(!shield&&id!=='blades'&&t<.29){
      g.globalAlpha=1-t/.29;g.fillStyle='#ffdc91';g.fillRect(0,-d*.02,n,d*.04);
     }
    }
    g.restore();
   }
  }
  $('time').value=phase*1000;
  $('clock').value=(phase*data.duration).toFixed(2)+' s';
 }
 let stamp=0;
 function loop(now){
  if(dead||host.hidden||!playing)return;
  if(mobile&&now-last<31){raf=requestAnimationFrame(loop);return}
  const dt=last?Math.min(.1,(now-last)/1000):0;last=now;
  const before=phase;
  phase=(phase+dt*+$('speed').value/data.duration)%1;
  if($('audio').checked&&data.hits.some(h=>before<h+config.delay/1000/data.duration&&phase>=h+config.delay/1000/data.duration)){
   sound.currentTime=0;sound.play().catch(()=>{});
  }
  draw();frame++;
  if(now-stamp>1000){$('perf').value=Math.round(frame*1000/(now-stamp))+' FPS · '+n+' px';stamp=now;frame=0}
  raf=requestAnimationFrame(loop);
 }
 function play(on){
  stop();playing=on;$('play').textContent=on?'Ⅱ 일시 정지':'▶ 재생';
  if(on){stamp=performance.now();frame=0;raf=requestAnimationFrame(loop)}
 }
 host.onReturn=()=>play(playing);
 function peak(){
  play(false);
  const offset=id==='shield' ? .138 : id==='rifle' ? .011 : .035;
  phase=data.hits[0]+(offset*config.life/100+config.delay/1000)/data.duration;draw();
 }
 async function load(k){
  const token=++revision;
  play(false);view?.dispose();view=null;
  id=k;data=catalog[k];config=defaults();
  try{const saved=JSON.parse(localStorage.getItem(key()));if(saved&&Object.hasOwn(swatches,saved.tone))Object.assign(config,saved)}catch{}
  controls();
  main.querySelectorAll('[data-weapon]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.weapon===k));
  sound=new Audio((document.body.classList.contains('hosted')?'/art/vfx/sfx/':'/godot/shared/sfx/')+data.sound+'.wav');sound.volume=.45;
  const next={};
  await Promise.all(modes.slice(1).map(async mode=>{
   const img=next[mode]=new Image();img.src='/art/vfx/'+k+'-'+mode+'.png';await img.decode();
  }));
  if(dead||token!==revision)return;
  const {bytes,palette,clips}=lib.build(lib.preset(new URLSearchParams('kit=heron-d&legs=roller2&hands=A&weapon='+k)));
  const model=await preview(renderer,bytes,palette,{clips,resolution:n,lines:{outer:2,inner:1}});
  if(dead||token!==revision){model.dispose();return}
  view=model;images=next;
  $('download').innerHTML=modes.slice(1).map(m=>'<a download href="'+images[m].src+'">'+styles[m]+' PNG ↓</a>').join('')+'<a href="/art/vfx/NOTICE" target="_blank">Eteru · Apache 2.0</a>';
  peak();
 }
 main.querySelectorAll('[data-weapon]').forEach(btn=>btn.onclick=()=>load(btn.dataset.weapon).catch(e=>notify(e.message)));
 $('solo').onchange=()=>{solo=$('solo').value;main.querySelector('.fxgrid').classList.toggle('single',!!solo);draw()};
 for(const card of cards)card.onclick=()=>{$('solo').value=solo?'':card.dataset.mode;$('solo').onchange()};
 $('play').onclick=()=>play(!playing);
 $('hit').onclick=peak;
 $('time').oninput=()=>{play(false);phase=+$('time').value/1000;draw()};
 $('yaw').oninput=draw;
 $('tone').onchange=()=>{config.tone=$('tone').value;draw()};
 for(const k in ranges)$(k).oninput=()=>{config[k]=+$(k).value;controls();draw()};
 $('save').onclick=()=>{localStorage.setItem(key(),JSON.stringify(config));notify('이 기기에 '+data.label+' 설정을 저장했습니다.')};
 $('reset').onclick=()=>{config=defaults();localStorage.removeItem(key());controls();peak()};
 $('export').onclick=()=>{
  const a=document.createElement('a');a.download='heron-'+id+'.json';
  a.href='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify({weapon:id,...data,settings:config,style:solo||'pixel'},null,2));a.click();
 };
 await load('cannon');
}
