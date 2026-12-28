import {mountComparison} from './vfx-compare.mjs';
import {loadStudio} from '../tools/foundry/design.mjs';
import {preview} from '../tools/foundry/preview.mjs';
import {Vector3,WebGLRenderer} from '../assets/three/three.module.min.js';
import {mountEteruLab} from './eteru-lab.mjs';
import {mountGodotBeam} from './godot-beam.mjs';

const styles={legacy:'기존',original:'원본',pixel:'픽셀',hybrid:'하이브리드',plus:'픽셀+'};
const modes=Object.keys(styles);
const ranges={size:['크기',10,80,'%'],gain:['광량',20,160,'%'],life:['지속',50,180,'%'],delay:['시차',-100,100,'ms']};
const swatches={base:'무장 기본색',roen:'로엔 · 청록',empire:'발테르 · 진홍',knight:'흑기사단 · 자주'};
const canvas=()=>document.createElement('canvas');
export async function mountVfx(main,{host,notify}){
 let dead=false,view,renderer,raf,revision=0,playing=false,frame=0,last=0,phase=0,solo='',config,id,data,images,sound;
 const stop=()=>{cancelAnimationFrame(raf);last=0;sound?.pause()};
 let studies,beam,comparison;
 host.onLeave=()=>{stop();comparison?.stop();studies?.pause();beam?.pause()};
 host.dispose=()=>{dead=true;stop();comparison?.dispose();studies?.dispose();beam?.dispose();view?.dispose();renderer?.dispose();renderer?.forceContextLoss()};
 const [lib,catalog]=await Promise.all([loadStudio(),fetch('/art/vfx/catalog.json').then(r=>r.json())]);
 if(dead)return;
 const options=o=>Object.entries(o).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('');
 main.innerHTML=`<div class="fxlab">
 <div class="fxbar"><h1>이펙트 연구실</h1><small>HERON D06　/　ROLLER</small><button id="eteru-jump">Eteru 연출 · 사운드 보기 ↓</button><output id="perf"></output></div>
 <section id="atlas-preview"></section><h2>기체 시연</h2><div class="fxbar">${Object.entries(catalog).map(([k,d])=>'<button data-weapon="'+k+'">'+d.label+'</button>').join('')}
 <select id="solo" aria-label="비교 방식"><option value="">전체 비교</option>${options(styles)}</select></div>
 <div id="fx-compare">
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
 <div class="fxbar" id="download"></div></div><details id="capture" hidden><summary>Godot 전장 캡처 보기</summary><div id="godot-beam-preview"></div></details><div id="fx-studies"></div></div>`;
 comparison=mountComparison(main.querySelector("#atlas-preview"),notify);
 studies=mountEteruLab(main.querySelector('#fx-studies'));
 beam=mountGodotBeam(main.querySelector('#godot-beam-preview'));
 main.querySelector('#eteru-jump').onclick=()=>main.querySelector('#fx-studies').scrollIntoView({behavior:'smooth',block:'start'});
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
  const anchor=view.anchor(id==='beam'?'cannon':id);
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
    if(t>=1||elapsed<(id==='beam'?-.4:-.15))continue;
    const d=n*config.size/100,shield=id==='shield',pixel=mode==='pixel'||mode==='plus';
    g.save();g.translate(Math.round(anchor.x*n),Math.round(anchor.y*n));
    g.rotate(Math.atan2(anchor.dy,anchor.dx));
    const hue={base:0,roen:176,empire:350,knight:303}[config.tone];
    if(hue||config.gain!==100)g.filter='brightness('+config.gain+'%)'+(hue?' hue-rotate('+(hue-(shield||id==='beam'?194:id==='blades'?172:29))+'deg)':'');
    const cell=images[mode].width/4;
    g.imageSmoothingEnabled=!pixel;
    if(id==='beam'){
     const charge=Math.min(1,1+elapsed/.4),fade=1-Math.max(0,(t-.52)/.48);
     const len=n*1.45*Math.min(1,Math.max(0,t/.25));
     g.globalCompositeOperation='lighter';
     if(t>=0){
      for(const [width,color] of [[.18,'#074d9655'],[.095,'#138ce8aa'],[.055,'#39eeff'],[.023,'#fff']]){
       const w=Math.max(1,Math.round(d*width*fade));
       g.fillStyle=color;g.globalAlpha=fade;g.fillRect(0,-w/2,len,w);
      }
      for(let j=0;j<9;j++){
       const x=((t*3+j*.618)%1)*len;
       g.fillStyle='#91faff';g.fillRect(x,Math.sin(j*43)*d*.1,Math.min(len-x,d*.18),1);
      }
     }
     const f=t<0?0:Math.floor(t*16),r=d*(t<0?.08+.26*charge:.5);
     g.globalAlpha=t<0?charge:fade;
     g.drawImage(images[mode],f%4*cell,Math.floor(f/4)*cell,cell,cell,-r,-r,2*r,2*r);
     g.restore();continue;
    }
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
 host.onReturn=()=>{play(playing);studies?.resume();beam?.resume()};
 function peak(){
  play(false);
  const offset=id==='beam'?.135:id==='shield' ? .138 : id==='rifle' ? .011 : .035;
  phase=data.hits[0]+(offset*config.life/100+config.delay/1000)/data.duration;draw();
 }
 async function load(k){
  const token=++revision;
  beam.hide();$('capture').open=false;$('capture').hidden=k!=='beam';
  play(false);view?.dispose();view=null;
  id=k;data=catalog[k];config=defaults();
  try{const saved=JSON.parse(localStorage.getItem(key()));if(saved&&Object.hasOwn(swatches,saved.tone))Object.assign(config,saved)}catch{}
  controls();
  main.querySelectorAll('[data-weapon]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.weapon===k));
  sound=new Audio(k==='beam'?'/art/vfx/eteru-audio/sonic_boom_1.ogg':(document.body.classList.contains('hosted')?'/art/vfx/sfx/':'/godot/shared/sfx/')+data.sound+'.wav');sound.volume=.45;
  const next={};
  await Promise.all(modes.slice(1).map(async mode=>{
   const img=next[mode]=new Image();img.src='/art/vfx/'+k+'-'+mode+'.png';await img.decode();
   if(mode==='plus'&&['shield','blades','beam'].includes(k)){
    const sheet=canvas();sheet.width=sheet.height=img.width;
    const ctx=sheet.getContext('2d');ctx.drawImage(img,0,0);
    ctx.globalCompositeOperation='source-atop';ctx.fillStyle=k==='blades'?'#39ffcb99':'#49ddff99';
    ctx.fillRect(0,0,img.width,img.height);next[mode]=sheet;
   }
  }));
  if(dead||token!==revision)return;
  const {bytes,palette,clips}=lib.build(lib.preset(new URLSearchParams('kit=heron-d&legs=roller2&hands=A&weapon='+(k==='beam'?'cannon':k))));
  const model=await preview(renderer,bytes,palette,{clips,resolution:n,lines:{outer:2,inner:1}});
  if(dead||token!==revision){model.dispose();return}
  view=model;images=next;
  $('download').innerHTML=modes.slice(1).map(m=>'<a download href="'+(images[m].src||"/art/vfx/"+id+"-"+m+".png")+'">'+styles[m]+' PNG ↓</a>').join('')+'<a href="/art/vfx/NOTICE" target="_blank">Eteru · Apache 2.0</a>';
  peak();
 }
 main.querySelectorAll('[data-weapon]').forEach(btn=>btn.onclick=()=>load(btn.dataset.weapon).catch(e=>notify(e.message)));
 $('capture').ontoggle=()=>{if($('capture').open){play(false);beam.show()}else beam.hide()};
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
