import {flyoverHeight,jumpSamples,jumpTime} from './trial-flight.mjs';
import {missile} from './missile-fx.mjs';
import {seconds} from '../mechs/tempest-model.mjs';
import {icon,attackMount,spriteGroundOffset} from '../mechs/sprites.mjs';
import {flightTime,flightEasing} from './flight-motion.mjs';
import {boosterPlume,hoverShadow,groundShadow} from './boost.mjs';
import {defaults,impactLayer,beamDelay} from './combat-impact.mjs';
import {hasAbility,packaged} from '../../../core/battle/roster.mjs';
import {DIRS} from '../../../core/battle/data.mjs';
import {mapOf} from '../../../core/maps/stages.mjs';
import {pixelEffect as playPixels} from './pixel-fx.mjs';
import {pathSpriteSides} from '../../../core/battle/rules.mjs';
import {createHitFeedback,hitResponse} from './hit-feedback.mjs';
import {audio} from './audio.mjs';
import {startBeamKick} from './beam-kick.mjs';
const NS='http://www.w3.org/2000/svg';
const xy=p=>({x:p.x*80+40,y:p.y*80+37});
const el=(tag,attrs={})=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
const animateBase=async(node,frames,duration,easing='ease-out',delay=0)=>{try{await node.animate(frames,{duration,delay,fill:'both',easing}).finished;}catch{/* tab close or explicit cancellation only affects presentation */}};
async function guardWave(svg,point,side,deploy,animate){
 const mount=el('g',{transform:'translate('+point.x+' '+point.y+')','data-guard-wave':deploy?'deploy':'hit'});
 const panel=el('g');
 panel.innerHTML='<path d="M0 -37L32 -18V18L0 37L-32 18V-18Z" fill="#39b6ff" fill-opacity=".21" stroke="#abfaff" stroke-width="2"/><path d="M-25 -15L0 -29L25 -15M-25 15L0 29L25 15" stroke="#4bbaff" stroke-width="3" fill="none"/>';
 mount.append(panel);svg.append(mount);
 await animate(panel,[
  {transform:'translateX('+(side*20)+'px) scale(.22)',opacity:.2},
  {transform:'scale(.92)',opacity:1,offset:.38},
  {transform:'scale(1.16)',opacity:0}
 ],deploy?360:210);
 mount.remove();
}
export const LABELS={salvo:'미사일 일제사격',move:'이동 경로 재생',jump:'도약 → 착지',melee:'접근 → 베기 → 명중',bash:'방패 밀치기',shot:'발사 → 명중',beam:'주포 충전 → 관통 / 차단',shield:'방어',wait:'대기'};

function pushTarget(actors,event,hold,xy,animations,speed){
 const unit=actors.querySelector(`[data-unit="${event.targetId}"]`);
 if(!unit)return;
 const target=unit.querySelector(':scope > .unit-motion')??unit;
 const from=xy(event.to),to=xy(event.pushTo);
 // map-unit nodes survive camera changes and retries. Release the temporary
 // offset when the action finishes and the board takes over the new cell.
 const offset=hold/235;
 const push=target.animate([
  {translate:'0px 0px',offset:0},
  {translate:'0px 0px',offset,easing:'cubic-bezier(.18,.77,.32,1)'},
  {translate:(to.x-from.x)+'px '+(to.y-from.y)+'px'}
 ],{id:'bash-push',duration:235/speed,fill:'forwards'});
 animations.push(push);
 return push.finished.catch(()=>{});
}

