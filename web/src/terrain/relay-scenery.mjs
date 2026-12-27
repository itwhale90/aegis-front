export const buildings=[
 {id:'workshop',x:1.16,y:2.17,w:.65,d:.54,height:76},
 {id:'control',x:6.18,y:2.14,w:.64,d:.59,height:96},
 {id:'service',x:1.06,y:5.18,w:.75,d:.63,height:70}
];

const polygon=(points,attrs)=>`<polygon points="${points.map(({x,y})=>`${x},${y}`).join(' ')}" ${attrs}/>`;
const near=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const drop=(point,h)=>({x:point.x,y:point.y+h});
const along=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});

function clip(points,distance){
 const visible=[];
 for(let i=0;i<points.length;i++){
  const a=points[(i+points.length-1)%points.length],b=points[i];
  const da=distance(a),db=distance(b);
  if((da<0)!==(db<0)){
   const t=da/(da-db);
   visible.push({...along(a,b,t),depth:a.depth+(b.depth-a.depth)*t});
  }
  if(db>=0)visible.push(b);
 }
 return visible;
}

function occlusion(unit,face){
 if(face.source==='terrain-top'&&face.height<=unit.height)return null;
 const front=clip(face.points,p=>p.depth-unit.depth-1);
 // Include the ground marker even when only its lower edge crosses a wall.
 let overlap=front;
 for(const edge of [p=>p.x-unit.x+26,p=>unit.x+26-p.x,p=>p.y-unit.y+56,p=>unit.y+11-p.y])overlap=clip(overlap,edge);
 const area=Math.abs(overlap.reduce((sum,p,i)=>{
  const q=overlap[(i+1)%overlap.length];return sum+p.x*q.y-q.x*p.y;
 },0))/2;
 return area>=8?{points:front,source:face.source}:null;
}

function makeBuilding(projection,{id,x,y,w,d,height:worldHeight}){
 const height=worldHeight*projection.verticalScale;
 const lift=projection.lift(Math.floor(x),Math.floor(y));
 const base=[[x,y],[x+w,y],[x+w,y+d],[x,y+d]].map(([x,y])=>projection.ground(x*80,y*80));
 const roof=base.map(p=>({...drop(p,-lift-height),depth:p.y}));
 const ground=base.map(p=>({...drop(p,-lift),depth:p.y}));
 const sides=[[0,1,0,-1],[1,2,1,0],[2,3,0,1],[3,0,-1,0]];
 const faces=sides.filter(([, ,dx,dy])=>projection.vector(dx,dy).y>0).map(([i,j,dx,dy])=>({
  points:[roof[i],roof[j],ground[j],ground[i]],source:'building',
  color:projection.vector(dx,dy).x>0?'#46545b':'#59656a'
 }));
 const center=near(roof[0],roof[2]);
 const inset=roof.map(p=>({x:center.x+(p.x-center.x)*.78,y:center.y+(p.y-center.y)*.78}));
 const walls=faces.map(face=>{
  const [a,b]=face.points;
  const sill=polygon([drop(a,height*.24),drop(b,height*.24),drop(b,height*.36),drop(a,height*.36)],'fill="#26343b" opacity=".78"');
  const left=along(a,b,.2),right=along(a,b,.56);
  const door=polygon([drop(left,height*.62),drop(right,height*.62),drop(right,height),drop(left,height)],'fill="#39474a" stroke="#83908a" stroke-width="1.2"');
  return polygon(face.points,`fill="${face.color}" stroke="#354148" stroke-width="2"`)+sill+door;
 }).join('');
 const vent=inset.map(p=>along(near(inset[0],center),p,.32));
 const detail=polygon(roof,'fill="#949a8d" stroke="#c2c4ae" stroke-width="2"')+polygon(inset,'fill="#757f77" stroke="#535e58" stroke-width="1.5"')+polygon(vent,'fill="#4c5a56" stroke="#b5baa7" stroke-width="1"');
 return {id,x:Math.floor(x),y:Math.floor(y),depth:near(base[0],base[2]).y,faces:[...faces,{points:roof,source:'building'}],art:walls+detail};
}

export function relayScenery(projection,units,terrainFaces,structures=buildings,moves=[]){
 // Project each inset tile at its true elevation. Test only surfaces in front of it.
 const targets=moves.map(({x,y})=>{
  const lift=projection.lift(x,y);
  const corners=[[8,8],[72,8],[72,72],[8,72]].map(([dx,dy])=>drop(projection.ground(x*80+dx,y*80+dy),-lift));
  return face=>{
   let overlap=clip(face.points,p=>p.depth-p.y-lift-1);
   for(let i=0;i<4&&overlap.length;i++){
    const a=corners[i],b=corners[(i+1)%4];
    overlap=clip(overlap,p=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x));
   }
   return overlap.length>2;
  };
 });
 const subjects=units.map(unit=>({...projection.point(unit),id:unit.id,effect:unit.effect,height:projection.lift(unit.x,unit.y),depth:projection.ground((unit.x+.5)*80,(unit.y+.5)*80).y}));
 const fadedIds=new Set(),covered=new Map(subjects.map(unit=>[unit.id,terrainFaces.map(face=>occlusion(unit,face)).filter(Boolean)]));
 const art=structures.map(building=>makeBuilding(projection,building)).sort((a,b)=>a.depth-b.depth).map(building=>{
  let faded=targets.some(test=>building.faces.some(test));
  for(const unit of subjects){
   const faces=building.faces.map(face=>occlusion(unit,face)).filter(Boolean);
   if(!faces.length)continue;
   if(!unit.effect)faded=true;
   covered.get(unit.id).push(...faces);
  }
  if(faded)fadedIds.add(building.id);
  return `<g data-relay-building="${building.id}" data-faded="${faded}" opacity="${faded ? .28 : 1}">${building.art}</g>`;
 }).join('');
 const masks=subjects.filter(unit=>covered.get(unit.id).length).map(unit=>{
  const shades=covered.get(unit.id).map(({points,source})=>polygon(points.map(p=>({x:p.x-unit.x,y:p.y-unit.y})),`data-occlusion-source="${source}" fill="#484848"`)).join('');
  return `<mask id="cover-${unit.id}" maskUnits="userSpaceOnUse" x="-64" y="-112" width="128" height="160"><rect x="-64" y="-112" width="128" height="160" fill="white"/>${shades}</mask>`;
 }).join('');
 return {art,masks,covered,fadedIds};
}
