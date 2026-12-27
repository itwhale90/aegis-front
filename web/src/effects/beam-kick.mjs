import {DIRS,CLASSES} from '../../../core/battle/data.mjs';
import {beamDamage} from '../../../core/battle/rules.mjs';
const active=new WeakMap();
export function beamKickPlan(event,before,{reducedMotion=false,scale=1,projection}={}){
 const u=before.units[event.id],dir=DIRS[event.dir];
 if(reducedMotion||event.kind!=='beam'||!dir||u?.type!=='cannon'||beamDamage(u)!==CLASSES.cannon.damage)return null;
 const size=2.4/(Number.isFinite(scale)&&scale>0?scale:1);
 const origin=projection?.ground(0,0),aim=projection?.ground(...dir);
 const [dx,dy]=projection?.iso?[aim.x-origin.x,aim.y-origin.y]:dir;
 const length=Math.hypot(dx,dy);
 return {duration:80,frames:[[0,0],[.2,1],[.55,-.23],[1,0]].map(([offset,amount])=>({offset,x:dx/length*size*amount||0,y:dy/length*size*amount||0}))};
}
export function stopBeamKick(root){if(root)active.get(root)?.();}
export function startBeamKick(root,effectWorld,event,before,projection,speed=1){
 if(!root)return ()=>{};
 stopBeamKick(root);
 const doc=root.ownerDocument,win=doc.defaultView,media=win.matchMedia('(prefers-reduced-motion: reduce)');
 const scale=root.getBoundingClientRect().width/root.viewBox.baseVal.width;
 const plan=beamKickPlan(event,before,{reducedMotion:media.matches,scale,projection}),world=root.querySelector('.board-world');
 if(!plan||!world)return ()=>{};
 const animations=[],origin=doc.timeline.currentTime;let ended=false;
 const cancel=()=>{
  if(ended)return;ended=true;animations.forEach(a=>a.cancel());
  media.removeEventListener('change',onMotion);doc.removeEventListener('visibilitychange',onVisibility);win.removeEventListener('blur',cancel);
  if(active.get(root)===cancel){active.delete(root);delete root.dataset.beamKick;}
 };
 const onMotion=()=>{if(media.matches)cancel();},onVisibility=()=>{if(doc.hidden)cancel();};
 active.set(root,cancel);root.dataset.beamKick=event.dir;
 for(const [nodes,sign] of [[[world,effectWorld].filter(Boolean),1],[[...world.querySelectorAll('.world-fixed')],-1]]){
  for(const node of nodes){
   const frames=plan.frames.map(({x,y,offset})=>({transform:`translate(${x*sign}px,${y*sign}px)`,offset}));
   const animation=node.animate(frames,{duration:plan.duration/speed,easing:'linear'});if(origin!==null)animation.startTime=origin;animations.push(animation);
  }
 }
 media.addEventListener('change',onMotion);doc.addEventListener('visibilitychange',onVisibility);win.addEventListener('blur',cancel);
 Promise.all(animations.map(a=>a.finished.catch(()=>{}))).then(cancel);
 return cancel;
}
