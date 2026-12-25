// Neutral GLB space. +Y is up, +Z forward. L/R denote screen sides from the front.
export const parents={waist:null,neck:'waist',crown:'neck',crest:'neck'};
for(const side of ['L','R']){
 for(const chain of ['waist shoulder elbow wrist grip','waist booster packTop','hip knee ankle toe','hip jetMount nozzle']){
  let parent=null;
  for(const part of chain.split(' ')){
   const key=part==='waist'?part:part+side;
   parents[key]=parent;parent=key;
  }
 }
}

export const bodyDefaults={shoulders:1,torso:1,arms:1,legs:1,pelvis:1,head:1,pack:1};
// Scale local links, never the skin or camera. The sole plane stays at Y=0.
export function proportions(points,options={}){
 const p={...bodyDefaults,...options},out={};
 for(const [k,n] of Object.entries(p))if(!Object.hasOwn(bodyDefaults,k)||!Number.isFinite(n)||n<=0)throw Error('Invalid ratio '+k);
 for(const [key,parent] of Object.entries(parents)){
  const [x,y,z]=points[key];
  if(!parent){
   out[key]=[x*p.pelvis,key==='waist'?points.hipL[1]*p.legs+(y-points.hipL[1])*p.torso:y*p.legs,z];
   continue;
  }
  const scale=/^shoulder/.test(key)?[p.shoulders,p.torso,p.torso]:
   Array(3).fill(/^neck/.test(key)?p.torso:/^(crest|crown)/.test(key)?p.head:
    /^(elbow|wrist|grip)/.test(key)?p.arms:/^(booster|packTop)/.test(key)?p.pack:p.legs);
  out[key]=points[key].map((v,i)=>out[parent][i]+(v-points[parent][i])*scale[i]);
 }
 return out;
}

export const fieldFrame={size:200,span:364,centerY:58,lines:{outer:1,inner:1}};
export const commonClips={
 hover:{label:'부유',duration:2.4,peak:.25},
 boost:{label:'가속 · 감속',duration:2.2,peak:.41},
 hit:{label:'피격 · 반동',duration:1.5,peak:.28},
 down:{label:'격파',duration:2.4,peak:.56}
};
export function clipSet(special){
 const {hover,boost,hit,down}=commonClips;
 for(const key in special)if(Object.hasOwn(commonClips,key))throw Error('Reserved clip '+key);
 return {hover,boost,...special,hit,down};
}

export function flightPose(root,hover=true){
 // Pitch around the pelvis without changing the authored rest transforms.
 const body=root.getObjectByName('waist').parent;
 const pivot=+root.getObjectByName('hipL').position.y.toFixed(2);
 const pitch=hover ? .135 : 0;
 body.rotation.x=pitch;
 body.position.set(0,pivot*(1-Math.cos(pitch)),-pivot*Math.sin(pitch));
 for(const sign of [-1,1]){
  const side=sign<0?'L':'R';
  const set=(name,x,z=0)=>root.getObjectByName(name+side).rotation.set(hover?x:0,0,hover?z:0);
  set('hip',sign<0 ? -.31 : -.2,sign*.155);
  set('knee',sign<0 ? .94 : .88);
  set('ankle',.04);
  set('jetMount',sign<0 ? .18 : .46,sign<0 ? -.05 : -.54);
  set('booster',.16,-sign*.09);
  set('shoulder',sign<0 ? -.15 : -.08,sign*.084);
  set('elbow',-.26);
  set('wrist',sign<0 ? .41 : .34,-sign*.084);
 }
}
