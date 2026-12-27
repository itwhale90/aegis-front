import {CLASSES} from '../../core/battle/data.mjs';
import {playEffect} from '../../web/src/effects/effects.mjs';
import {preloadPixelFx} from '../../web/src/effects/pixel-fx.mjs';
import {icon,walkCycle} from '../../web/src/mechs/sprites.mjs';
import {boosterPlume,boosterSpecs} from '../../web/src/effects/boost.mjs';
import {installAudioControls} from '../../web/src/ui/audio-controls.mjs';
installAudioControls(document.getElementById('audio-controls'));

const grid=document.getElementById('walk-grid');
const toggle=document.getElementById('preview-toggle');
const viewBox='0 -24 400 140';
const actions={
 shield:[['bash','방패 밀치기 재생'],['block','차단 재생'],['break','쉴드 파손 재생'],['defeat','격파 재생']],
 scout:[['melee','근접 베기 재생'],['defeat','격파 재생']],
 line:[['shot','5연사 재생'],['defeat','격파 재생']],
 cannon:[['beam','고출력 빔 재생'],['weak-beam','기동 빔 재생'],['defeat','격파 재생']]
};
const cards=[];
let mode='boost',paused=matchMedia('(prefers-reduced-motion: reduce)').matches,feedback=true,recoil=true;
preloadPixelFx();

const unitAt=(id,type,team,x)=>({
 id,type,team,x,y:0,facing:team==='ally'?'E':'W',
 hp:CLASSES[type].hp,shieldHp:CLASSES[type].shieldHp||0
});

function fixture(type,kind){
 const block=kind==='block'||kind==='break';
 const attack=block||kind==='weak-beam'?'beam':kind==='defeat'?(CLASSES[type].attackKind||(type==='cannon'?'beam':'shot')):kind;
 const from={x:1,y:0},to={x:['melee','bash'].includes(attack)?2:3,y:0};
 const source=unitAt('source',block?'cannon':type,block?'enemy':'ally',from.x);
 const target=unitAt('target',block?'shield':type==='line'?'scout':'line',block?'ally':'enemy',to.x);
 if(kind==='break')target.shieldHp=1;
 if(kind==='defeat')target.hp=1;
 const damage=kind==='block'?1:block||kind==='weak-beam'?2:attack==='beam'?3:CLASSES[type].damage;
 source.charged=attack==='beam'&&damage===CLASSES.cannon.damage;source.moved=!source.charged;
 const event={id:source.id,targetId:target.id,kind:attack,from,to,damage};
 if(attack==='bash'&&kind!=='defeat')event.pushTo={x:to.x+1,y:to.y};
 if(event.kind==='beam')Object.assign(event,{
  dir:'E',cells:Array.from({length:(block?to.x:4)-from.x},(_,i)=>({x:from.x+i+1,y:0})),
  hits:[{id:target.id,damage,blocked:block}],stop:block?{...to,id:target.id,kind:'shield'}:null
 });
 return {source,target,event};
}

function place(unit,direction){
 return `<g data-unit="${unit.id}" transform="translate(${unit.x*80+40} 37)">
  <ellipse cy="26" rx="23" ry="5" fill="#091117" opacity=".54"/>
  ${icon(unit,[],null,direction,mode==='boost'?'boost':'idle')}
 </g>`;
}

function clearMotion(card){
 for(const animation of card.animations)animation.cancel();
 card.animations=[];
}

function walk(card,unit){
 card.actors.innerHTML=`<g class="route">
  <ellipse cy="70" rx="26" ry="5" fill="#091117" opacity=".58"/>
  <g class="pose">${icon(unit,[],null,'E','walk')}</g>
 </g>`;
 const sprite=card.actors.querySelector('.mech-sprite');
 const cycle=walkCycle(sprite,card.type);
 const duration=cycle.effect.getTiming().duration*8;
 const timing={duration,iterations:Infinity};
 const motion=card.actors.querySelector('.route').animate([
  {transform:'translateX(47px)'},{transform:'translateX(353px)'},{transform:'translateX(47px)'}
 ],timing);
 const flip=card.actors.querySelector('.pose').animate([
  {transform:'translateY(46px) scaleX(1)',offset:0,easing:'steps(1,end)'},
  {transform:'translateY(46px) scaleX(-1)',offset:.5,easing:'steps(1,end)'},
  {transform:'translateY(46px) scaleX(-1)',offset:1}
 ],timing);
 card.animations=[cycle,motion,flip];
}