export async function playEffect(event,before,{
 speed=1,settings=defaults,lancerView=null,host=document.getElementById('fx'),actors=document,viewBox,projection,allowMotion=false,feedback=true,onCollapse=()=>{},onHealth=()=>{},recoil=true,worldRoot=actors===document?document.getElementById('board'):null
}={}){
 // Keep motion offsets, particle timings and hit stops on one presentation clock.
 const animate=(node,frames,duration,easing,delay=0)=>animateBase(node,frames,duration/speed,easing,delay/speed);
 const pixelEffect=(layer,name,point,options={})=>playPixels(layer,name,point,{...options,duration:(options.duration??300)/speed});
 const positionOf=projection?.point??xy;
 const lift=type=>projection?.iso?spriteGroundOffset(type):0;
 host.replaceChildren();host.dataset.kind=event.kind;
 const animations=[],soundHealth=new Map();
 const soundImpact=(id,damage,blocked=false)=>{
  const unit=before.units[id];if(!unit)return;
  const response=hitResponse({...unit,...soundHealth.get(id)},damage,{kind:event.kind,blocked});soundHealth.set(id,response.after);audio.impact(response.type,{blocked});return response;
 };
 if(!allowMotion&&matchMedia('(prefers-reduced-motion: reduce)').matches){
  if(event.kind==='salvo'){
   audio.play('shot');
   audio.schedule(()=>event.hits.forEach(h=>soundImpact(h.id,h.damage)),60/speed);
  }
  if(['shot','melee','bash','beam'].includes(event.kind)){
   audio.play({shot:'shot',melee:'swing',bash:'ram',beam:'beam'}[event.kind]);
   audio.schedule(()=>{
    if(event.kind==='beam'){for(const h of event.hits)soundImpact(h.id,h.damage,h.blocked);if(event.stop&&event.stop.kind!=='shield')audio.impact('blocked',{blocked:true});}
    else{soundImpact(event.targetId,event.damage,event.parried);if(event.collision?.targetId)soundImpact(event.collision.targetId,event.collision.damage);}
   },60/speed);
  }
  delete host.dataset.kind;return;
 }
 const map=mapOf(before);
 const surface=el('svg',{viewBox:viewBox||projection?.viewBox||`0 0 ${map.width*80} ${map.height*80}`,'aria-hidden':'true'}),svg=el('g',{'class':'effect-world'});
 surface.append(svg);host.append(surface);let cancelKick=()=>{};
 const fx=impactLayer(svg,worldRoot,settings,speed),{metrics}=fx;
 const enhanced=settings.enhanced,attacker=before.units[event.id],hero=hasAbility(attacker,'charge');
 const claw=event.kind==='melee'&&packaged(attacker)?.trail==='claw';
 const sword=event.kind==='melee'&&hasAbility(attacker,'riposte');
 const rush=hero&&attacker.moved&&event.kind==='melee';
 const response=feedback?createHitFeedback({speed,before,actors,svg,kind:event.kind,onHealth,
  metrics:enhanced?metrics:null,react:enhanced?lancerView?.react:null,positionOf:unit=>{
  const p=positionOf(unit);return {x:p.x,y:p.y+lift(unit.type)};
 }}):null;
 const from=event.from&&positionOf(event.from),to=event.to&&positionOf(event.to);
 const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms/speed));
 const impact=async(position,damage,angle,name='hit-spark',blocked=false,contact,caption)=>{
  const point=positionOf(position),target=Object.values(before.units).find(unit=>unit.x===position.x&&unit.y===position.y&&unit.hp>0);
  if(event.parried&&!caption&&event.targetId===target?.id)blocked=true;
  const hit=target&&soundImpact(target.id,damage,blocked);
  const shielded=blocked||(target&&response?response.healthOf(target.id):target)?.shieldHp>0;
  const clip=shielded?'shield-block':name;
  const reaction=target&&response?.hit(target.id,damage,angle,{blocked});
  const center=target?{x:point.x,y:point.y+lift(target.type)}:point;
  const defeated=hit?.type==='defeat';
  const tint=shielded?'#82eaff':claw?'#80ecff':hero?'#ffbc38':sword?'#c6a3ff':event.kind==='beam'?'#dbb6ff':'#ff9455';
  if(!caption){
   if(event.kind==='bash')fx.technique('bash',contact||center,angle);
   if(claw&&contact)fx.claw(contact,angle);
   if(sword&&contact){
    const side=angle>90||angle< -90?-1:1;
    fx.slash({x:contact.x-22*side,y:contact.y-26},{x:contact.x+22*side,y:contact.y+26},'#c6a3ff');
   }
   if(event.kind==='melee'&&rush)fx.technique('lance',contact||center,angle);
   if(event.kind==='melee'&&!hero&&attacker.travel==='jump')fx.technique('leap',contact||center,angle);
   if(event.kind==='shot'&&event.slow)fx.technique('suppress',center,angle);
   if(blocked||event.protectedId)fx.technique('guard',contact||center);
  }
  const heavy=rush||sword&&!!event.bonus||!!caption||event.kind==='bash'||hit?.type==='shield-break'||event.kind==='salvo'&&position.x===event.to.x&&position.y===event.to.y;
  fx.burst(contact||center,angle,tint,{heavy,finish:defeated,beam:event.kind==='beam'});
  const explosion=enhanced&&defeated?(async()=>{
   await pause(84);
   await pixelEffect(svg,'heavy-landing',{x:center.x,y:center.y+9},{scale:metrics.size*.73,duration:258,fade:true});
  })():null;
  const wave=target&&(blocked||target.guarding)?guardWave(svg,center,Math.cos(angle*Math.PI/180)>0?-1:1,false,animate):null;
  const spark=blocked?pixelEffect(svg,'hit-spark',contact||center,{angle,scale:.55,duration:190}):null;
  const effect=pixelEffect(svg,clip,contact||(shielded||enhanced?center:point),{
   angle:shielded?0:angle,stretch:shielded&&Math.cos(angle*Math.PI/180)>0?-1:1,
   scale:(shielded?.9:.65)*metrics.size,duration:290
  });
  if(!enhanced)await pause(45);
  const font=metrics.font;
  const text=el('text',{x:point.x,y:caption?point.y+font*1.25:enhanced?center.y-32-font*.45:point.y-12,
   'text-anchor':'middle',fill:shielded?'#a5ffed':defeated?'#ffe16c':'#fff9df','font-size':caption?font*.88:font,'font-weight':900,
   stroke:'#07111c','stroke-width':font*.23,'stroke-linejoin':'round','paint-order':'stroke'});
  text.textContent=caption||(blocked?`◆ −${damage}`:`−${damage}`);
  if(caption)text.dataset.impact='collision';
  svg.append(text);
  await Promise.all([reaction,effect,wave,spark,explosion,animate(text,[
   {opacity:1,transform:'translateY(0)'},{opacity:1,transform:'translateY('+(-font*.57)+'px)',offset:.65},
   {opacity:0,transform:'translateY('+(-font)+'px)'}],enhanced?(defeated?390:328):245,'linear')]);
  text.remove();
 };
 try{if(event.kind==='salvo'){
  fx.technique('salvo',positionOf(event.to));
  const duration=seconds[3]*1000,initial=performance.now(),struck=new Set(),effects=[];
  const rounds=Array.from({length:12},(_,i)=>({to:event.cells[i%event.cells.length],time:duration*(.26+i/24),flight:290+i%3*30}));
  const origin=i=>{
   const mount=lancerView?.mount?.(event.id)?.ports?.[i];
   const actor=actors.querySelector('[data-unit="'+event.id+'"] .unit-shape');
   if(!mount||!actor?.getScreenCTM())return {x:from.x+(i%2?12:-12),y:from.y+lift('tempest')-20};
   return new DOMPoint(mount.x,mount.y).matrixTransform(actor.getScreenCTM()).matrixTransform(svg.getScreenCTM().inverse());
  };
  while(rounds.some(r=>!r.done)){
   await new Promise(requestAnimationFrame);
   const age=(performance.now()-initial)*speed;
   for(const [i,r] of rounds.entries()){
    const t=(age-r.time)/r.flight;
    if(t<0||r.done)continue;
    if(!r.move){
     const start=origin(i);
     r.move=missile(svg,i,r.to,{[i]:start},positionOf);
     if(i%4===0)audio.play('shot',{gain:.55});
     pixelEffect(svg,'muzzle-pistol',start,{duration:108,scale:.32,end:12,angle:-55});
    }
    r.move(Math.min(1,t));
    if(t<1)continue;
    r.done=true;
    if(struck.has(r.to)){
     // Follow-up rockets leave embers, never another hit, number or camera kick.
     if(enhanced)effects.push(pixelEffect(svg,'hit-spark',positionOf(r.to),{
      angle:-90+i%3*18,scale:.36*metrics.size,duration:145,fade:true
     }));
     continue;
    }
    struck.add(r.to);
    const blast=event.tanks?.some(p=>p.x===r.to.x&&p.y===r.to.y);
    effects.push(pixelEffect(svg,'heavy-landing',positionOf(r.to),{duration:blast?470:300,scale:(blast?1.65:.7)*Math.sqrt(metrics.size),fade:true}));
    const h=event.hits.find(({id})=>before.units[id].x===r.to.x&&before.units[id].y===r.to.y);
    if(h)effects.push(impact(r.to,h.damage,Math.atan2(r.to.y-event.to.y,r.to.x-event.to.x)*180/Math.PI));
    else if(enhanced&&r.to.x===event.to.x&&r.to.y===event.to.y)fx.burst(positionOf(r.to),90,'#ffad49',{heavy:true});
   }
  }
  await Promise.all(effects);
 }else if(event.kind==='move'||event.kind==='jump'){
  const path=event.path?.length>1?event.path:[event.from,event.to];
  const unit=before.units[event.id],jumping=event.kind==='jump';
  const sides=pathSpriteSides(unit,Object.values(before.units),path);
  const projectedPath=path.map(positionOf);
  const headings=projectedPath.slice(1).map((point,i)=>Math.atan2(point.y-projectedPath[i].y,point.x-projectedPath[i].x)*180/Math.PI);
  const segments=sides.map((side,i)=>({side,heading:headings[i]}));
  const cells=Math.abs(event.to.x-event.from.x)+Math.abs(event.to.y-event.from.y);
  const duration=jumping?jumpTime(cells):flightTime(unit.type,segments.length);
  const easing=jumping?'linear':flightEasing;
  const arc=jumping?jumpSamples(cells):[];
  const jumpFrames=air=>arc.map(({distance:d,lift,t})=>({
   transform:'translate('+(from.x+(to.x-from.x)*d)+'px,'+(from.y+(to.y-from.y)*d-(air?lift:0))+'px)',offset:t
  }));
  const flight=jumping?jumpFrames(true):path.map((p,i)=>{
   const {x,y}=positionOf(p),lift=i&&i<path.length-1?flyoverHeight(before,event.id,p)||4:0;
   return {transform:`translate(${x}px,${y-lift}px)`};
  });
  const shadow=el('g');
  shadow.innerHTML=projection?.iso?groundShadow:hoverShadow;
  svg.append(shadow);
  const shadowFrames=jumping?jumpFrames(false):path.map(p=>{const {x,y}=positionOf(p);return {transform:`translate(${x}px,${y}px)`};});
  const motion=[animate(shadow,shadowFrames,duration,easing)];
  for(const lag of [78,51,25,0]){
   const actor=lag?el('g',{'data-boost-trail':lag}):el('g',{'data-fx-actor':event.id,'data-from':`${event.from.x},${event.from.y}`});
   const groups=new Map();
   for(const {side,heading} of segments){
    const key=`${side}:${heading}`;
    if(groups.has(key))continue;
    const pose=el('g',projection?.iso?{transform:`translate(0 ${lift(unit.type)})`}:{});
    pose.innerHTML=(lag?'':boosterPlume(unit.type,side,heading,true))+icon(unit,[],null,side,'boost');
    actor.append(pose);groups.set(key,pose);
   }
   svg.append(actor);
   motion.push(animate(actor,flight,duration,easing,lag));
   if(lag)motion.push(animate(actor,[
    {opacity:0},{opacity:.34-lag*.002,offset:.2},{opacity:.27-lag*.001,offset:.66},{opacity:0}
   ],duration,'linear',lag));
   const visible=[...segments,segments.at(-1)];
   for(const [key,pose] of groups)motion.push(animate(pose,visible.map(({side,heading},i)=>({
    offset:i/segments.length,opacity:key===`${side}:${heading}`?1:0,easing:'steps(1,end)'
   })),duration,easing,lag));
   if(!lag)for(const thrust of actor.querySelectorAll('[data-boost-thrust]')){
    const pulse=el('g');
    thrust.before(pulse);pulse.append(thrust);
    motion.push(animate(pulse,[{opacity:.55},{opacity:1,offset:.18},{opacity:.86,offset:.72},{opacity:.16}],duration));
   }
  }
  await Promise.all(motion);
 }else if(['melee','bash','shot','beam'].includes(event.kind)){
  const unit=before.units[event.id],last=event.kind==='beam'?event.cells.at(-1):event.to;
  const end=last?positionOf(last):from;
  const dx=end.x-from.x,dy=end.y-from.y,distance=Math.hypot(dx,dy);
  const heading=distance?{x:dx/distance,y:dy/distance}:{x:1,y:0};
  const side=dx?dx<0?'W':'E':actors.querySelector(`[data-unit="${event.id}"] .mech-sprite`)?.dataset.spriteFacing==='left'?'W':'E';
  const actor=actors.querySelector(`[data-unit="${event.id}"] .unit-shape`);
  const badge=claw&&event.targetId?actors.querySelector('[data-unit="'+event.targetId+'"] .field-class'):null;
  badge?.setAttribute('visibility','hidden');
  const priorAnimations=new Set(actor?.getAnimations()??[]);
  const hover=actor?.closest('.hover-air');
  const floating=hover?.getAnimations().filter(a=>a.playState==='running')??[];
  floating.forEach(a=>a.pause());
  if(actor)actor.dataset.attackMotion=event.kind;
  const vector=amount=>`translate(${heading.x*amount}px,${heading.y*amount}px)`;
  const mount=lancerView?.mount?.(event.id)??attackMount(unit.type,side);
  // Include hull depth scale, hover offset and elevation, in the FX coordinate system.
  const mountedPoint=()=>{
   const body=actor?.getScreenCTM(),world=svg.getScreenCTM();
   if(body&&world){
    const m=world.inverse().multiply(body);
    return {x:m.a*mount.x+m.c*mount.y+m.e,y:m.b*mount.x+m.d*mount.y+m.f};
   }
   return {x:from.x+mount.x,y:from.y+mount.y+lift(unit.type)};
  };
  // Both the sprite lunge and the rigged bash resolve one push at contact.
  const angle=Math.atan2(dy,dx)*180/Math.PI;
  async function resolveContact(contact,bashing){
    const collision=event.collision;
    const bump=collision&&(async()=>{
     await pause(85);
     const blocker=before.units[collision.targetId];
     const contact={x:(end.x+positionOf(collision).x)/2,y:(end.y+positionOf(collision).y)/2};
     await Promise.all([
      impact(event.to,collision.damage,angle,'blunt-hit',false,contact,`충돌 −${collision.damage}`),
      blocker&&impact(blocker,collision.damage,angle,'hit-spark',false,undefined,`충돌 −${collision.damage}`)
     ]);
    })();
    await Promise.all([
     bump,impact(event.to,event.damage-(collision?.damage||0),angle,bashing?'blunt-hit':'hit-spark',false,contact),
     event.pushTo&&pushTarget(actors,event,feedback?hitResponse(before.units[event.targetId],event.damage,{kind:event.kind}).hold:0,positionOf,animations,speed),
    ]);
  }
  let thrust,beamCarrier,beamFrame;
  try{
   if(event.kind==='bash'&&actor&&lancerView?.canStrike?.(unit)){
    const contact={x:end.x-heading.x*8,y:end.y+lift(before.units[event.targetId]?.type??unit.type)-heading.y*8};
    const target=new DOMPoint(contact.x,contact.y).matrixTransform(actor.getScreenCTM().inverse().multiply(svg.getScreenCTM()));
    await lancerView.playLance(unit,target,()=>resolveContact(contact,true),()=>audio.play('ram'));
   }else if(event.kind==='melee'&&actor&&lancerView?.canStrike?.(unit)){
    const reach=claw?Math.min(12,distance*.22):0;
    const contact={x:end.x-heading.x*reach,y:end.y-heading.y*reach+lift(before.units[event.targetId]?.type??unit.type)};
    const transform=actor.getScreenCTM().inverse().multiply(svg.getScreenCTM());
    const target=new DOMPoint(contact.x,contact.y).matrixTransform(transform);
    const victim=before.units[event.targetId];
    if(!enhanced)audio.play('swing');
    if(rush&&victim&&hitResponse(victim,event.damage).type==='defeat')fx.cutin(contact,packaged(attacker));
    await lancerView.playLance(unit,target,()=>impact(event.to,event.damage,Math.atan2(dy,dx)*180/Math.PI,'hit-spark',false,contact),()=>{
     if(!enhanced)return;
     audio.play('swing');
     if(rush){
      audio.play('ram',{gain:.7});
      fx.slash({x:from.x-dx*.38,y:from.y+lift(unit.type)-dy*.38},contact,'#ffd265');
     }
    },index=>{
     if(!enhanced||!sword)return;
     if(index===0){
      audio.play('ram',{gain:.65});
      fx.burst(contact,angle,'#ffd785');
     }else{
      const sign=side==='W'?-1:1;
      audio.play('swing',{gain:.75});
      fx.slash({x:contact.x-sign*17,y:contact.y+21},{x:contact.x+sign*17,y:contact.y-21},'#ac79ff');
     }
    });
   }else if(event.kind==='melee'||event.kind==='bash'){
    const bashing=event.kind==='bash';
    const windup=bashing?6:9;
    if(rush&&before.units[event.targetId]&&hitResponse(before.units[event.targetId],event.damage).type==='defeat')fx.cutin(end,packaged(attacker));
    if(actor)await animate(actor,[{transform:vector(0)},{transform:vector(-windup)}],bashing?110:78);
    audio.play(bashing?'ram':'swing');
    const contactStart=mountedPoint();
    const targetBody={x:end.x,y:end.y+lift(before.units[event.targetId]?.type??unit.type)-7};
    const reach=Math.max(0,Math.min(bashing?46:50,distance*.72,
     (targetBody.x-contactStart.x)*heading.x+(targetBody.y-contactStart.y)*heading.y-windup-3));
    if(actor){
     thrust=el('g',{'data-attack-thrust':event.kind});
     thrust.innerHTML=boosterPlume(unit.type,side,Math.atan2(dy,dx)*180/Math.PI,true);
     actor.prepend(thrust);
     await animate(actor,[{transform:vector(-windup)},{transform:vector(reach)}],bashing?100:80,'cubic-bezier(.5,0,.8,.45)');
    }
    badge?.removeAttribute('visibility');
   thrust?.remove();
    const contact=mountedPoint();
    if(rush)fx.slash(contactStart,targetBody,'#ffd265');
    lancerView?.fire(event.id);
    if(!bashing&&!hero&&!sword)fx.slash({x:contact.x-18,y:contact.y+24},{x:contact.x+18,y:contact.y-24},'#ffba30');
    const cut=bashing?null:pixelEffect(svg,'sword-slash',contact,{angle,scale:1.02*metrics.size,duration:345});
    await Promise.all([
     cut,resolveContact(contact,bashing),
     actor&&animate(actor,[{transform:vector(reach)},{transform:vector(reach),offset:.2},{transform:vector(0)}],320)
    ]);
   }else{
    const muzzle=mountedPoint();
    const localEffect=(name,options)=>pixelEffect(actor||svg,name,actor?mount:muzzle,options);
    if(event.kind==='shot'){
     const rounds=unit.type==='line'?5:unit.type==='sniper'?1:2;
     const rate=unit.type==='line'?78:115;
     const tint=unit.type==='tempest'?'#6fffee':unit.type==='line'?'#ffc66e':'#dca3ff';
     const windup=72;
     lancerView?.prepareFire?.(event.id,windup,rate);
     await pause(windup);
     await Promise.all(Array.from({length:rounds},async(_,i)=>{
      const lastRound=i===rounds-1;
      if(i)await pause(i*rate+(enhanced&&lastRound?38:0));
      lancerView?.fire(event.id);
      const origin=mountedPoint();
      audio.play('shot',{gain:lastRound?1:.65});
      if(enhanced&&lastRound&&unit.type==='line')audio.play('ram',{gain:.46});
      const aim={x:end.x,y:end.y+(enhanced?lift(before.units[event.targetId]?.type??unit.type):-8)+(i-(rounds-1)/2)*2};
      const angle=Math.atan2(aim.y-origin.y,aim.x-origin.x)*180/Math.PI;
      const flash=localEffect('muzzle-pistol',{angle,scale:(lastRound?.84:.58)*metrics.size,duration:rate+45,end:9});
      const recoil=actor&&animate(actor,[{transform:vector(0)},{transform:vector((lastRound?-6:-3)*metrics.recoil),offset:.26},{transform:vector(0)}],rate);
      const carrier=el('g'),tracer=el('g',{transform:`rotate(${angle})`});
      tracer.append(el('path',{d:'M-27,-1 H-17 V-3 H-7 V-5 H4 V-3 H8 V3 H4 V5 H-7 V3 H-17 V1 H-27 Z',fill:tint}));
      tracer.append(el('path',{d:'M-13,-1 H6 V1 H-13 Z',fill:'#fff9dc'}));
      carrier.append(tracer);svg.append(carrier);
      await animate(carrier,[
       {transform:`translate(${origin.x}px,${origin.y}px)`},{transform:`translate(${aim.x}px,${aim.y}px)`}
      ],Math.min(165,55+distance*.22),'linear');
      carrier.remove();
      if(!lastRound)audio.impact('hit',{light:true});
      await Promise.all([flash,recoil,lastRound?impact(event.to,event.damage,angle,'bullet-impact'):
       Promise.all([response?.hit(event.targetId,0,angle,{emphasize:false}),pixelEffect(svg,'hit-spark',aim,{angle,scale:.42*metrics.size,duration:135,end:7})])]);
     }));
    }else{
     const chargeTime=265;
     const tracked=lancerView?.prepareFire?.(event.id,chargeTime);
     host.dataset.stage='charge';
     // A shoulder cannon can pivot while charging. Track the socket for
     // both the charge and the beam, then project hits from the firing pose.
     const followMuzzle=()=>{
      if(!beamCarrier.isConnected)return;
      const p=mountedPoint();beamCarrier.setAttribute('transform',`translate(${p.x-muzzle.x} ${p.y-muzzle.y})`);
      beamFrame=requestAnimationFrame(followMuzzle);
     };
     if(tracked)Object.assign(muzzle,mountedPoint());
     fx.technique('charge',muzzle);
     audio.play('charge',{gain:.55});
     const charge={scale:.92,duration:chargeTime,start:3,end:23};
     if(tracked){
      beamCarrier=el('g');svg.append(beamCarrier);
      followMuzzle();
      await pixelEffect(beamCarrier,'spell-charge',muzzle,charge);
      cancelAnimationFrame(beamFrame);beamCarrier.remove();
     }else await localEffect('spell-charge',charge);
     if(last){
      host.dataset.stage='fire';
      lancerView?.fire(event.id);
      if(tracked)Object.assign(muzzle,mountedPoint());
      if(recoil&&(!enhanced||settings.zoom))cancelKick=startBeamKick(worldRoot,svg,event,before,projection,speed);
      audio.play('beam');
      const [stepX,stepY]=DIRS[event.dir];
      const shift=projection?.iso?projection.ground(stepX,stepY):null;
      const zero=projection?.iso?projection.ground(0,0):null;
      const vx=shift?shift.x-zero.x:stepX,vy=shift?shift.y-zero.y:stepY,d=Math.hypot(vx,vy);
      const beamX=vx/d,beamY=vy/d;
      const angle=Math.atan2(beamY,beamX)*180/Math.PI;
      const project=point=>{
       const length=(point.x-muzzle.x)*beamX+(point.y-muzzle.y)*beamY;
       return {x:muzzle.x+length*beamX,y:muzzle.y+length*beamY};
      };
      const levelEnd=projection?.iso?{x:end.x,y:end.y+projection.lift(last.x,last.y)-projection.lift(event.from.x,event.from.y)}:end;
      const aim=project(levelEnd);
      const length=Math.max(1,Math.hypot(aim.x-muzzle.x,aim.y-muzzle.y));
      const scale=(event.hits.some(hit=>hit.damage>=3)?1.15:.86)*Math.sqrt(metrics.size);
      const flare=localEffect('hit-spark',{angle,scale:.75,duration:210,end:9});
      beamCarrier=el('g');svg.append(beamCarrier);
      const beam=pixelEffect(beamCarrier,'arcane-beam',muzzle,{angle,scale,stretch:length/(168*scale),duration:380,clipBeam:true,fade:true});
      followMuzzle();
      const bodyRecoil=actor&&animate(actor,[{transform:vector(0)},{transform:vector(-4),offset:.22},{transform:vector(0)}],310);
      await pause(75);
      host.dataset.stage='impact';
      const hits=event.hits.map(async hit=>{
       const target=before.units[hit.id];
       if(enhanced)await pause(beamDelay(event.from,target));
       const p=positionOf(target);
       return impact(target,hit.damage,angle,'hit-spark',hit.blocked,project({x:p.x,y:p.y+lift(target.type)}));
      });
      const terrainBlock=event.stop&&event.stop.kind!=='shield';
      if(terrainBlock)audio.impact('blocked',{blocked:true});
      if(terrainBlock||!event.hits.length)hits.push(pixelEffect(svg,'hit-spark',aim,{angle,scale:.75,duration:250}));
      await Promise.all([flare,beam,bodyRecoil,...hits]);
     }
    }
   }
  }finally{
   thrust?.remove();
   cancelAnimationFrame(beamFrame);beamCarrier?.remove();
   if(actor){
    actor.getAnimations().filter(a=>!priorAnimations.has(a)).forEach(a=>a.cancel());
    delete actor.dataset.attackMotion;
   }
   floating.forEach(a=>{if(a.playState==='paused')a.play();});
  }
 }else if(event.kind==='shield'){
  const unit=before.units[event.id],p=positionOf(event.to);
  const actor=actors.querySelector('[data-unit="'+event.id+'"] .unit-shape');
  const mount=lancerView?.mount?.(event.id)??attackMount(unit.type,actor?.querySelector('.mech-sprite')?.dataset.spriteFacing==='left'?'W':'E');
  const body=actor?.getScreenCTM(),world=svg.getScreenCTM();
  const matrix=body&&world?world.inverse().multiply(body):null;
  const center=matrix?{x:matrix.e,y:matrix.f}:{x:p.x,y:p.y+lift(unit.type)};
  const contact=matrix?new DOMPoint(mount.x,mount.y).matrixTransform(matrix):{x:center.x+mount.x,y:center.y+mount.y};
  const side=contact.x<center.x?-1:1;
  fx.technique('guard',contact);
  const brace=actor?.animate([{transform:'translate(0)'},{transform:'translate('+side*4+'px,2px)',offset:.28},{transform:'translate(0)'}],{duration:340/speed,easing:'ease-out'});
  await Promise.all([
   lancerView?.deployGuard?.(unit),brace?.finished.catch(()=>{}),guardWave(svg,center,side,true,animate),
   pixelEffect(svg,'shield-block',contact,{angle:0,stretch:side,scale:.74,duration:310})
  ]);
 }
 const ruins=event.structures?.filter(h=>!h.after);
 if(ruins?.length){
  host.dataset.stage='collapse';
  await Promise.all([onCollapse(ruins,speed),...ruins.map(h=>pixelEffect(svg,'collapse',positionOf(h),{duration:510,scale:.58,fade:true}))]);
 }
 }finally{fx.dispose();for(const a of animations)a.cancel();cancelKick();response?.dispose();host.replaceChildren();delete host.dataset.kind;delete host.dataset.stage;}
}
