const effects={rifle:'소총',cannon:'중포',beam:'관통 빔',sniper:'저격',missile:'미사일',shield:'방패',blades:'쌍날',impact:'피격',blast:'격파',jet:'부스터',dust:'제동 · 착지',smoke:'연기'};
const tints={beam:'#67deff',shield:'#65dfff',blades:'#47ffe0',jet:'#6befff',dust:'#ddb280',smoke:'#96a3af'};
const compact=['cannon','shield','beam','blades','sniper','missile','blast'];
const original=['rifle','cannon','shield','beam','blades'];
export function mountComparison(el,notify){
 el.innerHTML=`<div class="fxbar">${Object.entries(effects).map(([k,v])=>'<button data-atlas="'+k+'">'+v+'</button>').join('')}</div>
 <div class="plus-grid">${['기존 픽셀','개선 픽셀'].map(label=>'<figure><figcaption>'+label+'</figcaption><canvas width="480" height="270"></canvas></figure>').join('')}</div>
 <div class="fxbar"><button data-ui="play">재생</button><button data-ui="prev" aria-label="이전 프레임">◀</button><input data-ui="time" type="range" min="0" max="35" aria-label="연출 프레임"><button data-ui="next" aria-label="다음 프레임">▶</button><output></output>
 <select aria-label="재생 속도" data-ui="rate"><option value="1">1×</option><option value=".5">0.5×</option><option value=".25">0.25×</option></select>
 <label><input type="checkbox" data-ui="sparks" checked> 파편</label><label><input type="checkbox" data-ui="trail" checked> 잔광·연기</label>
 <label><input type="checkbox" data-ui="eco"> 절전</label><label>발광색 <input type="color" data-ui="color"></label><button data-ui="reset">초기화</button></div>`;
 const ui=Object.fromEntries([...el.querySelectorAll('[data-ui]')].map(e=>[e.dataset.ui,e]));
 const panes=[...el.querySelectorAll('canvas')],bank={},buttons=el.querySelectorAll('[data-atlas]');
 let id='cannon',frame=4,raf=0,last=0,active=true;
 function stop(){cancelAnimationFrame(raf);raf=last=0;ui.play.textContent='재생'}
 function draw(){
  const f=Math.floor(frame),t=f/16;
  const img=bank[ui.eco.checked&&compact.includes(id)?id+'-compact':id];
  if(img)panes[1].previousElementSibling.textContent='픽셀+ · '+img.width/4+'px · '+img.width*img.height/256+' KiB';
  ui.time.value=f;el.querySelector('output').value=f+' F';
  panes.forEach((canvas,plus)=>{
   const g=canvas.getContext('2d'),eco=ui.eco.checked;
   g.clearRect(0,0,480,270);g.imageSmoothingEnabled=false;
   const hue=ui.color.value;
   function sprite(key,age,x,y,d,color,opacity=1){
    const image=eco&&compact.includes(key)?bank[key+'-compact']:bank[key];if(!image||age<0||age>=1)return;
    const a=Math.floor(age*16),s=image.width/4;
    g.save();g.globalAlpha=opacity;
    if(color){
     const ctx=buffer.getContext('2d');ctx.clearRect(0,0,64,64);ctx.imageSmoothingEnabled=false;
     ctx.drawImage(image,a%4*s,Math.floor(a/4)*s,s,s,0,0,64,64);
     ctx.globalCompositeOperation='source-atop';ctx.fillStyle=color;ctx.globalAlpha=.65;ctx.fillRect(0,0,64,64);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
     g.drawImage(buffer,x-d/2,y-d/2,d,d);
    }else g.drawImage(image,a%4*s,Math.floor(a/4)*s,s,s,x-d/2,y-d/2,d,d);
    g.restore();
   }
   const move=id==='jet'||id==='dust',x=move?310-t*74:240;
   const fire=['rifle','sniper','cannon','beam'].includes(id);
   if(fire&&t<.32){g.fillStyle=hue;g.fillRect(x,133,240,4)}
   if(plus&&ui.trail.checked&&t<1){
    g.fillStyle=hue;g.globalAlpha=(1-t)*(eco?.10:.22);
    g.beginPath();g.ellipse(x,198,83,10,0,0,7);g.fill();g.globalAlpha=1;
   }
   if(plus||original.includes(id)){
    sprite(plus?id:id+'-pixel',t,x,135,id==='rifle'?130:240,plus&&tints[id]?hue:null);
   }else if(id==='sniper')sprite('rifle-pixel',t,x,135,130);
   else if(t<.75){
    g.fillStyle=hue;g.globalAlpha=1-t/.75;
    if(move)g.fillRect(x,131,64*(1-t),8);
    else for(let j=0;j<8;j++)g.fillRect(x+Math.cos(j*.785)*t*85,135+Math.sin(j*.785)*t*85,5,5);
    g.globalAlpha=1;
   }
   if(!plus)return;
   if(ui.sparks.checked&&id!=='impact'&&!move&&id!=='smoke')sprite('impact',t-.13,x,135,eco?110:165,hue,.8);
   if(ui.trail.checked&&id!=='smoke'&&id!=='dust'){
    const tail=(t-.32)/(eco?.75:1.45);
    sprite(move?'dust':'smoke',tail,x+(move?55:10)*tail,135+(move?30:-45)*tail,145,null,.48);
   }
  });
 }
 const buffer=document.createElement('canvas');buffer.width=buffer.height=64;
 function pick(k){
  stop();id=k;frame=4;ui.color.value=tints[k]||'#ffac51';
  buttons.forEach(b=>b.setAttribute('aria-pressed',b.dataset.atlas===k));
  panes[0].previousElementSibling.textContent=original.includes(k)?'기존 픽셀':k==='sniper'?'기존 소총':'기본 반응 · 모식도';
  draw();
 }
 for(const b of buttons)b.onclick=()=>pick(b.dataset.atlas);
 function loop(now){
  if(last)frame=(frame+Math.min(now-last,100)*.032*Number(ui.rate.value))%36;
  last=now;draw();raf=requestAnimationFrame(loop);
 }
 ui.play.onclick=()=>{if(raf)return stop();ui.play.textContent='정지';raf=requestAnimationFrame(loop)};
 ui.time.oninput=()=>{stop();frame=Number(ui.time.value);draw()};
 for(const [key,dir] of [['prev',-1],['next',1]])ui[key].onclick=()=>{stop();frame=(Math.floor(frame)+dir+36)%36;draw()};
 for(const key of ['color','eco','trail','sparks'])ui[key].oninput=draw;
 ui.reset.onclick=()=>{ui.trail.checked=ui.sparks.checked=true;ui.eco.checked=false;ui.rate.value=1;pick(id)};
 pick(id);
 Promise.all([...Object.keys(effects),...compact.map(k=>k+'-compact'),...original.map(k=>k+'-pixel')].map(async k=>{
  const img=new Image();img.src='/art/vfx/'+k+(k.includes('-')?'':'-plus')+'.png';await img.decode();bank[k]=img;
 })).then(()=>{if(active)draw()}).catch(()=>notify('이펙트 파일을 불러오지 못했습니다.'));
 return {stop,dispose(){active=false;stop()}};
}
