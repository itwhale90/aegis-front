import {AnimationMixer,CylinderGeometry,Group,MathUtils,Mesh,MeshBasicMaterial,Vector3} from '../../assets/three/three.module.min.js';
import {bladeTravel} from './weapons/beam-blades.mjs';

const smooth=MathUtils.smoothstep;
const pulse=(s,a,b,c,d)=>smooth(s,a,b)*(1-smooth(s,c,d));
const point=(edge,z)=>edge.localToWorld(new Vector3(0,0,z));

// Sample the actual GLB once, before the preview mixer takes ownership.
// Only the passing arm makes a cut. Scrubbing retains the exact contact point.
function trace(scene,animation,edge,hit){
 const mixer=new AnimationMixer(scene);
 mixer.clipAction(animation).play();
 const samples=[];
 for(let f=-18;f<=12;f++){
  const at=hit+f/120;
  mixer.setTime(at);
  samples.push({at,root:point(edge,0),tip:point(edge,38)});
 }
 const {root,tip}=samples[18];
 mixer.stopAllAction();
 mixer.uncacheRoot(scene);
 return {samples,contact:root.clone().lerp(tip,.8)};
}

// Built after GLB loading, with its own tones independent of the mech's paint.
const postPalette={
 postIron:[0x202333,0x31364b,0x484f68,0x626981,0x8993a9],
 postBand:[0xad4318,0xdc591a,0xf6802c,0xff993b,0xffb659]
};
function sparringPost(scene,contact){
 const stand=new Group(),cap=new Group();
 scene.add(stand);stand.add(cap);
 const y=contact.y;
 function section(parent,r,base,top,tone='postIron',cut=false){
  const shape=new CylinderGeometry(r,r,top-base,12).toNonIndexed();
  shape.translate(0,(top+base)/2,0);
  // Shear only the mating faces. The two halves meet without a seam until release.
  const p=shape.attributes.position;
  if(cut)for(let i=0;i<p.count;i++){
   if(Math.abs(p.getY(i))<3)p.setY(i,p.getY(i)+.37*p.getZ(i)+.16*p.getX(i));
  }
  shape.computeVertexNormals();
  const part=new Mesh(shape,new MeshBasicMaterial());
  part.userData={targetTone:tone,previewEffect:true};
  parent.add(part);
  return part;
 }
 section(stand,17,-y,5-y);
 section(stand,13,5-y,12-y);
 section(stand,11,12-y,0,'postIron',true);
 section(cap,11,0,17,'postIron',true);
 section(cap,11.3,17,21,'postBand');
 section(cap,11,21,26);
 const seam=section(stand,11.25,-1.8,.25,'plasma',true);
 stand.visible=false;
 let layer;
 function paint(canvas,render,z,age,opacity){
  stand.visible=opacity>0;
  stand.position.copy(contact);stand.position.z+=z;
  seam.visible=age>=0;
  const slide=Math.max(0,age);
  cap.position.set(4*slide,119*slide-380*slide**2,78*slide);
  cap.rotation.x=slide*3.6;
  const ctx=canvas.getContext('2d');
  if(opacity===0||opacity===1)return render(ctx);
  // Ink is opaque. Blend two depth-tested frames only during the loop fade.
  layer??=document.createElement('canvas');
  if(layer.width!==canvas.width||layer.height!==canvas.height){
   layer.width=canvas.width;layer.height=canvas.height;
  }
  render(layer.getContext('2d'));
  stand.visible=false;
  render(ctx);
  ctx.save();
  ctx.globalCompositeOperation='destination-in';ctx.globalAlpha=1-opacity;
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.globalCompositeOperation='lighter';ctx.globalAlpha=opacity;ctx.drawImage(layer,0,0);
  ctx.restore();
 }
 return paint;
}