const flight=[
 [0,52,34], [.12,52,31], [.16,45,36], [.21,118,27],
 [.32,318,27], [.39,350,34], [.50,350,31], [.62,350,34],
 [.66,357,36], [.71,282,27], [.82,82,27], [.89,52,34], [1,52,34]
];
function flightFrames(shadow=false){
 return flight.map(([offset,x,y],i)=>({
  offset,easing:i===3||i===9?'cubic-bezier(.18,.55,.35,1)':'linear',
  transform:shadow?`translateX(${x}px) scaleX(${y<30?.76:1})`:`translate(${x}px,${y}px)`
 }));
}
const turnFrames=[
 {offset:0,transform:'scaleX(1)',easing:'steps(1,end)'},
 {offset:.50,transform:'scaleX(-1)',easing:'steps(1,end)'},
 {offset:1,transform:'scaleX(-1)'}
];
const pitchFrames=[
 {offset:0,transform:'rotate(0deg)'},{offset:.15,transform:'rotate(-4deg)'},
 {offset:.22,transform:'rotate(9deg)'},{offset:.32,transform:'rotate(8deg)'},
 {offset:.42,transform:'rotate(0deg)'},{offset:.50,transform:'rotate(0deg)'},
 {offset:.65,transform:'rotate(-4deg)'},{offset:.72,transform:'rotate(9deg)'},
 {offset:.82,transform:'rotate(8deg)'},{offset:.92,transform:'rotate(0deg)'},
 {offset:1,transform:'rotate(0deg)'}
];
const boostOpacity=[
 {offset:0,opacity:0},{offset:.15,opacity:0},{offset:.19,opacity:1},
 {offset:.32,opacity:.9},{offset:.42,opacity:0},{offset:.65,opacity:0},
 {offset:.69,opacity:1},{offset:.82,opacity:.9},{offset:.92,opacity:0},{offset:1,opacity:0}
];

function boost(card,unit){
 const {duration}=boosterSpecs[card.type];
 const body=icon(unit,[],null,'E','boost');
 card.actors.innerHTML=`<g class="flight-shadow"><ellipse cy="72" rx="25" ry="5" fill="#091117" opacity=".48"/></g>
  ${[3,2,1].map(i=>`<g class="afterimage" data-lag="${i}" opacity="0"><g class="face"><g class="flight-pitch">${body}</g></g></g>`).join('')}
  <g class="booster-actor"><g class="face"><g class="flight-pitch">
   ${boosterPlume(card.type,'E')}
   ${boosterPlume(card.type,'E',0,true)}
   ${body}
  </g></g></g>`;
 const timing={duration,iterations:Infinity,fill:'both'};
 const actor=card.actors.querySelector('.booster-actor');
 card.animations=[
  actor.animate(flightFrames(),timing),
  actor.querySelector('.face').animate(turnFrames,timing),
  actor.querySelector('.flight-pitch').animate(pitchFrames,timing),
  card.actors.querySelector('.flight-shadow').animate(flightFrames(true),timing)
 ];
 for(const trail of card.actors.querySelectorAll('.afterimage')){
  const lag=Number(trail.dataset.lag);
  const delayed={...timing,delay:lag*39};
  card.animations.push(trail.animate(flightFrames(),delayed),
   trail.querySelector('.face').animate(turnFrames,delayed),
   trail.querySelector('.flight-pitch').animate(pitchFrames,delayed),
   trail.animate(boostOpacity.map(frame=>({...frame,opacity:frame.opacity*(.37-lag*.078)})),delayed));
 }
 for(const flame of actor.querySelectorAll('.flight-flame')){
  card.animations.push(flame.animate(boostOpacity,{...timing}));
 }
 card.animations.push(actor.querySelector('.idle-flame').animate([
  {opacity:.6},{opacity:1},{opacity:.6}
 ],{duration:160,iterations:Infinity}));
}

