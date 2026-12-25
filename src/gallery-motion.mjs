import {pixelEffect} from './pixel-fx.mjs';

const NS='http://www.w3.org/2000/svg';
const svgNode=(tag,attrs={})=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
export function attackKind(role){
 if(/방패/.test(role)&&!/검|창/.test(role))return 'bash';
 if(/빔|중포|레일건/.test(role))return 'beam';
 if(/검|창술|클로|도끼|단검|격투|돌파|곡도|낫|돌격창|드릴|해머|창 돌격/.test(role))return 'melee';
 return 'shot';
}
const names={shot:'5연사',beam:'충전 빔',melee:'근접 타격',bash:'방패 밀치기'};

export class GalleryMotion{
 constructor(host){
  this.host=host;this.version=0;this.raf=0;this.reduced=matchMedia('(prefers-reduced-motion: reduce)');this.adjustments=new Map();
  host.innerHTML=`<h3>부스터 이동 · 공격 시연</h3><div class="motion-stage"><svg viewBox="0 0 800 330" role="img" aria-label="기체 이동과 공격 시연"><path d="M0 265H800M0 295H800M100 265L50 330M250 265L230 330M400 265V330M550 265L570 330M700 265L750 330" stroke="#294452" fill="none"/><ellipse class="motion-shadow" cx="210" cy="278" rx="60" ry="9" fill="#040c14" opacity=".7"/><g class="motion-target" transform="translate(650 180)"><path d="M-25-45H25L32 30 20 55H-20L-32 30Z" fill="#4d4147" stroke="#c88b81" stroke-width="3"/><path d="M-12-18H12V18H-12Z" fill="#f6b995"/><text y="88" fill="#a7bac2" font-size="13" text-anchor="middle">훈련 표적</text></g><g class="motion-trails"/><g class="motion-actor"><g class="motion-plume"/><image class="motion-image"/></g><g class="motion-fx"/></svg></div><div class="motion-actions"><button type="button" data-motion="move" disabled>부스터 이동 재생</button><button type="button" data-motion="attack" disabled>공격 재생</button><button type="button" data-motion="stop">정지</button><label><input type="checkbox" class="motion-reduced"> 모션 줄이기</label></div><p class="motion-status" role="status">기체를 선택해 주세요.</p><p class="motion-note"></p><details class="motion-calibration"><summary>무기 발사점 조정</summary><p>아래 버튼을 누른 뒤 시연 화면의 총구·칼끝·방패 앞면을 클릭하세요. 현재 페이지에서만 유지됩니다.</p><button type="button" class="motion-origin">화면에서 발사점 지정</button><button type="button" class="motion-reset">기본 발사점 복원</button></details>`;
  this.svg=host.querySelector('svg');
  this.canvas=document.createElement('canvas');
  this.canvas.width=336;this.canvas.height=180;
  this.canvas.setAttribute('aria-label','레귤루스 R15 비행과 돌진 공격');
  this.canvas.hidden=true;
  this.svg.after(this.canvas);
  for(const key of ['actor','image','plume','trails','fx','shadow','target','status','note'])this[key]=host.querySelector('.motion-'+key);
  this.buttons=[...host.querySelectorAll('[data-motion]')];this.gentle=host.querySelector('.motion-reduced');this.gentle.checked=this.reduced.matches;
  for(const b of this.buttons)b.addEventListener('click',()=>b.dataset.motion==='stop'?this.stop():this.play(b.dataset.motion));
  this.gentle.addEventListener('change',()=>{this.stop();if(this.ready)this.loop();});
  host.querySelector('.motion-origin').addEventListener('click',()=>{if(!this.ready)return;this.stop();this.picking=true;this.status.textContent='화면의 무기 끝을 클릭하세요.';this.svg.classList.add('picking');});
  host.querySelector('.motion-reset').addEventListener('click',()=>{if(!this.ready)return;this.origin=[...this.defaultOrigin];this.adjustments.delete(this.entry.id);this.picking=false;this.svg.classList.remove('picking');this.stop();this.loop();});
  this.svg.addEventListener('click',e=>{
   if(!this.picking||!this.ready)return;
   const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(this.svg.getScreenCTM().inverse());
   this.origin=[this.anchor[0]+(point.x-this.x)/this.scale,this.anchor[1]+(point.y-this.y)/this.scale];
   this.adjustments.set(this.entry.id,[...this.origin]);this.picking=false;this.svg.classList.remove('picking');this.status.textContent='발사점을 변경했습니다.';this.loop();
  });
  this.visibility=()=>{if(document.hidden)this.stop();else if(this.ready&&!host.hidden)this.loop();};
  document.addEventListener('visibilitychange',this.visibility);
 }
 async load(entry){
  this.stop();const token=++this.version;this.ready=false;this.entry=entry;this.host.hidden=false;
  this.model=null;
  const isRegulus=entry.id==='05-regulus';
  this.svg.style.display=isRegulus?'none':'';
  this.canvas.hidden=!isRegulus;
  this.host.querySelector('h3').textContent=isRegulus?'R15 · 3D 이동과 공격':'부스터 이동 · 공격 시연';
  for(const b of this.buttons)b.disabled=true;
  this.host.querySelector('.motion-calibration').hidden=isRegulus||entry.category==='lineup';
  this.note.textContent='';this.note.hidden=isRegulus;
  if(isRegulus){
   this.image.removeAttribute('href');delete this.host.dataset.source;
   this.host.querySelector('[data-motion="attack"]').textContent='돌진 공격 재생';
   this.status.textContent='R15 불러오는 중…';
   try{
    const {createRegulusDemo,regulusFile}=await import('./regulus-demo.mjs');
    if(token!==this.version)return;
    this.modelPromise??=createRegulusDemo(this.canvas);
    const model=await this.modelPromise;
    if(token!==this.version)return;
    this.model=model;this.host.dataset.source=regulusFile;
    this.ready=true;
    for(const b of this.buttons)b.disabled=false;
    this.loop();
   }catch(error){
    this.modelPromise=null;
    if(token!==this.version)return;
    this.status.textContent='R15를 불러오지 못했습니다. WebGL을 확인해 주세요.';
    console.error(error);
   }
   return;
  }
  const variant=entry.variants.find(v=>v.kind==='base')||entry.variants.find(v=>v.kind==='legacy'&&!/공격/.test(v.label))||entry.variants[0];
  this.source=variant.file;this.image.setAttribute('href',this.source);this.host.dataset.source=this.source;
  this.status.textContent='기본 이미지 준비 중';
  if(entry.category==='lineup'){this.status.textContent='부대 모음은 개별 기체 이미지가 아니므로 동작을 재생하지 않습니다.';this.image.removeAttribute('href');return;}
  try{
   const img=new Image();img.src=this.source;
   const metaPromise=variant.metadata?fetch(variant.metadata).then(r=>{if(!r.ok)throw Error('metadata');return r.json();}).catch(()=>null):Promise.resolve(null);
   const [metadata]=await Promise.all([metaPromise,img.decode()]);if(token!==this.version)return;
   const w=img.naturalWidth,h=img.naturalHeight;this.anchor=metadata?.anchor||[w*.5,h*.56];
   this.scale=190/(metadata?.bodyHeight||h*.74);this.kind=metadata?.attackKind||attackKind(entry.role);
   this.defaultOrigin=metadata?.effectOrigin||[w*.87,h*.52];this.origin=this.adjustments.get(entry.id)||[...this.defaultOrigin];this.nozzles=metadata?.nozzles?.length?metadata.nozzles:[[w*.3,h*.64]];
   this.image.setAttribute('x',-this.anchor[0]*this.scale);this.image.setAttribute('y',-this.anchor[1]*this.scale);this.image.setAttribute('width',w*this.scale);this.image.setAttribute('height',h*this.scale);
   this.host.querySelector('[data-motion="attack"]').textContent=names[this.kind]+' 재생';
   this.note.textContent=`기본 PNG 1장 고정 · ${names[this.kind]} · ${metadata?'등록된 무기·추진 위치 사용':'무기·추진 위치는 추정값입니다. 발사점을 조정할 수 있습니다.'}${variant.kind==='concept'?' · 디자인 시안의 배경·문구도 원본 그대로 표시됩니다.':''} 전투 판정에 영향을 주지 않는 도감용 연출입니다.`;
   this.ready=true;for(const b of this.buttons)b.disabled=false;this.loop();
  }catch{if(token!==this.version)return;this.status.textContent='이미지를 불러오지 못했습니다. 다른 기체를 선택하거나 다시 열어 주세요.';}
 }
 stop(){
  cancelAnimationFrame(this.raf);this.raf=0;this.start=null;this.mode=null;this.events=new Set();this.hitAt=-Infinity;
  for(const animation of this.fx.getAnimations({subtree:true}))animation.cancel();
  this.fx.replaceChildren();this.trails.replaceChildren();this.plume.replaceChildren();this.x=210;this.y=170;
  this.actor.setAttribute('transform','translate(210 170)');this.target.setAttribute('transform','translate(650 180)');this.target.style.opacity='1';this.shadow.setAttribute('cx',210);
  this.status.textContent=this.model?'정지':this.ready?'정지 · 기본 이미지 유지':'기본 이미지 준비 중';
 }
 close(){this.version++;this.ready=false;this.picking=false;this.svg.classList.remove('picking');this.stop();}
 play(mode){if(!this.ready||document.hidden)return;this.stop();this.picking=false;this.svg.classList.remove('picking');this.mode=mode;this.start=performance.now();this.loop();}
 point(p,x=this.x,y=this.y){return {x:x+(p[0]-this.anchor[0])*this.scale,y:y+(p[1]-this.anchor[1])*this.scale};}
 effect(name,p,options={}){void pixelEffect(this.fx,name,p,{duration:this.gentle.checked?140:260,scale:.72,...options});}
 once(key,fn){if(this.events.has(key))return;this.events.add(key);fn();}
 impact(now,p,type='bullet-impact'){this.hitAt=now;this.effect(type,p);}
 loop(){
  if(this.raf||!this.ready||document.hidden)return;
  const tick=now=>{
   this.raf=0;
   if(!this.ready||document.hidden)return;
   if(this.model){
    const state=this.model(this.mode,this.start===null?now:now-this.start,this.gentle.checked);
    if(this.status.textContent!==state.label)this.status.textContent=state.label;
    if(state.done){this.mode=null;this.start=now;}
    if(this.gentle.checked&&!this.mode)return;
   }else this.frame(now);
   this.raf=requestAnimationFrame(tick);
  };
  this.raf=requestAnimationFrame(tick);
 }
 frame(now){
  const gentle=this.gentle.checked,t=this.start===null?0:now-this.start,active=this.mode;
  let x=210,y=170+(gentle?0:Math.sin(now/380)*2),power=.16,push=0,status='부유 대기';
  this.trails.replaceChildren();this.plume.replaceChildren();
  for(const n of this.fx.querySelectorAll('[data-temporary]'))n.remove();
  const muzzleOffset=(this.origin[0]-this.anchor[0])*this.scale,target={x:623,y:this.point(this.origin,210,170).y};
  if(active==='move'){
   status=t<200?'추진 충전':t<650?'부스터 가속':t<950?'감속 · 부유':t<1400?'복귀 비행':'부유 대기';
   let travel=t<200?0:t<650?330*((t-200)/450)**2:t<950?330:t<1400?330*(1-ease((t-950)/450)):0;
   x+=gentle?travel*.12:travel;power=t>=200&&t<1400?1.6:.2;
   if(t>=1500)this.mode=null;
  }else if(active==='attack'){
   if(this.kind==='shot'){
    status=t<130?'조준':t<650?'5연사 · 반동':'자세 회복';
    for(let i=0;i<5;i++){
     const dt=t-(130+i*100);if(dt>=0&&dt<100)x-=(gentle?.5:5)*Math.sin(Math.PI*dt/100);
     if(dt>=0)this.once('shot'+i,()=>{const p=this.point(this.origin,x,y);this.effect('muzzle-pistol',p,{duration:100,end:9,scale:.5});});
     if(dt>=0&&dt<100){const p=this.point(this.origin,x,y),f=dt/100;this.fx.append(this.temporary('path',{d:`M${p.x+(target.x-p.x)*f-18} ${p.y+(target.y-p.y)*f}h20`,stroke:'#ffe7a0','stroke-width':3}));}
     if(dt>=100)this.once('hit'+i,()=>this.impact(now,target));
    }
   }else if(this.kind==='beam'){
    status=t<420?'에너지 충전':t<850?'빔 방출 · 반동':'열 방출';
    if(t<420){const p=this.point(this.origin);this.once('charge',()=>this.effect('spell-charge',p,{duration:410}));}
    if(t>=420&&t<850){x-=gentle?1:7*Math.sin((t-420)/430*Math.PI);const p=this.point(this.origin,x,y);this.fx.append(this.temporary('path',{d:`M${p.x} ${p.y}L${target.x} ${p.y}`,stroke:'#b65cff','stroke-width':gentle?7:14,opacity:.8}),this.temporary('path',{d:`M${p.x} ${p.y}L${target.x} ${p.y}`,stroke:'#f5e6ff','stroke-width':5}));this.once('beam',()=>this.impact(now,{x:target.x,y:p.y},'hit-spark'));}
   }else{
    const contact=target.x-muzzleOffset,travel=contact-210;
    status=t<170?'추진 준비':t<390?'근접 돌진':t<490?'명중 · 충돌':'부유 복귀';
    if(t<170)x-=gentle?0:9*ease(t/170);
    else if(t<390)x+=(gentle?.1:1)*travel*((t-170)/220)**2;
    else if(t<490)x=gentle?210:contact;
    else x+=(gentle?.1:1)*travel*(1-ease((t-490)/500));
    power=t>=170&&t<490?1.8:.2;
    if(t>=390){push=this.kind==='bash'?55*ease((t-390)/220):0;this.once('contact',()=>{const p=gentle?this.point(this.origin,x,y):target;this.impact(now,p,this.kind==='bash'?'blunt-hit':'sword-slash');if(this.kind==='bash')this.effect('shield-block',p);});}
   }
   if(t>=1200)this.mode=null;
  }
  this.x=x;this.y=y;
  if(!gentle){
   const dir=active==='move'&&t>950?-1:1;
   for(const nozzle of this.nozzles){const p=this.point(nozzle,0,0),len=(13+42*power)*(1+Math.sin(now*.07)*.15);this.plume.append(svgNode('path',{d:`M${p.x} ${p.y-3}l${-dir*len} 3 ${dir*len} 4Z`,fill:'#4ad9ff',opacity:.8}),svgNode('path',{d:`M${p.x} ${p.y-1}l${-dir*len*.6} 2 ${dir*len*.6} 1Z`,fill:'#efffff'}));}
   if(power>1)for(let k=3;k>0;k--){const ghost=svgNode('g',{transform:`translate(${x-dir*k*17} ${y})`,opacity:.055*(4-k)});ghost.append(this.image.cloneNode());this.trails.append(ghost);}
  }
  this.actor.setAttribute('transform',`translate(${x} ${y})`);this.shadow.setAttribute('cx',x);
  const age=now-this.hitAt,shake=!gentle&&age<100?Math.sin(age*.12)*4:0;
  this.target.setAttribute('transform',`translate(${650+push+shake} ${target.y})`);this.target.style.opacity=age<55?'.6':'1';
  this.status.textContent=status;
 }
 temporary(tag,attrs){const n=svgNode(tag,attrs);n.dataset.temporary='true';return n;}
}
