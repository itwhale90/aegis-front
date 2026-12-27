export function missile(layer,index,to,ports,point){
 const ns='http://www.w3.org/2000/svg';
 const group=document.createElementNS(ns,'g');
 group.innerHTML='<path stroke="#cfdedc" opacity=".55" stroke-width="3" fill="none"/><g><path d="M-6 -2 L-25 0 -6 2" fill="#ff9d39"/><path d="M-6 -1 L-17 0 -6 1" fill="#fffdd3"/><path d="M-7 -5 L-2 -2 H5 L10 0 5 2 H-2 L-7 5Z" fill="#ff6847" stroke="#271b29"/><path d="M-6 -1.5 H4 V1.5 H-6Z" fill="#fff4dd"/></g>';
 layer.append(group);
 const start=ports[index],end=point(to);
 const dx=end.x-start.x,dy=end.y-start.y;
 const arc=65+index%3*17,spread=(index%2?1:-1)*(22+index*2);
 const at=t=>[start.x+t*dx+spread*4*t*(1-t),start.y+t*dy-arc*4*t*(1-t)];
 return t=>{
  const p=at(t),q=at(t+.01);
  group.firstChild.setAttribute('d','M'+[.32,.24,.16,.08,0].map(d=>at(Math.max(0,t-d))).join(' L'));
  group.lastChild.setAttribute('transform','translate('+p+') rotate('+Math.atan2(q[1]-p[1],q[0]-p[0])*180/Math.PI+')');
  if(t>=1)group.remove();
 };
}
