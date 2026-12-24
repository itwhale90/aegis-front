// Pixel coordinates in the turnaround are a tracing grid, not physical units.
export function plan(data){
 const {front:f,profile:p}=data, scale=(f.toe-f.crown)/100;
 const points=Object.fromEntries(data.landmarks.map(([id,label,x,y,s,t])=>[id,{
  id,label,x,y,s,t,X:x/scale,Y:(f.toe-y)/scale,Z:(p.center-s)/scale
 }]));
 const {crest,toe}=points;
 const ratio=(toe.y-crest.y)/(toe.t-crest.t);
 const raw=y=>crest.y+(y-crest.t)*ratio;
 for(const q of Object.values(points))q.Z*=ratio;
 const spans=data.dimensions.map(([name,...ranges])=>[name,...ranges.map(([a,b],i)=>(b-a)*(i===1?ratio:1)/scale)]);
 const links=[['neck','shoulder'],['shoulder','elbow'],['elbow','wrist'],['wrist','grip'],['neck','waist'],['waist','hip'],['hip','knee'],['knee','ankle'],['ankle','toe'],['jetMount','nozzle']];
 const length=([i,j])=>Math.hypot(...['X','Y','Z'].map(k=>points[i][k]-points[j][k]));
 return {points,scale,ratio,raw,spans,links,length};
}

// Independent projection for each rigid assembly. The knee and thruster overlap
// in the original side drawing, so a single vertical scale cannot align both.
export function profileMap(points,ratio,ids){
 const stops=ids.map(id=>points[id]);
 return t=>{
  const i=stops.findIndex(k=>k.t>=t);
  const b=stops[i<0?stops.length-1:i],a=i>0?stops[i-1]:b;
  return b.y+(t-b.t)*(a===b?ratio:(b.y-a.y)/(b.t-a.t));
 };
}

export function measurements(data){
 const m=plan(data);
 const lengths=m.links.map(pair=>[pair.map(k=>m.points[k].label).join(' – '),m.length(pair)]);
 return {unit:data.unit,version:data.version,axes:data.axes,notes:data.notes,
  points:Object.values(m.points).map(({id,label,X,Y,Z})=>({id,label,X,Y,Z})),
  widthDepthHeight:m.spans,lengths};
}