function showMotion(card){
 clearMotion(card);
 if(card.playing)return;
 const unit=unitAt('source',card.type,'ally',1);
 if(mode==='boost')boost(card,unit);else walk(card,unit);
 card.status.textContent='';
 if(paused)for(const animation of card.animations)animation.pause();
}

async function replay(card,kind){
 if(card.playing)return;
 card.playing=true;
 clearMotion(card);
 for(const button of card.buttons)button.disabled=true;
 const {source,target,event}=fixture(card.type,kind);
 card.actors.innerHTML=place(source,'E')+place(target,'W');
 card.status.textContent=actions[card.type].find(([id])=>id===kind)[1];
 try{
  await playEffect(event,{mapId:'legacy',units:{source,target}},{
   host:card.effects,actors:card.actors,viewBox,allowMotion:true,feedback,recoil,worldRoot:card.actors.ownerSVGElement
  });
  await new Promise(resolve=>setTimeout(resolve,480));
 }finally{
  card.playing=false;
  for(const button of card.buttons)button.disabled=false;
  showMotion(card);
 }
}

for(const type of Object.keys(actions)){
 const unitClass=CLASSES[type];
 const node=document.createElement('article');
 node.className='studio-card';
 node.innerHTML=`<h2 style="color:${unitClass.color}">${unitClass.name}</h2>
  <div class="stage">
   <svg viewBox="${viewBox}" aria-hidden="true">
    <defs><pattern id="tiles-${type}" width="32" height="21" patternUnits="userSpaceOnUse">
     <rect x=".5" y=".5" width="31" height="20" fill="#213542" stroke="#2e4754" stroke-width=".5"/>
    </pattern></defs>
    <g class="board-world"><rect y="65" width="400" height="60" fill="url(#tiles-${type})"/>
    <g class="studio-actors"></g></g>
   </svg>
   <div class="studio-effects" aria-hidden="true"></div>
  </div>
  <div class="card-actions">
   ${actions[type].map(([id,label])=>`<button type="button" data-replay="${id}">${label}</button>`).join('')}
   <span class="card-status" role="status"></span>
  </div>`;
 grid.append(node);
 const card={type,playing:false,animations:[],actors:node.querySelector('.studio-actors'),
  effects:node.querySelector('.studio-effects'),status:node.querySelector('.card-status'),
  buttons:node.querySelectorAll('[data-replay]')};
 for(const button of card.buttons)button.addEventListener('click',()=>replay(card,button.dataset.replay));
 cards.push(card);
 showMotion(card);
}

function selectMode(next){
 if(mode===next)return;
 mode=next;
 document.getElementById('boost-mode').setAttribute('aria-pressed',String(mode==='boost'));
 document.getElementById('walk-mode').setAttribute('aria-pressed',String(mode==='walk'));
 for(const card of cards)showMotion(card);
}
function updatePause(){
 for(const card of cards)for(const animation of card.animations)paused?animation.pause():animation.play();
 toggle.textContent=paused?'이동 재생':'이동 일시 정지';
}
document.getElementById('boost-mode').addEventListener('click',()=>selectMode('boost'));
document.getElementById('walk-mode').addEventListener('click',()=>selectMode('walk'));
document.getElementById('hit-feedback').addEventListener('click',event=>{feedback=!feedback;event.currentTarget.setAttribute('aria-pressed',String(feedback));event.currentTarget.textContent=`피격 반응: ${feedback?'개선':'기존'}`;});
document.getElementById('beam-recoil').addEventListener('click',event=>{recoil=!recoil;event.currentTarget.setAttribute('aria-pressed',String(recoil));event.currentTarget.textContent=`빔 반동: ${recoil?'켬':'끔'}`;});
toggle.addEventListener('click',()=>{paused=!paused;updatePause();});
updatePause();
