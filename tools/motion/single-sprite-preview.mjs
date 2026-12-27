import {pixelEffect} from '../../web/src/effects/pixel-fx.mjs';

const NS='http://www.w3.org/2000/svg';
const reduced=document.querySelector('#reduced'),repeat=document.querySelector('#repeat');
const size=document.querySelector('#size'),playAll=document.querySelector('#play-all');
reduced.checked=matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp=t=>Math.max(0,Math.min(1,t));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const specs=[
 {id:'aurora',name:'오로라',role:'사격형',code:'AURORA / BURST RIFLE',kind:'shot',
  steps:'준비 → 5연사와 개별 반동 → 마지막 탄 명중 → 회복',button:'5연사 재생',duration:1040},
 {id:'bastion',name:'바스티온',role:'방패형',code:'BASTION / SHIELD BASH',kind:'bash',
  steps:'뒤로 당김 → 부스터 돌진 → 방패 충돌 → 한 칸 밀침 → 복귀',button:'방패 밀치기 재생',duration:1260}
];
const stages=[];
function el(name,attrs={}){const n=document.createElementNS(NS,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;}
function target(){return `<g class="target"><ellipse cy="79" rx="33" ry="7" fill="#030d16" opacity=".5"/><path class="target-body" d="M-27,-42L0,-56 27,-42 30,34 17,51H-17L-30,34Z"/><path class="target-core" d="M-18,-20L0,-31 18,-20V15L0,27 -18,15Z"/><rect class="target-mark" x="-7" y="-11" width="14" height="24" rx="2"/><path d="M-21,51L-27,75M21,51L27,75" stroke="#74858c" stroke-width="7"/><text class="target-label" y="110" text-anchor="middle">훈련 표적</text></g>`;}

class Study{
 constructor(spec){
  this.spec=spec;this.loaded=false;this.start=null;this.fired=new Set();this.hitAt=-Infinity;this.hits=0;this.generation=0;
  const card=document.createElement('article');card.className='study';
  card.innerHTML=`<div class="card-top"><div><div class="code">${spec.code}</div><h2>${spec.name}</h2></div><span class="role">${spec.role}</span></div>
   <div class="stage"><svg viewBox="0 0 800 340" role="img" aria-label="${spec.name} 단일 이미지 공격 연출"><defs><pattern id="grid-${spec.id}" width="50" height="24" patternUnits="userSpaceOnUse"><path d="M50 0H0V24" fill="none" stroke="#526778" stroke-width="1"/></pattern></defs><path d="M0 243H800V340H0Z" fill="url(#grid-${spec.id})" class="floor"/><path d="M0 243H800" stroke="#2d4857"/><ellipse class="shadow" cy="273" rx="57" ry="9" fill="#050e16" opacity=".6"/><g class="target-wrap">${target()}</g><g class="trails"></g><g class="actor"><g class="plume"></g></g><g class="fx"></g><text class="damage" text-anchor="middle" fill="#ffe3a3" font-size="24" font-weight="700"></text></svg></div>
   <div class="progress" aria-hidden="true"><span></span></div><div class="card-bottom"><div class="status-row"><span class="phase" role="status">이미지 준비 중</span><span class="image-count">1 PNG · SAME SILHOUETTE</span></div><p class="steps">${spec.steps}</p><button class="play" disabled>${spec.button}</button><div class="error" role="alert" hidden></div></div>`;
  document.querySelector('#studies').append(card);this.card=card;
  for(const cls of ['actor','plume','fx','trails','shadow','target-wrap','damage','phase','progress span','play','error'])this[cls.replace(/[ -]/g,'_')]=card.querySelector(cls==='progress span'?'.progress span':'.'+cls);
  this.svg=card.querySelector('svg');this.image=el('image',{class:'mech-art',href:`assets/special-mechs/game-ready/${spec.id}/v002/base.png`});this.actor.append(this.image);
  this.play.addEventListener('click',()=>this.run());
 }
 async load(){
  const img=new Image();img.src=this.image.getAttribute('href');
  try{
   const response=await fetch(`assets/special-mechs/game-ready/${this.spec.id}/v002/sprite.json`);
   if(!response.ok)throw Error('Missing sprite metadata');
   const metadata=await response.json();
   await img.decode();
   if(img.naturalWidth!==metadata.canvas[0]||img.naturalHeight!==metadata.canvas[1])throw Error('Sprite dimensions mismatch');
   Object.assign(this.spec,{anchor:metadata.anchor,origin:metadata.effectOrigin,nozzle:metadata.nozzles[0],bodyHeight:metadata.bodyHeight});
   this.loaded=true;this.play.disabled=false;this.error.hidden=true;this.dimensions=[img.naturalWidth,img.naturalHeight];this.phase.textContent='부유 대기';
  }
  catch{this.phase.textContent='이미지를 불러오지 못했습니다';this.error.textContent='이미지 경로를 확인한 뒤 페이지를 새로고침해 주세요.';this.error.hidden=false;}
  updateAll();
 }
 scale(){return (size.value==='small'?53:188)/this.spec.bodyHeight;}
 layout(){
  this.s=this.scale();this.home=size.value==='small'?285:250;this.y=size.value==='small'?230:174;
  const {anchor:[ax,ay]}=this.spec;
  this.image.setAttribute('x',-ax*this.s);this.image.setAttribute('y',-ay*this.s);
  this.image.setAttribute('width',this.dimensions[0]*this.s);this.image.setAttribute('height',this.dimensions[1]*this.s);
  this.targetX=size.value==='small'?495:627;this.targetY=this.y+(this.spec.origin[1]-ay)*this.s;
  this.shadow.setAttribute('rx',size.value==='small'?20:57);this.shadow.setAttribute('ry',size.value==='small'?4:9);
  this.card.dataset.view=size.value;this.card.dataset.source=this.image.getAttribute('href');
 }
 cancel(){
  this.generation++;this.start=null;this.fired.clear();this.hits=0;this.hitAt=-Infinity;
  for(const a of this.fx.getAnimations({subtree:true}))a.cancel();
  this.fx.replaceChildren();this.trails.replaceChildren();this.plume.replaceChildren();this.damage.textContent='';this.play.disabled=!this.loaded;
  this.progress_span.style.width='0%';this.phase.textContent=this.loaded?'부유 대기':'이미지 준비 중';
  this.card.dataset.playing='false';
 }
 run(now=performance.now()){
  if(!this.loaded||this.start!==null||document.hidden)return;
  this.cancel();this.layout();this.start=now;this.fired.clear();this.play.disabled=true;this.card.dataset.playing='true';updateAll();
 }
 point(pixel,x,y){return {x:x+(pixel[0]-this.spec.anchor[0])*this.s,y:y+(pixel[1]-this.spec.anchor[1])*this.s};}
 impact(now,count=1){this.hitAt=now;this.hits+=count;}
 effect(name,p,options={}){
  pixelEffect(this.fx,name,p,{scale:(size.value==='small'?.32:.88)*(reduced.checked?.6:1),duration:reduced.checked?150:260,...options});
 }
 shot(now,x,y,index){
  const token=this.generation,p=this.point(this.spec.origin,x,y),end={x:this.targetX-24,y:this.targetY};
  if(!reduced.checked)this.effect('muzzle-pistol',p,{end:9,duration:110,scale:size.value==='small'?.24:.6});
  const bullet=el('path',{d:'M-23,-2H0V2H-23Z',fill:'#ffe8a2'});this.fx.append(bullet);
  const duration=reduced.checked?40:90;
  const animation=bullet.animate([{transform:`translate(${p.x}px,${p.y}px)`},{transform:`translate(${end.x}px,${end.y}px)`}],{duration,fill:'forwards',easing:'linear'});
  animation.finished.then(()=>{
   bullet.remove();if(token!==this.generation||document.hidden)return;
   this.impact(performance.now());this.effect('bullet-impact',end,{duration:reduced.checked?130:210,angle:0,scale:size.value==='small'?.32:index===4?.9:.6});
  }).catch(()=>bullet.remove());
 }
 flame(x,y,power){
  this.plume.replaceChildren();if(reduced.checked)return;
  const p=this.point(this.spec.nozzle,0,0),length=(size.value==='small'?15:35)*power;
  this.plume.append(el('path',{d:`M${p.x} ${p.y-3}h-${length*.45}v-3h-${length*.55}v7h${length*.25}v3h${length*.75}Z`,fill:'#59d9ed',opacity:.75}),el('rect',{x:p.x-length*.48,y:p.y-1,width:length*.48,height:3,fill:'#edffff'}));
 }
 frame(now){
  if(!this.loaded)return;
  if(!this.s)this.layout();
  const active=this.start!==null,t=active?now-this.start:0,small=size.value==='small',gentle=reduced.checked;
  let x=this.home,y=this.y+(gentle?0:Math.sin(now/420)*1.8),phase='부유 대기',power=.22,push=0;
  this.trails.replaceChildren();
  if(active&&this.spec.kind==='shot'){
   const strength=small?1.7:4.5;
   phase=t<90?'발사 준비':t<570?'5연사 · 반동':t<720?'마지막 탄 명중':'자세 회복';
   for(let i=0;i<5;i++){
    const dt=t-(90+i*92);
    if(dt>=0&&dt<92)x-=strength*(i===4?1.25:1)*(gentle?.2:1)*Math.sin(Math.PI*clamp(dt/92));
    if(dt>=0&&!this.fired.has(i)){this.fired.add(i);this.shot(now,x,y,i);}
   }
  }else if(active){
   const contact=this.targetX-29-(this.spec.origin[0]-this.spec.anchor[0])*this.s;
   const travel=contact-this.home;
   const windup=small?4:10;
   if(t<140){x-=windup*smooth(t/140)*(gentle?0:1);phase='추진 준비';}
   else if(t<350){const p=clamp((t-140)/210);x=gentle?this.home:this.home-windup+(travel+windup)*p*p;phase='부스터 돌진';power=1.6;}
   else if(t<405){x=gentle?this.home:contact;phase='방패 충돌 · 명중 정지';power=.6;}
   else if(t<600){x=gentle?this.home:contact+7*smooth((t-405)/195);phase='표적 한 칸 밀침';power=.3;}
   else{x=gentle?this.home:contact+7-(travel+7)*smooth((t-600)/420);phase=t<1020?'원위치 복귀':'부유 대기';}
   if(t>=350&&!this.fired.has('bash')){
    this.fired.add('bash');this.impact(now,1);
    const p={x:this.targetX-29,y:this.targetY};this.effect('blunt-hit',p,{duration:gentle?150:310});
    if(!gentle)this.effect('shield-block',p,{duration:210,scale:small?.35:.95});
   }
   if(t>=405)push=(small?50:65)*smooth((t-405)/195)*(gentle?.35:1);
   if(!gentle&&t>=160&&t<350){
    for(let k=3;k>=1;k--){const ghost=this.image.cloneNode();const trail=el('g',{transform:`translate(${x-k*(small?6:17)} ${y})`,opacity:.06*(4-k)});trail.append(ghost);this.trails.append(trail);}
   }
  }
  this.flame(x,y,power);
  this.actor.setAttribute('transform',`translate(${x} ${y})`);
  this.shadow.setAttribute('cx',x);
  const hitAge=now-this.hitAt,shake=!gentle&&hitAge<95?Math.sin(hitAge*.12)*(this.spec.kind==='bash'?4:2):0;
  this.target_wrap.setAttribute('transform',`translate(${this.targetX+push+shake} ${this.targetY}) scale(${small?.5:1})`);
  this.target_wrap.style.opacity=hitAge<55?.68:1;
  if(this.hits&&hitAge<620){
   this.damage.textContent=this.spec.kind==='bash'?'밀침 1칸':`${this.hits} HIT`;
   this.damage.setAttribute('x',this.targetX+push);this.damage.setAttribute('y',this.targetY-(small?45:75)-Math.min(hitAge/20,14));this.damage.setAttribute('opacity',clamp(1-hitAge/620));
  }else this.damage.textContent='';
  this.phase.textContent=phase;this.progress_span.style.width=active?`${Math.min(100,t/this.spec.duration*100)}%`:'0%';
  if(active&&t>=this.spec.duration){
   this.start=null;this.play.disabled=false;this.card.dataset.playing='false';
   this.repeatAt=repeat.checked?now+800:null;updateAll();
  }
  if(this.start===null&&this.repeatAt&&repeat.checked&&now>=this.repeatAt){this.repeatAt=null;this.run(now);}
 }
}
function updateAll(){playAll.disabled=stages.some(s=>!s.loaded||s.start!==null);}
for(const spec of specs)stages.push(new Study(spec));
await Promise.all(stages.map(s=>s.load()));
playAll.addEventListener('click',()=>{const now=performance.now();for(const s of stages)s.run(now);updateAll();});
for(const control of [size,reduced])control.addEventListener('change',()=>{for(const s of stages){s.cancel();s.repeatAt=null;if(s.loaded)s.layout();}updateAll();});
repeat.addEventListener('change',()=>{if(repeat.checked){for(const s of stages)if(s.start===null)s.run();}else for(const s of stages)s.repeatAt=null;updateAll();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){for(const s of stages){s.cancel();s.repeatAt=null;}updateAll();}});
function frame(now){if(!document.hidden)for(const s of stages)s.frame(now);requestAnimationFrame(frame);}
requestAnimationFrame(frame);