function glow(ctx,x,y,r,color,alpha){
 const bloom=ctx.createRadialGradient(x,y,0,x,y,r);
 bloom.addColorStop(0,'#ffffff');
 bloom.addColorStop(.26,color+'cc');
 bloom.addColorStop(1,color+'00');
 ctx.globalAlpha=alpha;ctx.fillStyle=bloom;
 ctx.fillRect(x-r,y-r,r*2,r*2);
}

function flash(ctx,x,y,age,color,angle){
 const u=Math.max(0,age)/.16,force=1-u;
 ctx.save();
 ctx.translate(x,y);ctx.rotate(angle);
 glow(ctx,0,0,17*force,color,force);
 for(const [width,tint] of [[3.4,color],[1.4,'#eaffff']]){
  const length=15+16*force;
  ctx.globalAlpha=force;
  ctx.fillStyle=tint;
  ctx.beginPath();ctx.moveTo(-length,0);ctx.lineTo(0,-width*force);
  ctx.lineTo(length,0);ctx.lineTo(0,width*force);ctx.fill();
 }
 for(let i=0;i<10;i++){
  ctx.rotate(2.4);
  const r=(4+u*(16+i%5*4)),length=(i%3?7:14)*force;
  ctx.globalAlpha=force;
  ctx.fillStyle=i%3?'#ffbd52':'#fffde3';
  ctx.beginPath();
  ctx.moveTo(r-length,0);
  ctx.lineTo(r,force);
  ctx.lineTo(r+length*.5,0);
  ctx.lineTo(r,-force);
  ctx.fill();
 }
 ctx.restore();
}

// Keep the solid, depth-tested blade on top. The tip and the moving
// emitter delimit the ribbon, including any scale baked into the wrist.
function ribbon(ctx,path,color,opacity){
 ctx.save();
 ctx.globalCompositeOperation='destination-over';
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],strength=opacity*b.weight;
  ctx.fillStyle=color;
  ctx.globalAlpha=.38*strength;
  ctx.beginPath();
  ctx.moveTo(...a.tip);ctx.lineTo(...b.tip);
  ctx.lineTo(...b.root);ctx.lineTo(...a.root);
  ctx.fill();
  ctx.globalAlpha=strength;
  ctx.strokeStyle=color;ctx.lineWidth=2.1;
  ctx.beginPath();ctx.moveTo(...a.tip);ctx.lineTo(...b.tip);ctx.stroke();
 }
 ctx.restore();
}

