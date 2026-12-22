import {icon} from './sprites.mjs';

const unit = {type:'shield',team:'ally',hp:6,facing:'E',spriteSide:'E'};
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const panels = ['original','rig'].map(id => {
 const panel = document.getElementById(id);
 panel.innerHTML = '<div class="zoom"><div class="shadow"></div><div class="body"></div><div class="cue"></div></div>';
 return panel;
});
const [original, rig] = panels.map(panel => panel.querySelector('.body'));

function part(name, draw) {
 const canvas = document.createElement('canvas');
 canvas.width = canvas.height = 32;
 canvas.className = 'part';
 canvas.dataset.part = name;
 const ctx = canvas.getContext('2d');
 const polygon = (color, points) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.closePath();
  ctx.fill();
 };
 const box = (color,x,y,w,h) => {ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
 draw(polygon, box);
 rig.append(canvas);
 return canvas;
}
const dark='#17252e', mid='#687d80', light='#b1c5be', trim='#70e3cf';
part('legs',(p,b)=>{
 p(dark,[[8,19],[21,19],[24,30],[18,30],[16,25],[14,30],[6,30]]);
 p(mid,[[9,20],[15,21],[12,28],[7,28]]);p(light,[[18,21],[21,22],[22,27],[18,27]]);
 b('#44585e',6,29,8,2);b('#44585e',18,29,7,2);
});
const hull=part('hull',(p,b)=>{
 p(dark,[[8,8],[15,5],[23,8],[25,16],[21,23],[11,23],[5,17]]);
 p(light,[[8,9],[15,6],[22,9],[16,12],[7,13]]);
 p(mid,[[7,13],[16,12],[22,9],[23,16],[19,21],[10,21]]);
 p('#3c5056',[[16,12],[22,9],[23,16],[19,21],[15,19]]);
 b(dark,12,3,9,6);b(mid,13,3,7,2);b(trim,16,6,5,1);
});
const shoulder=part('shoulder',(p,b)=>{
 p(dark,[[6,10],[11,9],[14,13],[13,19],[9,21],[5,17]]);
 p(light,[[6,11],[11,10],[13,13],[8,15]]);
 p(mid,[[6,13],[8,15],[13,13],[12,18],[8,19]]);
 b(trim,7,15,2,1);
});
const shield=part('shield',(p,b)=>{
 p(dark,[[22,8],[28,7],[31,10],[30,20],[25,25],[21,21],[20,12]]);
 p(light,[[22,9],[28,8],[30,10],[24,12],[21,12]]);
 p(mid,[[21,12],[24,12],[30,10],[29,20],[25,24],[22,20]]);
 p('#3b595d',[[25,13],[30,10],[29,20],[25,24]]);
 b(trim,24,14,2,5);b('#b8f7dd',24,14,2,1);
});
shield.style.transformOrigin='76% 52%';
shoulder.style.transformOrigin='30% 40%';

const motions = {
 idle:{duration:1500, body:[[0,0],[0,-2],[0,0]], hull:[[0,0],[0,-1],[0,0]], shield:[[0,0],[1,0],[0,0]]},
 bash:{duration:530, body:[[0,0],[-6,1],[15,0],[15,0],[0,0]], hull:[[0,0],[-1,1],[2,0],[2,0],[0,0]], shield:[[0,0],[-2,1],[8,-1],[8,-1],[0,0]]},
 hit:{duration:330, body:[[0,0],[0,0],[-6,1],[2,0],[0,0]], hull:[[0,0],[0,0],[-2,1],[1,0],[0,0]], shield:[[0,0],[0,0],[-4,1],[2,0],[0,0]]}
};
let action='idle', scale=1, frozen=false, animations=[];
function replay() {
 animations.forEach(animation => animation.cancel());
 animations=[];
 const m=motions[action], start=document.timeline.currentTime;
 const sprite = (pose, name) => '<svg class="'+name+'" width="76" height="68" viewBox="-38 -42 76 68" style="position:absolute;left:-38px;top:-60px" aria-hidden="true">'+icon(unit,[],null,'E',pose)+'</svg>';
 original.innerHTML=sprite('boost','rest-pose')+(action==='bash'?sprite('attack','attack-pose'):'');
 const options={duration:m.duration,iterations:action==='idle'?Infinity:1,fill:'both'};
 const held=frozen || reduced.matches;
 function move(node, positions, angles=[]) {
  const frames=positions.map(([x,y],i)=>({transform:`translate(${x}px,${y}px) rotate(${angles[i]||0}deg)`}));
  play(node,frames);
 }
 function play(node,frames){
  const animation=node.animate(frames,options);
  if(held){animation.pause();animation.currentTime=action==='idle'?0:m.duration*.5;}
  else animation.startTime=start;
  animations.push(animation);
 }
 if(action==='bash'){
  const poseFrames = visible => [
   {opacity:1-visible,offset:0,easing:'steps(1,end)'},
   {opacity:visible,offset:.26,easing:'steps(1,end)'},
   {opacity:1-visible,offset:.85},
   {opacity:1-visible,offset:1}
  ];
  play(original.querySelector('.attack-pose'),poseFrames(1));
  play(original.querySelector('.rest-pose'),poseFrames(0));
 }
 for(const panel of panels){
  panel.querySelector('.zoom').style.transform=`scale(${scale})`;
  move(panel.querySelector('.body'),m.body);
  if(action!=='idle')play(panel.querySelector('.cue'),[{opacity:0},{opacity:0,offset:.44},{opacity:.85,offset:.5},{opacity:0,offset:.7},{opacity:0}]);
 }
 move(hull,m.hull);
 move(shoulder,m.hull,action==='bash'?[0,-8,12,12,0]:[]);
 move(shield,m.shield,action==='bash'?[0,-12,14,14,0]:action==='hit'?[0,0,-15,7,0]:[]);
}
function select(attribute, value) {
 document.querySelectorAll(`[data-${attribute}]`).forEach(button => button.setAttribute('aria-pressed',String(button.dataset[attribute]===value)));
}
document.querySelectorAll('[data-action]').forEach(button=>button.addEventListener('click',()=>{
 action=button.dataset.action;
 select('action',action);
 replay();
}));
document.querySelectorAll('[data-scale]').forEach(button=>button.addEventListener('click',()=>{
 scale=Number(button.dataset.scale);
 select('scale',button.dataset.scale);
 panels.forEach(panel=>panel.querySelector('.zoom').style.transform=`scale(${scale})`);
}));
document.getElementById('replay').addEventListener('click',replay);
document.getElementById('pose').addEventListener('click',event=>{
 frozen=!frozen;
 event.currentTarget.setAttribute('aria-pressed',String(frozen));
 replay();
});
reduced.addEventListener('change',replay);
replay();
