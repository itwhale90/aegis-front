// Captured from the actual Godot Forward+ battle, not a canvas reconstruction.
export function mountGodotBeam(root){
 let files=[],playing=false,visible=false,raf=0,index=0,last=0,wasPlaying=false,dead=false,launchIndex=13,impactIndex=16;
 const base='/art/vfx/beam-preview/frames/';
 const sounds=['sonic_boom_1.ogg','impact_lightning_1.ogg','impact_seismic_1.ogg'].map(name=>new Audio('/art/vfx/eteru-audio/'+name));
 sounds[0].volume=.38;sounds[1].volume=.42;sounds[2].volume=.27;
 root.innerHTML='<div class="godot-beam"><div><small>GODOT ALPHA 2 · FORWARD+</small><h2>빔 포격 · 실제 전장 캡처</h2><p>관통형의 포신에서 발사해 잔해에 명중하는 장면입니다. Eteru 효과음 3개를 발사와 충돌 시점에 맞춰 들을 수 있습니다.</p></div><div class="godot-beam-screen"><img alt="Godot 전장의 빔 포격 애니메이션"><output>프레임을 불러오는 중…</output></div><div class="fxbar"><button data-beam-play>▶ 재생</button><button data-beam-hit>타격 순간</button><input type="range" min="0" max="0" value="0" aria-label="빔 포격 동작 시간" data-beam-time><output data-beam-clock></output><select aria-label="빔 포격 속도" data-beam-speed><option value="1">1×</option><option value=".5">0.5×</option><option value=".25">0.25×</option></select><label><input type="checkbox" data-beam-audio> 효과음</label></div><p>Godot 3D 전장에서 캡처한 시안입니다. 색상과 카메라 각도는 여기서 바꾸지 않으며, 전장에서 실행하면 기체의 포신과 표적 위치를 따라갑니다.</p></div>';
 const $=s=>root.querySelector(s),img=$('img'),time=$('[data-beam-time]'),play=$('[data-beam-play]');
 const stopSounds=()=>sounds.forEach(s=>{s.pause();s.currentTime=0});
 function showFrame(){if(!files.length)return;img.src=base+files[index];time.value=index;$('[data-beam-clock]').value=(index*34/1000).toFixed(2)+' s'}
 function soundAt(i){
  if(!$('[data-beam-audio]').checked)return;
  for(const n of i===launchIndex?[0]:i===impactIndex?[1,2]:[]){sounds[n].currentTime=0;sounds[n].play().catch(()=>{})}
 }
 function pause(){playing=false;cancelAnimationFrame(raf);last=0;play.textContent='▶ 재생';stopSounds()}
 function tick(now){
  if(!playing||!visible||dead)return;
  if(!last)last=now;
  const interval=34/Number($('[data-beam-speed]').value);
  if(now-last>=interval){
   last=now;
   index=(index+1)%files.length;
   if(index===0)stopSounds();
   showFrame();soundAt(index);
  }
  raf=requestAnimationFrame(tick);
 }
 function start(){if(!files.length)return;playing=true;play.textContent='Ⅱ 일시 정지';last=0;raf=requestAnimationFrame(tick)}
 play.onclick=()=>playing?pause():start();
 $('[data-beam-hit]').onclick=()=>{pause();index=Math.min(impactIndex,files.length-1);showFrame()};
 time.oninput=()=>{pause();index=Number(time.value);showFrame()};
 fetch(base+'manifest.json').then(r=>{if(!r.ok)throw Error('frames');return r.json()}).then(data=>{
  if(dead)return;
  files=data.frames;
  launchIndex=Math.max(0,files.findIndex(name=>Number.parseInt(name,10)>=data.launch));
  impactIndex=Math.max(0,files.findIndex(name=>Number.parseInt(name,10)>=data.impact));
  time.max=String(files.length-1);
  const preload=files.map(name=>{const image=new Image();image.src=base+name;return image});
  showFrame();$('.godot-beam-screen output').textContent=files.length+'프레임 · Godot Forward+';
 }).catch(()=>{$('.godot-beam-screen output').textContent='프레임을 불러오지 못했습니다.'});
 return {
  show(){visible=true;root.hidden=false;if(wasPlaying){wasPlaying=false;start()}},
  hide(){wasPlaying=false;visible=false;pause();root.hidden=true},
  pause(){wasPlaying=playing;pause()},
  resume(){if(visible&&wasPlaying){wasPlaying=false;start()}},
  dispose(){dead=true;pause()}
 };
}
