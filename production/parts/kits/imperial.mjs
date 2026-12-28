import {plate} from './plate.mjs';

export const legion=[
 ['A','전열형','standard','rifle'],
 ['B','기동형','light','blades'],
 ['F','방패형','heavy','shield']
].map(([id,role,frame,weapon])=>({id,role,frame,weapon,key:'heron-d@Imperial'+id}));

// Local D06 anchor coordinates, before frame fitting. Retain neck and ear mechanisms.
export function imperialKits(heron,compact=false){
 const src=heron.modules;
 return legion.map(({id,key,role})=>{
  const guard=id==='F',fast=id==='B';
  const head=src.head.filter(p=>! /^(MonoEye|Optic|Sensor|UnderLens|Brow)/.test(p.name));
  const chest=src.chest.filter(p=>!/^Intake/.test(p.name));
  const back=[...src.back];
  const modules={head,chest,back};
  function panel(list,name,tone,outline,z,depth,slope=0,bevel=.13){
   const template=list[0];
   list.push({...template,name,tone,sourceTone:tone,
    ...plate(outline.map(([x,y])=>[x,y,z+y*slope]),[0,0,depth],bevel)});
  }
  function block(list,name,tone,x,y,z,w,h,d,cut=.16,slope=0){
   const a=w/2,b=h/2,k=Math.min(w,h)*cut;
   panel(list,name,tone,[[-a+k,-b],[a-k,-b],[a,-b+k],[a,b-k],[a-k,b],[-a+k,b],[-a,b-k],[-a,-b+k]].map(([u,v])=>[x+u,y+v]),z-y*slope,d,slope);
  }
  if(compact){
   // Keep the D06 neck pivot, recess the new helmet into the collar.
   const helmet=src.head.filter(p=>/^Neck/.test(p.name));
   block(helmet,'VK_Shell','joint',0,6.4,4.8,7.6,5.4,10,.24);
   panel(helmet,'VK_Brow','ivory',[[-4,7.45],[4,7.45],[3.6,8.9],[2,10.1],[-2,10.1],[-3.6,8.9]],10,10,-.46);
   block(helmet,'VK_Optic','mask',0,6.55,6.5,7.6,2.45,3);
   block(helmet,'VK_Slit','ion',0,6.62,6.75,6.15,.86,.42);
   block(helmet,'VK_Chin','steel',0,4.8,6,5.4,1.65,4,.28,.32);
   // Recessed rear sensor, cheek rails and an inset along each temple.
   block(helmet,'VK_Nape','mask',0,6.7,-5.15,5,1.85,.45);
   block(helmet,'VK_Link','ion',0,6.7,-5.58,2.7,.51,.16,.08);
   for(const side of [-1,1]){
    block(helmet,'VK_Ear','steel',side*3.78,6.24,2.9,.86,3.26,6.92,.26);
    block(helmet,'VK_Vent','mask',side*4.2,6.26,1.95,.18,1.12,4.93,.06);
    block(helmet,'VK_Guard','steel',side*3.15,5.17,6.18,1.22,1.43,3.81,.32);
   }
   const compactModules={head:helmet};
   for(const s of [-1,1]){
    const side=s<0?'L':'R',arm='shoulder'+side;
    const cap=compactModules[arm]=src[arm].filter(p=>!p.name.startsWith('Cap_Slot')).map(p=>
     /^(Cap$|Badge_Enamel)/.test(p.name)?{...p,tone:'steel'}:p);
    // Integral flank for direct paint. The detachable plate uses the hinge instead.
    cap.push({...cap[0],name:'VK_Flank'+side,tone:'steel',sourceTone:'steel',
     ...plate([[-7,9],[5,9],[7,6],[7,0],[4,guard?-6:-3],[-6,-2],[-7,2]].map(([z,y])=>[s*7.5,y,z]),[s*2,0,0],.1)});
    const h=guard?14:fast?10:12;
    const shell=(name,tone,points,z,d)=>panel(cap,'VK_'+name+side,tone,points.map(([x,y])=>[s*x,y]),z,d);
    shell('Mantle','ivory',[[-8,4],[-6,h-2],[-3,h],[4,h],[7,6],[6,1],[-5,1]],9.2,16);
    shell('Lip',guard?'crimson':'steel',[[-6,2],[6,2],[7,0],[5,guard?-5:-1],[-4,guard?-4:-1]],9.45,12);
    if(fast)shell('Fin','crimson',[[-5,9],[5,9],[6,12],[-3,11]],1,16);
    for(let i=0;i<(guard?3:2);i++){
     const x=-3+i*3;
     shell('Louvre'+i,'mask',[[x,4],[x+1.55,4],[x+2.5,7],[x+1,7]],9.6,.65);
    }
   }
   return {...heron,key:key+'-V2',name:'발테르 II '+id+' · '+role,modules:compactModules,plate:fast?'A':'B'};
  }
  const nose=fast?11:8.5;
  panel(head,'V_Crown','ivory',[[-5,8],[5,8],[4.7,9.6],[2.8,11.8],[-3,11.8],[-5,10]],nose+3,14,-.31);
  block(head,'V_Visor','mask',0,6.55,nose,9.8,3.6,5);
  block(head,'V_Redline','ion',0,6.65,nose+.32,8.4,1.32,.48);
  block(head,'V_Jaw','steel',0,4.15,nose-.5,6.6,2.25,4,.24,.22);
  const w=guard?9:fast?5:7;
  panel(chest,'V_Carapace','ivory',[[-w,18],[w,18],[w+1,15],[w-2,8],[2-w,8],[-w-1,15]],13,6,.24);
  block(chest,'V_Latch','steel',0,17,17.6,7,2.4,2);
  for(const s of [-1,1]){
   const side=s<0?'L':'R',arm='shoulder'+side;
   const cap=modules[arm]=src[arm].map(p=>/^(Cap\b|Badge_Enamel)/.test(p.name)?{...p,tone:'ivory'}:p);
   block(cap,'V_Pauldron'+side,'ivory',0,7,9,14,8,14,.22);
   block(cap,'V_Slit'+side,'mask',0,5.5,9.35,8,1.1,.7);
   if(guard)block(cap,'V_Skirt'+side,'crimson',0,-.7,9,15,4,14);
   if(guard)block(chest,'V_Gorget'+side,'steel',s*10,21,12,6,11,16,.23);
   if(fast){
    const first=back.length;
    const pod=[[6,15],[15,15],[17,18],[16,24],[13,26],[7,24]].map(([x,y])=>[s*x,y]);
    panel(back,'Pack_V_Turbine'+side,'steel',pod,-7,24);
    panel(back,'Pack_V_Exhaust'+side,'crimson',pod.map(([x,y])=>[x+s*2,y+5]),-25,15,-.25);
    for(let j=0;j<2;j++)block(back,'Pack_V_Cell'+side+j,'ion',s*11.7,21+j*2,-6.6,6,1,.65);
    // Lift the exhausts around the pack sockets.
    for(const p of back.slice(first)){
     for(const a of [p.positions,p.normals]){
      const point=a===p.positions;
      for(let i=0;i<a.length;i+=3){
       const y=a[i+1]-(point?19:0),z=a[i+2]+(point?10:0);
       a[i+1]=(point?19:0)+.96*y-.28*z;
       a[i+2]=(point?-10:0)+.28*y+.96*z;
      }
     }
    }
   }
  }
  if(guard)panel(chest,'V_Bastion','crimson',[[-6,15],[6,15],[4,-1],[-4,-1]],16,5,.17);
  for(let i=0;i<3;i++)block(chest,'V_Vent'+i,'mask',0,13-i*2,(guard?16.4:13.4)+(13-i*2)*(guard?.17:.24),guard?7:6,1.12,1);
  return {...heron,key,name:'발테르 '+id+' · '+role,modules,plate:'B'};
 });
}
