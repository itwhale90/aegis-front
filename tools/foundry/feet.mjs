import {plate} from '../../production/parts/kits/plate.mjs';

const old=/^(37-flint|38-crag|39-swift|40-spire|spire)@/;
export function footChoices(list,current){
 return list.flatMap(o=>!old.test(o.id)?[o]:o.id===current?[{...o,label:o.label+' · 이전 설계'}]:[]);
}

export function fitFeet(parts,key,frame){
 if(old.test(key)||key.includes('@RD'))return parts;
 const strength={light:.32,standard:.25,heavy:.16}[frame];
 const result=parts.slice();
 for(const side of ['L','R']){
  const parent='ankle'+side;
  const items=parts.filter(p=>p.parent===parent);
  if(!items.length)continue;
  let reach=0,floor=0;
  for(const p of items)for(let i=0;i<p.positions.length;i+=3){
   reach=Math.max(reach,p.positions[i+2]);
   floor=Math.min(floor,p.positions[i+1]);
  }
  if(!reach)continue;
  if(key==='heron-d@D06'){
   // Preserve the approved D06 panels. Lap the toe over the original sole.
   const boot=items.find(p=>/^Boot(\.\d+)?$/.test(p.name));
   if(!boot)continue;
   const w={light:2.4,standard:2.85,heavy:3.7}[frame];
   const face=[[-1,.67],[1,.67],[.92,.95],[.35,1.15],[-.35,1.15],[-.92,.95]];
   result.push({...boot,name:'Boot_Prow_'+side,...plate(face.map(([x,t])=>[x*w,floor*(.19+.46*t),reach*t]),[0,floor*.26,0],.12)});
   continue;
  }
  // Sweep the forefoot only. Keep the sole plane and ankle socket fixed.
  for(const p of items){
   const positions=p.positions.slice(),normals=p.normals.slice();
   for(let i=0;i<positions.length;i+=3){
    const t=(positions[i+2]/reach-.32)/.68;
    if(t<=0)continue;
    const x=positions[i],y=positions[i+1]-floor,k=strength*t*t,dk=2*strength*t/(.68*reach);
    positions[i]*=1-k;positions[i+1]=floor+y*(1-.57*k);positions[i+2]+=reach*.25*k;
    const nx=normals[i]/(1-k),ny=normals[i+1]/(1-.57*k);
    const nz=(normals[i+2]+dk*(x*nx+.57*y*ny))/(1+reach*.25*dk);
    const len=Math.hypot(nx,ny,nz)||1;
    normals[i]=nx/len;normals[i+1]=ny/len;normals[i+2]=nz/len;
   }
   result[result.indexOf(p)]={...p,positions,normals};
  }
 }
 return result;
}
