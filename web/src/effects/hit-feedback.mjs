import {healthAfterDamage,healthLabel} from '../../../core/battle/rules.mjs';
const NS='http://www.w3.org/2000/svg';
const el=(tag,attrs)=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};

// Presentation only: the result is already committed by apply before this runs.
export function hitResponse(unit,damage,{kind='shot',blocked=false,emphasize=true}={}){
 const after=healthAfterDamage(unit,damage);
 const type=!emphasize?'tap':after.hp===0?'defeat':unit.shieldHp>0&&after.shieldHp===0?'shield-break':blocked?'blocked':unit.shieldHp>0?'shield':'hit';
 const hold=!emphasize?0:type==='defeat'?66:type==='shield-break'?58:type==='blocked'?30:kind==='bash'?60:kind==='melee'?54:kind==='beam'?46:34;
 const recoil=!emphasize?2:type==='blocked'?2:unit.type==='shield'?4:type==='defeat'?9:7;
 return {type,after,hold,recoil,duration:emphasize?230:62};
}

export function createHitFeedback({speed=1,before,actors,svg,kind,metrics,react,onHealth=()=>{},positionOf=unit=>({x:unit.x*80+40,y:unit.y*80+37})}){
 const health=new Map(),sessions=new Map();
 function stop(id){const session=sessions.get(id);if(!session)return;session.cleanup();sessions.delete(id);}
 function hit(id,damage,angle,{blocked=false,emphasize=true}={}){
  const original=before.units[id];if(!original)return Promise.resolve();
  const unit={...original,...health.get(id)},plan=hitResponse(unit,damage,{kind,blocked,emphasize});
  if(metrics){
   plan.hold=Math.min(105,plan.hold*metrics.hold);
   plan.recoil*=metrics.recoil;
   if(plan.type==='defeat')plan.duration=295;
  }
  if(emphasize){health.set(id,plan.after);onHealth(id,plan.after);}
  stop(id);
  const group=actors.querySelector(`[data-unit="${id}"]`),body=group?.querySelector('.unit-shape');
  if(!body)return Promise.resolve();
  if(emphasize){
   const meter=group.querySelector('.hp-meter');
   for(const [selector,value] of [['.hp-slot:not(.extra)',plan.after.hp],['.hp-slot.extra',plan.after.shieldHp]])
    meter?.querySelectorAll(selector).forEach((slot,i)=>{slot.classList.remove('loss','filled','empty');slot.classList.add(i<value?'filled':'empty');});
   if(meter){meter.classList.remove('predicted-damage');meter.removeAttribute('data-after');meter.parentElement.setAttribute('aria-label',healthLabel({...unit,...plan.after}));}
   const label=group.querySelector('.hp-label');if(label)label.textContent=plan.after.hp;
  }
  const moving=plan.hold?(group.querySelector('.hover-air')||body).getAnimations({subtree:true}).filter(a=>a.playState==='running'):[];
  moving.forEach(a=>a.pause());body.dataset.hitResponse=plan.type;body.dataset.hitHold=plan.hold;
  const resume=()=>{moving.forEach(a=>{if(a.playState==='paused')a.play();});delete body.dataset.hitHold;};
  const timer=setTimeout(resume,plan.hold/speed);
  if(emphasize)react?.(id,plan);
  const rad=angle*Math.PI/180,x=Math.cos(rad)*plan.recoil,y=Math.sin(rad)*plan.recoil;
  const transform=n=>`translate(${x*n}px,${y*n}px)`;
  const hold=plan.hold/plan.duration;
  const flash=metrics&&body.animate([{filter:'brightness(1)'},{filter:plan.type==='tap'?'brightness(1.45)':'brightness(2.6) saturate(.55)',offset:.16},
   {filter:'brightness(1)'}],{duration:(plan.hold+64)/speed,id:'armor-flash'});
  const motion=body.animate([
   {transform:transform(0),opacity:1,offset:0},
   {transform:transform(0),opacity:1,offset:hold},
   {transform:transform(1),opacity:1,offset:Math.max(.35,hold+.1)},
   {transform:transform(-.23),opacity:plan.type==='defeat'?.25:1,offset:.65},
   {transform:transform(plan.type==='defeat'?.7:0),opacity:plan.type==='defeat'?0:1,offset:1}
  ],{duration:plan.duration/speed,easing:metrics?'linear':'ease-out',fill:'both'});
  const nodes=[],animations=[motion,flash].filter(Boolean);
  const point=positionOf(unit);point.y-=7;
  if(['blocked','shield','shield-break','defeat'].includes(plan.type)){
   const layer=el('g',{'data-hit-accent':plan.type,transform:`translate(${point.x} ${point.y}) scale(${metrics?.size??1})`});svg.append(layer);nodes.push(layer);
   if(plan.type==='shield-break'||plan.type==='defeat'){
    const defeat=plan.type==='defeat',color=defeat?'#ffd293':'#a4ecff';
    for(let i=0;i<6;i++){
     const a=(i*60+20)*Math.PI/180,dx=Math.cos(a),dy=Math.sin(a);
     const chip=el('path',{d:defeat?'M-3,-2H3V2H-3Z':'M-2,-5L3,-2L1,5L-3,1Z',fill:color});layer.append(chip);
     animations.push(chip.animate([{transform:`translate(${dx*8}px,${dy*8}px)`,opacity:1},{transform:`translate(${dx*26}px,${dy*21+6}px) rotate(${i*41}deg)`,opacity:0}],{duration:210/speed,fill:'both'}));
    }
    if(defeat){const ring=el('circle',{r:7,fill:'#ffba6033',stroke:'#ffd191','stroke-width':2});layer.append(ring);animations.push(ring.animate([{transform:'scale(.5)',opacity:1},{transform:'scale(2.5)',opacity:0}],{duration:170/speed,fill:'both'}));}
   }else{
    const brace=el('path',{d:'M-22,-12L-27,-8V8L-22,12 M22,-12L27,-8V8L22,12',fill:'none',stroke:'#9ce6ff','stroke-width':2});layer.append(brace);
    animations.push(brace.animate([{opacity:1},{opacity:0}],{duration:170/speed,fill:'both'}));
   }
  }
  const session={cleanup:()=>{clearTimeout(timer);resume();animations.forEach(a=>a.cancel());nodes.forEach(n=>n.remove());delete body.dataset.hitResponse;}};
  sessions.set(id,session);
  return Promise.all(animations.map(a=>a.finished.catch(()=>{})));
 }
 return {hit,healthOf:id=>({...before.units[id],...health.get(id)}),dispose:()=>{for(const id of [...sessions.keys()])stop(id);}};
}