export function bladeSweep(scene,clip,animation){
 const edges=['edgeR','edgeL'].map(id=>scene.getObjectByName(id));
 if(!animation||!edges.every(Boolean))return;
 scene.traverse(o=>{
  if(o.isMesh&&['plasma','filament'].includes(o.material.name))o.userData.targetTone=o.material.name;
 });
 const edge=scene.getObjectByName('edge'+clip.side);
 const hit=clip.cuts[0]*clip.duration,release=clip.release*clip.duration;
 const {samples,contact}=trace(scene,animation,edge,hit);
 const post=sparringPost(scene,contact);
 const wheel=scene.getObjectByName('rollerDriveL');
 const jets=['L','R'].map(s=>scene.getObjectByName('vernier'+s)??scene.getObjectByName('nozzle'+s)).filter(Boolean);
 const distance=(t,scale)=>bladeTravel(t)*scale;
 const unit=()=>wheel?wheel.getWorldPosition(new Vector3()).y/6:1;
 function paint(canvas,render,t){
  const s=t*clip.duration,scale=unit();
  post(canvas,render,distance(clip.cuts[0],scale)-distance(t,scale),s-release,pulse(s,0,.09,.88,1.04));
 }
 const surge=t=>{
  const s=t*clip.duration;
  return -21*pulse(s,0,.15,.31,.57)+37*pulse(s,.39,.82,.92,1.36);
 };
 function draw(canvas,camera,t,full){
  const s=t*clip.duration,color=clip.beam;
  if(s<.07||s>1.29)return;
  const ctx=canvas.getContext('2d'),span=camera.right-camera.left;
  const scale=unit();
  const position=distance(t,scale);
  function project(v,at=s){
   const p=v.clone();
   p.z+=distance(at/clip.duration,scale)-position;
   p.project(camera);
   return [(1+p.x)*span/2,(1-p.y)*span/2];
  }
  ctx.save();
  ctx.scale(canvas.width/span,canvas.height/span);
  const thrust=pulse(s,.30,.37,.745,.89);
  if(thrust)for(const jet of jets){
   const [x,y]=project(jet.getWorldPosition(new Vector3()));
   const [u,v]=project(jet.localToWorld(new Vector3(0,-30,0)));
   ctx.save();ctx.globalCompositeOperation='destination-over';
   ctx.translate(x,y);ctx.rotate(Math.atan2(v-y,u-x));
   const length=Math.hypot(u-x,v-y)*(.93+.07*Math.sin(s*95));
   for(const [width,reach,tint] of [[1.7,.74,'#d7ffff'],[3.8,1,'#20caff']]){
    ctx.fillStyle=tint;ctx.globalAlpha=.86*thrust;
    ctx.beginPath();ctx.moveTo(0,-width);ctx.lineTo(length*reach,0);
    ctx.lineTo(0,width);ctx.fill();
   }
   glow(ctx,0,0,14,'#10cfff',thrust);
   ctx.restore();
  }
  const age=s-hit;
  if(age>=-.15&&age<.2){
   const strip=samples.filter(p=>p.at<s&&s-p.at<.1);
   if(age<.1)strip.push({at:s,root:point(edge,0),tip:point(edge,38)});
   ribbon(ctx,strip.map(({root,tip,at})=>({
    root:project(root,at),tip:project(tip,at),weight:1-(s-at)/.1
   })),color,pulse(age,-.15,-.06,.06,.20));
  }
  for(const [i,edge] of edges.entries()){
   const charge=pulse(s,.12,.21,.235,.31);
   const power=pulse(s,.23,.30,1.01,1.105);
   const [x,y]=project(point(edge,0));
   glow(ctx,x,y,5+7*charge,color,.88*charge+.24*power);
   if(charge){
    ctx.save();ctx.translate(x,y);ctx.rotate(s*8*(i?1:-1));
    ctx.globalAlpha=charge;ctx.fillStyle='#deffff';
    for(let k=0;k<6;k++){
     ctx.rotate(Math.PI/3);
     ctx.fillRect(15-11*charge,-.5,2+4*charge,1);
    }
    ctx.restore();
   }
   if(power)glow(ctx,...project(point(edge,38)),7,color,.48*power);
  }
  const [cx,cy]=project(contact,hit);
  // A narrow glint follows the blade at contact. The post opens once,
  // farther back in the lane, while the chassis is still at full speed.
  const glint=pulse(age,-.018,0,.02,.07);
  if(full&&glint){
   const [x,y]=project(contact.clone().add(new Vector3(0,0,16)),hit);
   ctx.save();ctx.translate(cx,cy);ctx.rotate(Math.atan2(y-cy,x-cx));
   glow(ctx,0,0,10,'#ff982c',glint);
   ctx.globalAlpha=glint;ctx.fillStyle=color;ctx.fillRect(-15,-1.8,30,3.6);
   ctx.fillStyle='#fff';ctx.fillRect(-14,-.65,28,1.3);
   ctx.restore();
  }
  if(full&&s>=release&&s<release+.16){
   const dir=new Vector3(1,0,0).transformDirection(camera.matrixWorld);
   dir.y=.37*dir.z+.16*dir.x;
   const [x,y]=project(contact.clone().add(dir),hit);
   flash(ctx,cx,cy,s-release,color,Math.atan2(y-cy,x-cx));
  }
  ctx.restore();
 }
 return {surge,draw,distance,paint,postPalette};
}
