import {Euler,Quaternion as Q,Vector3 as V} from '../../../assets/three/three.module.min.js';
import {solveLeg} from './dash.mjs';

const rad=Math.PI/180;
const turn=(x,y=0,z=0)=>new Q().setFromEuler(new Euler(x*rad,y*rad,z*rad,'YXZ'));
const local=(parent,world)=>parent.clone().invert().multiply(world);
const align=(link,x,y,z)=>new Q().setFromUnitVectors(link.clone().normalize(),new V(x,y,z).normalize());

// SD-02 units and degrees. The belt turns against the chest, eyes stay level.
export const stances={
 A:{name:'경계',note:'곧게 선 몸통과 내린 손',pitch:3,twist:3,shift:-1.3,drop:2.6,width:2,step:4,toe:7,elbow:4,hand:5},
 B:{name:'전투 준비',note:'앞발에 체중을 싣고 팔꿈치 굽힘',pitch:9,twist:10,shift:2.1,drop:5.8,width:4,step:8,toe:9,elbow:5,hand:16},
 C:{name:'중장갑',note:'넓은 발 간격과 낮은 골반',pitch:6,twist:4,shift:.5,drop:8,width:8,step:5,toe:14,elbow:4,hand:7},
 D:{name:'출발 준비',note:'기울인 상체와 길게 뻗은 뒷발',pitch:19,twist:11,shift:2.6,drop:9,width:3,step:14,toe:5,elbow:4,hand:14}
};

export function stanceLoad(weapon){
 return weapon==='cannon'||weapon==='twinShields'?1:weapon==='shield'?.72:weapon==='rifle'||weapon==='lance'?.3:0;
}

