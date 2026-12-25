const rigUrl=new URL('../../assets/aegis-rig/rig.json',import.meta.url);
const rig=await (await fetch(rigUrl)).json();
async function load(url){
 const image=new Image();
 image.src=new URL(url,rigUrl).href;
 await image.decode();
 return image;
}
const fixed=await Promise.all([
 load('../aegis-classic/legs.png'),load('../aegis-classic/torso.png'),load('../aegis-classic/left-arm.png')
]);
const assets=Object.fromEntries(await Promise.all(
 Object.entries({...rig.arms,...rig.weapons}).map(async ([id,part])=>[id,await load(part.asset)])
));
const cases=[['방패 팔','guard','shield'],['사격 팔 · 단총열','shoot','compact'],['사격 팔 · 장총열','shoot','long']];
const cards=cases.map(([label,arm,weapon])=>{
 const article=document.createElement('article');
 const heading=document.createElement('h2');
 heading.textContent=label;
 const canvas=document.createElement('canvas');
 [canvas.width,canvas.height]=rig.frame;
 canvas.setAttribute('role','img');
 canvas.setAttribute('aria-label',label+' 조립 자세');
 article.append(heading,canvas);
 document.getElementById('rigs').append(article);
 return {canvas,arm,weapon};
});
const poses={
 idle:{shoot:.26,guard:0},
 aim:{shoot:-.075,guard:.035},
 recoil:{shoot:-.22,guard:.065}
};
function drawPart(context,asset,at,scale,pivot=[0,0]){
 context.drawImage(asset,at[0]-pivot[0]*scale,at[1]-pivot[1]*scale,asset.width*scale,asset.height*scale);
}
function point(context,coordinates,color){
 context.beginPath();
 context.arc(...coordinates,7,0,Math.PI*2);
 context.fillStyle=color;
 context.fill();
 context.lineWidth=2;
 context.strokeStyle='#13212d';
 context.stroke();
}
let showJoints=true;
function render(pose,flash=0){
 for(const {canvas,arm:armId,weapon:weaponId} of cards){
  const ctx=canvas.getContext('2d');
  const arm=rig.arms[armId],weapon=rig.weapons[weaponId];
  const rotation=pose[armId];
  const hand=[(arm.grip[0]-arm.pivot[0])*arm.scale,(arm.grip[1]-arm.pivot[1])*arm.scale];
  const muzzle=weapon.muzzle?.map((value,axis)=>hand[axis]+(value-weapon.grip[axis])*weapon.scale);
  ctx.imageSmoothingEnabled=false;
  ctx.fillStyle='#182a36';
  ctx.fillRect(0,0,...rig.frame);
  ctx.fillStyle='#101d28';
  ctx.beginPath();
  ctx.ellipse(305,560,132,11,0,0,Math.PI*2);
  ctx.fill();
  drawPart(ctx,fixed[0],[168,300],258/455);
  ctx.save();
  ctx.translate(...rig.shoulder);
  ctx.rotate(rotation);
  if(arm.wristCut){
   ctx.beginPath();
   arm.wristCut.forEach(([x,y],i)=>{
    const point=[(x-arm.pivot[0])*arm.scale,(y-arm.pivot[1])*arm.scale];
    if(i)ctx.lineTo(...point);else ctx.moveTo(...point);
   });
   ctx.closePath();
   ctx.clip();
  }
  drawPart(ctx,assets[armId],[0,0],arm.scale,arm.pivot);
  ctx.restore();
  drawPart(ctx,fixed[1],[192,132],222/344);
  drawPart(ctx,fixed[2],[72,60],210/343);
  ctx.save();
  ctx.translate(...rig.shoulder);
  ctx.rotate(rotation);
  drawPart(ctx,assets[weaponId],hand,weapon.scale,weapon.grip);
  if(muzzle&&flash){
   ctx.globalAlpha=flash;
   ctx.fillStyle='#ffe2a2';
   ctx.fillRect(muzzle[0],muzzle[1]-4,19,8);
   ctx.globalAlpha=1;
  }
  if(showJoints){
   point(ctx,[0,0],'#ffd587');
   point(ctx,hand,'#82ffdb');
   if(muzzle)point(ctx,muzzle,'#ff9b9b');
  }
  ctx.restore();
 }
}
let selected='idle',frame=null;
function select(id){
 selected=id;
 document.querySelectorAll('[data-pose]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.pose===id)));
 render(poses[id],id==='recoil'?1:0);
}
document.querySelectorAll('[data-pose]').forEach(button=>button.addEventListener('click',()=>{
 cancelAnimationFrame(frame);
 select(button.dataset.pose);
}));
document.getElementById('joints').addEventListener('click',event=>{
 cancelAnimationFrame(frame);
 showJoints=!showJoints;
 event.currentTarget.setAttribute('aria-pressed',String(showJoints));
 document.getElementById('mount-legend').hidden=!showJoints;
 select(selected);
});
document.getElementById('replay').addEventListener('click',()=>{
 cancelAnimationFrame(frame);
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){select('recoil');return;}
 const start=performance.now();
 const keys=[{at:0,pose:'idle'},{at:310,pose:'aim'},{at:480,pose:'aim'},{at:530,pose:'recoil'},{at:720,pose:'aim'},{at:1050,pose:'idle'}];
 function tick(now){
  const elapsed=now-start;
  const index=keys.findIndex(key=>key.at>elapsed);
  if(index<0){select('idle');return;}
  const a=keys[index-1],b=keys[index],t=(elapsed-a.at)/(b.at-a.at);
  const pose=Object.fromEntries(['guard','shoot'].map(id=>[id,poses[a.pose][id]+(poses[b.pose][id]-poses[a.pose][id])*t]));
  render(pose,elapsed>=500&&elapsed<555?1:0);
  frame=requestAnimationFrame(tick);
 }
 frame=requestAnimationFrame(tick);
});
select('idle');
