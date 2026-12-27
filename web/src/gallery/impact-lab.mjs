import {createMechRenderer} from '../mechs/mech-renderer.mjs';
import {loadRegulus,playStrike} from '../mechs/regulus.mjs';
import {defaults,readImpact,saveImpact} from '../effects/combat-impact.mjs';
import {playEffect} from '../effects/effects.mjs';
import {preloadPixelFx} from '../effects/pixel-fx.mjs';
import {factoryBattle} from '../../../core/maps/stages.mjs';
import {apply} from '../../../core/battle/rules.mjs';

const $=id=>document.getElementById(id);
const settings=readImpact();
const fields={zoom:'확대 · 진동',wave:'충격파',hold:'타격 정지',recoil:'피격 반동',size:'이펙트 크기'};
function controls(){
 $('cutin').checked=settings.cutin;
 $('tune').replaceChildren();
 for(const [k,name] of Object.entries(fields)){
  const row=document.createElement('label');
  row.innerHTML=name+'<output>'+settings[k]+'%</output><input type="range" min="'+(k==='size'?50:0)+'" max="150" step="5" value="'+settings[k]+'">';
  row.querySelector('input').oninput=e=>{
   settings[k]=e.target.valueAsNumber;
   row.querySelector('output').value=settings[k]+'%';
  };
  $('tune').append(row);
 }
}
controls();
$('cutin').onchange=e=>settings.cutin=e.target.checked;
$('reset').onclick=()=>{Object.assign(settings,defaults);controls();};
function save(enhanced){
 $('status').textContent=saveImpact({...settings,enhanced})?(enhanced?'B 강화':'A 기존')+' 연출을 저장했습니다.':'설정을 저장할 수 없습니다.';
}
$('save').onclick=()=>save(true);
$('original').onclick=()=>save(false);

const viewBox='0 0 260 154';
const projection={point:({x})=>({x:94+(x-4)*76,y:87})};
function scene(scope,rig,render){
 const actor=(id,type,x,color)=>'<g data-unit="'+id+'" transform="translate('+x+' 87)"><ellipse cy="34" rx="23" ry="7" fill="#101a25" stroke="'+color+'"/><g class="unit-shape"><foreignObject><div xmlns="http://www.w3.org/1999/xhtml" class="mech-sprite" data-mech="'+type+'" '+(type==='regulus'?'data-package=""':'')+'><canvas></canvas></div></foreignObject></g></g>';
 scope.innerHTML='<div class="impact-stage"><svg viewBox="'+viewBox+'">'+
  '<rect x="-100" y="38" width="460" height="102" fill="#394950"/><path stroke="#7b8583" stroke-width="2" d="M-100 44H360M-100 133H360"/><path d="M-100 96H360" stroke="#b1a36e" stroke-dasharray="19 14"/>'+
  actor('a6','regulus',94,'#77d5ff')+actor('e4','line',170,'#ff826b')+'</svg><div class="overlay"></div></div>';
 const hero=scope.querySelector('[data-unit=a6] canvas'),foe=scope.querySelector('[data-unit=e4] canvas');
 const drawFoe=reaction=>render(foe,{type:'line',team:'enemy',look:'detail',yaw:1.1,pitch:.4,paint:1,reaction});
 const idle=()=>{rig.draw(hero,-1.17,.4,'hover',0);drawFoe();};
 idle();
 let frame;
 const lancerView={
  canStrike:()=>true,
  playLance(unit,target,impact,release){
   const motion=unit.moved?'rush':'thrust';
   return playStrike(rig.clips[motion],phase=>rig.draw(hero,-Math.PI/2,.4,motion,phase,target),impact,release);
  },
  react(id,plan){
   const start=performance.now()+plan.hold;
   function tick(now){
    const phase=Math.max(0,Math.min(1,(now-start)/(plan.duration-plan.hold)));
    drawFoe({motion:plan.type==='defeat'?'down':'hit',phase});
    if(phase<1)frame=requestAnimationFrame(tick);
   }
   frame=requestAnimationFrame(tick);
  }
 };
 return async(event,before,options)=>{
  try{
   await playEffect(event,before,{viewBox,projection,actors:scope,host:scope.querySelector('.overlay'),
    worldRoot:scope.querySelector('svg'),lancerView,settings:options});
  }finally{cancelAnimationFrame(frame);idle();}
 };
}
async function init(){
 preloadPixelFx();
 const {renderer,render}=createMechRenderer(true);
 if(!renderer)throw Error('WebGL 2');
 const rig=await loadRegulus(renderer);
 const [a,b]=[...document.querySelectorAll('.scope')].map(scope=>scene(scope,rig,render));
 const play=$('play');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const ready=()=>{play.disabled=reduced.matches;$('status').textContent=reduced.matches?'모션 줄이기 사용 중':'현재 전장 설정　'+(readImpact().enhanced?'B 강화':'A 기존');};
 ready();reduced.onchange=ready;
 play.onclick=async()=>{
  play.disabled=true;
  try{
   const before=factoryBattle(),motion=$('motion').value;
   before.units.a6.moved=motion!=='thrust';
   before.units.e4.hp=motion==='finish'?3:5;
   const [event]=apply(before,{id:'a6',type:'attack',target:'e4'}).events;
   await Promise.all([a(event,before,{...defaults,enhanced:false}),b(event,before,{...settings,enhanced:true})]);
  }finally{play.disabled=reduced.matches;}
 };
}
init().catch(error=>{$('status').textContent='3D 기체를 불러오지 못했습니다. '+error.message;});