// Only write to the idle take. Weapon donors can share animation buffers.
export function bakeIdle({nodes,animations},{idle,frame,weapon,rifle,roller}){
 if(!Object.hasOwn(stances,idle))throw Error('미등록 대기 자세');
 const p=stances[idle],clip=animations.find(a=>a.name==='hover');
 const links=Object.fromEntries(nodes.map(n=>[n.name,new V(...n.translation??[])]));
 const input=clip.samplers[0].input,tracks={};
 for(const {target,sampler} of clip.channels){
  if(target.path==='scale')continue;
  const track=clip.samplers[sampler];
  const key=target.path==='translation'?'position':nodes[target.node].name;
  if(key==='position'&&nodes[target.node].name!=='Hull')continue;
  tracks[key]=track.output=track.output.slice();
 }
 if(!tracks.waist){
  const output=new Float32Array(4*input.length);
  for(let i=3;i<output.length;i+=4)output[i]=1;
  const sampler=clip.samplers.push({input,output,interpolation:'LINEAR'})-1;
  clip.channels.push({sampler,target:{node:nodes.findIndex(n=>n.name==='waist'),path:'rotation'}});
  tracks.waist=output;
 }
 const size=frame==='heavy'?1.16:frame==='light'?.92:1;
 const shield=weapon==='shield',gun=weapon==='cannon',twin=weapon==='twinShields';
 const paired=gun||weapon==='rifle'&&rifle==='C';
 const drive=idle==='D',brace=idle==='C';
 const load=stanceLoad(weapon);
 const lead=weapon==='rifle'||weapon==='lance'?-1:1;
 input.forEach((sec,i)=>{
  const read=id=>tracks[id]?new Q().fromArray(tracks[id],4*i).normalize():new Q();
  const write=(id,q)=>{
   const out=tracks[id];
   if(!out)return;
   q.normalize();
   if(i&&q.dot(new Q().fromArray(out,i*4-4))<0)q.set(-q.x,-q.y,-q.z,-q.w);
   q.toArray(out,i*4);
  };
  const phase=2*Math.PI*sec/input.at(-1);
  const flex=Math.sin(phase)*(brace?.66:1),lag=Math.sin(phase-.65);
  const oldRoot=read('Hull'),oldChest=oldRoot.clone().multiply(read('waist'));
  const shift=lead*p.shift+(shield?-2:weapon==='rifle'?1:0)+.35*lag;
  const step=p.step+load*1.5;
  const pelvis=turn(0,-lead*p.twist*.72);
  const chest=turn(p.pitch*(gun?.61:1)+.85*lag,
   lead*p.twist*.65+(shield?-8:gun?-10:0),-shift*.58-(shield?1:0));
  const position=new V(shift*size,-p.drop-1.45*load-.55*flex,(drive?3.4:idle==='B'?1.4:0)-load*2.4+.38*lag);
  if(!roller)position.set(shift*.36,1.55*flex-load,-3);
  position.toArray(tracks.position,i*3);
  write('Hull',pelvis);
  write('waist',local(pelvis,chest));
  write('neck',local(chest,turn(2+p.pitch*.15+.5*flex,2.8*Math.sin(phase-.9),-.35*lag)));
  for(const side of ['L','R']){
   const s=side==='R'?1:-1,front=s*lead;
   const hip='hip'+side,knee='knee'+side,ankle='ankle'+side;
   if(roller){
    // Fix both trucks in world space while the suspension settles.
    const a=links[knee],b=links[ankle],socket=links[hip];
    const target=socket.clone().add(a).add(b);
    target.x+=s*size*(p.width+2*load);
    target.z+=front*step;
    const delta=target.sub(position).sub(socket.clone().applyQuaternion(pelvis));
    const {up,lo}=solveLeg(a,b,delta,s*(p.toe*.021+.035));
    const bend=local(up,lo);
    write(hip,local(pelvis,up));
    write(knee,bend);
    write('kneeGuard'+side,new Q().slerp(bend,.5));
    write(ankle,local(lo,turn(0,s*(p.toe-front*1.5))));
   }else{
    // Retain paired suspended boots and the thrust axis of flight D.
    const upper=oldRoot.clone().multiply(read(hip));
    const next=turn((drive?11:0)-front*p.step*.36,0,s*(p.width-3)*1.4).multiply(upper);
    write(hip,local(pelvis,next));
    if(idle==='C'){
     const bend=({light:2,standard:3,heavy:4})[frame]+.45*lag;
     const flexion=turn(bend,0,0);
     write(knee,read(knee).multiply(flexion));
     const point={light:4,standard:2,heavy:-2}[frame]+.65*lag;
     write(ankle,flexion.invert().multiply(read(ankle)).multiply(turn(point,s*2)));
    }
    write('jetMount'+side,local(next,upper.multiply(read('jetMount'+side))));
   }
   const shoulder='shoulder'+side,elbow='elbow'+side;
   const arm=oldChest.clone().multiply(read(shoulder));
   const free=weapon==='none'||(weapon==='spire'&&s>0)||weapon==='blades'||
    (shield&&s<0)||(!paired&&weapon==='rifle'&&s>0)||(weapon==='lance'&&s>0);
   if(free){
    const stream=drive&&front<0;
    const ready=idle==='B'&&front>0;
    const lift=p.hand+(front>0?1.5:-1)+.85*lag;
    const clearance=(frame==='heavy'?2:0)+(weapon==='blades'?1:0);
    const up=align(links[elbow],s*(p.elbow+(brace?2:0)+clearance),-12,stream?-11:ready?2:-3+front*1.4);
    const fore=align(links['wrist'+side],s*((brace||drive?2:0)+clearance),ready?-6:-14,stream?-5:lift);
    write(shoulder,local(chest,up));
    write(elbow,local(up,fore));
   }else if(shield){
    // Fold the supporting elbow under the plate. Counter-rotate the
    // forearm to keep the shield upright as it comes closer to the ribs.
    const fold=turn(drive?12:idle==='B'?18:27);
    const upper=fold.multiply(arm);
    const fore=turn(drive?-4:0,brace?6:12).multiply(arm).multiply(read(elbow));
    write(shoulder,local(chest,upper));
    write(elbow,local(upper,fore));
   }else if(!paired){
    // Rotate loaded chains as rigid assemblies. Paired arms follow the chest together.
    const bias=weapon==='claws'?turn(1,0,-s*(drive?13:19)):twin?turn(4,s*8,0):turn(0);
    write(shoulder,local(chest,bias.multiply(arm)));
   }
  }
 });
}
