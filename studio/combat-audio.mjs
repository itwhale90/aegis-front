const base='/art/audio/combat/';
const banks={original:'기존',A:'A · 합성',B:'B · Eteru',C:'C · 혼합'};
const layers={attack:'발사',hit:'피격',tail:'잔향'};
const life={cannon:.33,shield:.43,rifle:.105,blades:.21,beam:.28,sniper:.19,missile:.28,impact:.19,smoke:.42,blast:.58,dust:.26,jet:.22};
const armor={shield:'shield',bash:'shield',blades:'scout',beam:'cannon',charged:'cannon',cannon:'cannon',missile:'tempest',sniper:'sniper',block:'shield'};
const gain=db=>10**(db/20);
const pref='aegis:combat-mix:1';
export function mountCombatAudio(panel,{hosted,notify,stop,context,sample,music}){
 panel.innerHTML=`<div class="wb-line"><strong>전투 · 픽셀+</strong><select aria-label="전투 장면" disabled></select></div>
 <div class="combat-grid"><canvas width="480" height="210" aria-label="전투 이펙트"></canvas><div>
 <div class="combat-banks">${Object.entries(banks).map(([k,label])=>'<button data-bank="'+k+'" disabled>'+label+'</button>').join('')}</div>
 <div class="wb-line"><button class="combat-play primary" disabled>재생</button>
 <select aria-label="전투 배속"><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="1.5">1.5×</option><option value="2">2×</option></select>
 <label><input type="checkbox" name="repeat">반복</label>
 <label><input type="checkbox" name="music">BGM</label><label><input type="checkbox" name="duck" checked disabled>자동 감쇠</label>
 <label><input type="checkbox" name="phone">모바일 EQ</label></div>
 <details><summary>믹서 · 이 기기</summary>${Object.entries(layers).map(([role,name])=>'<label class="combat-layer">'+name+'<input type="range" min="-30" max="6" step="1" value="0" name="'+role+'"><output></output></label>').join('')}<button class="combat-reset">초기화</button></details>
 </div></div>`;
 const $=q=>panel.querySelector(q),canvas=$('canvas'),g=canvas.getContext('2d'),images=new Map();
 const [pick,speed]=panel.querySelectorAll('select'),buttons=panel.querySelectorAll('[data-bank]'),play=$('.combat-play');
 const [repeat,bed,duck,phone]=panel.querySelectorAll('[type=checkbox]');
 let generation=0,session,raf,disposed=false,scenes=[],index=0,bank='C',levels={};
 try{levels=JSON.parse(localStorage.getItem(pref))||{}}catch{}
 const cardBase=hosted?'/art/service/':'/godot/alpha2/cards/';
 function image(path){
  if(!images.has(path)){
   const img=new Image();
   img.onload=()=>{if(!disposed&&!session)draw(-1)};
   img.src=path;images.set(path,img);
  }
  const img=images.get(path);
  return img.naturalWidth?img:null;
 }
 function draw(time){
  const scene=scenes[index];if(!scene)return;
  const primary=scene.events.find(e=>armor[e.key])?.key;
  const unit=armor[primary]||'line';
  g.imageSmoothingEnabled=false;
  g.fillStyle='#111821';g.fillRect(0,0,480,210);
  g.strokeStyle='#233446';g.lineWidth=1;g.beginPath();
  for(let i=-8;i<10;i++){
   g.moveTo(240+i*33,98);g.lineTo(240+i*60,210);
   if(i>0){g.moveTo(0,98+i*i*2);g.lineTo(480,98+i*i*2)}
  }
  g.stroke();
  for(const [side,x,type] of [['RN',87,unit],['VT',392,primary==='block'?'shield':'line']]){
   const img=image(cardBase+side+'-'+type+'.png');if(!img)continue;
   g.save();g.translate(x,108);if(side==='VT')g.scale(-1,1);
   g.drawImage(img,-115,-115,230,230);g.restore();
  }
  for(const e of scene.events){
   if(e.originalOnly||!life[e.fx])continue;
   const fx=e.fx,img=image('/art/vfx/'+fx+'-plus.png');
   const t=(time-e.at)/life[fx];
   if(!img||t<0||t>=1)continue;
   const cell=img.width/4,f=Math.floor(16*t);
   const attack=e.role==='attack',x=fx==='jet'?57:fx==='dust'?90:fx==='missile'||fx==='blades'||!attack?380:137;
   const y=fx==='dust'?164:fx==='smoke'?101-42*t:110;
   if(['rifle','beam','sniper','cannon'].includes(fx)&&!['charged','boost'].includes(e.key)&&t<.55){
    g.fillStyle=fx==='beam'?'#4bc8ff':'#ffb446';g.fillRect(x,y-2,245,fx==='beam'?7:3);
    g.fillStyle='white';g.fillRect(x,y,245,2);
   }
   const d=fx==='blast'?200:fx==='rifle'||fx==='impact'?80:146;
   g.save();g.translate(x,y);if(fx==='jet')g.rotate(Math.PI);
   g.drawImage(img,f%4*cell,Math.floor(f/4)*cell,cell,cell,-d/2,-d/2,d,d);
   g.restore();
  }
  if(time>=0){g.fillStyle='#fc842b';g.fillRect(0,207,480*Math.min(1,time/scene.duration),3)}
 }
 function halt(){
  generation++;cancelAnimationFrame(raf);
  if(session){
   for(const node of session.sources){node.stop();node.disconnect()}
   session.out.disconnect();session=null;
  }
  play.textContent='재생';
  if(!disposed)draw(-1);
 }
 function sync(){
  for(const button of buttons){
   button.setAttribute('aria-pressed',button.dataset.bank===bank);
   if(button.dataset.bank==='original')button.textContent=scenes[index]?.id==='support'?'기존 · 무음':'기존';
  }
  for(const role in layers){
   const range=$('[name='+role+']');
   range.value=levels[role]??0;
   const db=range.valueAsNumber;
   range.nextElementSibling.value=db===-30?'끔':db+' dB';
   if(session)session.gains[role].gain.setTargetAtTime(db===-30?0:gain(db),session.ctx.currentTime,.008);
  }
 }
 async function start(){
  stop();
  const token=generation,scene=scenes[index],rate=+speed.value,old=bank==='original';
  play.textContent='정지';
  try{
   const ctx=context();await ctx.resume();
   if(token!==generation)return;
   const events=scene.events.filter(e=>old?!e.skipOriginal:!e.originalOnly).map(e=>({
    url:old&&e.originalUrl||base+bank+'/'+(old&&e.originalKey||e.key)+'.wav',
    at:old?e.originalAt??e.at:e.at-(e.lead||0),db:old?e.originalDb??e.db:e.db,pitch:old?e.originalPitch??1:e.pitch??1,role:e.role
   }));
   if(bed.checked&&music)events.push({url:music.src,at:0,db:music.base+music.db,pitch:1,music:true});
   await Promise.all(events.map(async e=>{e.buffer=await sample(e.url)}));
   if(token!==generation)return;
   const mix=ctx.createGain(),out=ctx.createGain(),gains={},sources=[];
   session={ctx,out,sources,gains};
   let bus=mix;
   if(phone.checked){
    for(const [type,hz] of [['highpass',220],['lowpass',7300]]){
     const eq=ctx.createBiquadFilter();eq.type=type;eq.frequency.value=hz;bus=bus.connect(eq);
    }
   }
   const limiter=ctx.createDynamicsCompressor();
   limiter.threshold.value=-4;limiter.knee.value=2;limiter.ratio.value=16;limiter.attack.value=.001;
   bus.connect(limiter).connect(out).connect(ctx.destination);
   for(const role in layers){gains[role]=ctx.createGain();gains[role].connect(mix)}
   sync();
   const zero=ctx.currentTime+.05;
   let end=zero+scene.duration/rate;
   for(const e of events){
    const src=ctx.createBufferSource(),volume=ctx.createGain();
    src.buffer=e.buffer;src.loop=!!e.music;
    src.playbackRate.value=e.music?1:rate*e.pitch;
    volume.gain.value=gain(e.db??0);
    if(e.music&&duck.checked&&events.length>1){
     const times=events.filter(v=>!v.music).map(v=>v.at/rate);
     const first=zero+Math.min(...times),last=zero+Math.max(...times);
     const level=volume.gain.value;
     volume.gain.setValueAtTime(level,first-.035).linearRampToValueAtTime(level*.5,first)
      .setValueAtTime(level*.5,last+.1).linearRampToValueAtTime(level,last+.33);
    }
    src.connect(volume).connect(gains[e.role]||mix);
    const when=zero+e.at/rate;
    src.start(when);sources.push(src);
    if(!e.music)end=Math.max(end,when+e.buffer.duration/src.playbackRate.value);
   }
   out.gain.setValueAtTime(.9,end-.05).linearRampToValueAtTime(0,end);
   for(const src of sources)src.stop(end);
   function tick(){
    if(token!==generation)return;
    const time=ctx.currentTime;
    if(time>=end){if(repeat.checked)start();else halt();return}
    draw((time-zero)*rate);raf=requestAnimationFrame(tick);
   }
   tick();
  }catch{if(token===generation){halt();notify('전투 음원을 재생할 수 없습니다.')}}
 }
 for(const button of buttons)button.onclick=()=>{bank=button.dataset.bank;sync();start()};
 play.onclick=()=>play.textContent==='정지'?halt():start();
 pick.onchange=()=>{halt();index=pick.selectedIndex;sync();draw(-1)};
 for(const field of [speed,bed,duck,phone])field.onchange=()=>{duck.disabled=!bed.checked;if(play.textContent==='정지')start()};
 function save(){try{localStorage.setItem(pref,JSON.stringify(levels))}catch{}sync()}
 for(const role in layers){
  const slider=$('[name='+role+']');
  slider.oninput=()=>{levels[role]=slider.valueAsNumber;save()};
 }
 $('.combat-reset').onclick=()=>{levels={};save()};
 fetch(base+'catalog.json').then(r=>r.json()).then(data=>{
  if(disposed)return;
  scenes=data.scenes;
  for(const scene of scenes)pick.add(new Option(scene.label,scene.id));
  for(const el of [pick,play,...buttons])el.disabled=false;
  sync();draw(-1);
 }).catch(()=>{if(!disposed)panel.textContent='전투 음원 목록을 불러올 수 없습니다.'});
 return {stop:halt,dispose(){disposed=true;halt();images.clear()}};
}
