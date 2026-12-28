import {plate} from '../../production/parts/kits/plate.mjs';
import {Matrix3,Vector3} from '../../assets/three/three.module.min.js';

const archived=/^(37-flint|38-crag|39-swift|40-spire)@/;
export function waistChoices(list,current){
 return list.flatMap(item=>!archived.test(item.id)?[item]:
  current===item.id?[{...item,label:item.label+' · 이전 설계'}]:[]);
}

// Belt_ keeps hip-mounted panels in the waist selection and paint channel.
// The abdomen turns with waist, the buckle stays on Hull, skirt halves follow hipL/R.
export function fitWaist(items,key,frame,links,transform){
 if(archived.test(key))return items;
 const [w,h,d]=({light:[.89,.85,.92],standard:[1,1,1],heavy:[1.31,1.1,1.16]})[frame];
 const heron=key==='heron-d@D06',large=key.startsWith('rampart@');
 const ownSkirt=items.some(p=>p.parent==='hipL')||large||key.startsWith('regulus@');
 const result=[];
 for(const part of items){
  // The light stock spur used to project further aft than the entire pelvis.
  if(part.name.startsWith('Belt_Spur')&&frame==='light'){
   result.push(...transform([part],new Matrix3().set(.78,0,0,0,.78,0,0,0,.68),new Vector3(0,.6,0)));
  }else result.push(part);
 }
 const template=items.find(p=>p.parent==='Hull');
 function panel(parent,label,tone,outline,depth){
  result.push({...template,parent,name:'Belt_'+label,tone,sourceTone:tone,...plate(outline,depth,.105)});
 }
 const [,,z]=links.waist;
 const rise=links.waist[1]-links.hipL[1];
 // Short overlapping leaves give the turning torso a narrower flexible centre.
 for(let i=0;i<2;i++){
  const x=(8.6+i*.7)*w,top=-2.4-i*1.75;
  const front=10.2*d-z+i*.42;
  panel('waist','Flex'+i,i?'steel':'joint',[[-x,top,front],[x,top,front],[x-.8,top-1.46,front+.24],[-x+.8,top-1.46,front+.24]],[0,0,front*1.91]);
 }
 for(const side of ['L','R']){
  const s=side==='L'?-1:1,parent='hip'+side;
  const rear=(x,y)=>[s*x*w,y*h,(-10.45+.24*y)*d];
  const tail=large||key.startsWith('regulus@');
  if(tail){
   // Keep the rigid tail's original hinge line clear of the moving thigh.
   const anchor=items.find(p=>large?p.name.endsWith('_Lumbar'):p.name.endsWith('_TailPlate'));
   if(anchor){
    const axis=i=>anchor.positions.filter((_,j)=>j%3===i);
    const front=Math.min(...axis(2))-.45,mid=(Math.max(...axis(1))+Math.min(...axis(1)))/2;
    const half=Math.max(...axis(0))*.86;
    const edge=(u,v)=>[s*u*half,mid+v*h,front+.18*v];
    panel('Hull','TailRib'+side,'steel',[edge(.1,2.6),edge(.92,2.6),edge(1,.25),edge(.66,-2.6),edge(.1,-2.6)],[0,0,-4]);
    if(large)panel('Hull','TailLatch'+side,'crimson',[[.2,1],[.89,1],[.79,-.4],[.2,-.4]].map(([u,v])=>{
     const p=edge(u,v);p[2]-=.45;return p;
    }),[0,0,-1]);
   }
  }else{
   panel(parent,'Rear'+side,'steel',[rear(-5.5,4.6),rear(3.6,4.6),rear(6,1.6),rear(4,-5.5),rear(-3.8,-6.5),rear(-5.5,-3)],[0,0,-5*d]);
   panel(parent,'RearLip'+side,'crimson',[[ -4.7,3.5],[3,3.5],[4.2,1.6],[3.6,.42],[-4.7,.42]].map(([x,y])=>{
    const p=rear(x,y);p[2]-=.47;return p;
   }),[0,0,-1.3]);
  }
  if(!ownSkirt){
   const flank=(y,f)=>[s*(8.65-.28*y)*w,y*h,f*d];
   panel(parent,'Side'+side,'joint',[flank(4,-5),flank(4,4),flank(1,7),flank(-5,5),flank(-6,-4),flank(-2,-7)],[s*5*w,0,0]);
   panel(parent,'SideInset'+side,heron?'crimson':'steel',[[3,-4],[3,3],[.6,5],[-2,4],[-2,-4]].map(([y,f])=>{
    const p=flank(y,f);p[0]+=s*.46;return p;
   }),[s*1.42,0,0]);
   const apron=(x,y)=>[s*x*w,y*h,(11.7-.29*y-.12*x)*d];
   panel(parent,'Apron'+side,heron?'ivory':'steel',[apron(-2,4),apron(4.4,4),apron(7,1.6),apron(5,-2.9),apron(-1,-4.15)],[0,0,4.8*d]);
   if(heron)panel(parent,'ApronLip'+side,'steel',[[-1,-2.5],[5.7,-1.35],[5,-2.85],[-1,-4.2]].map(([x,y])=>{
    const p=apron(x,y);p[2]+=.45;return p;
   }),[0,0,1.1]);
  }
  // Cover the gap above the hip pivot without locking the legs together.
  const y=links.hipL[1]+rise*.57;
  panel('Hull','Bridge'+side,'joint',[[4,1.8],[10,1.8],[12,-2],[5,-2]].map(([x,a])=>[s*x*w,y+a,-9.5*d]),[0,0,-5*d]);
 }
 return result;
}
