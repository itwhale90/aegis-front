import {plates} from './regulus-plates.mjs';
import {plan} from './regulus-plan.mjs';
export function drawing(data,{raw=false,rig=true,armor=true}={}){
 const m=plan(data),{points:P,ratio,scale}=m;
 const teal='#66e4d4',gold='#ffc163',ink='#dce8f4',grey='#93a9be';
 const F=x=>334+x*1.4,S=x=>965+(x-data.profile.center)*1.4*ratio,Y=y=>75+(y-28)*1.4;
 const line=(x,y,u,v,c,w=1,d='')=>`<path d="M${x} ${y}L${u} ${v}" stroke="${c}" stroke-width="${w}" stroke-dasharray="${d}"/>`;
 const text=(x,y,t,c=ink,n=15,a='middle')=>`<text x="${x}" y="${y}" fill="${c}" font-size="${n}" text-anchor="${a}">${t}</text>`;
 const xy=(q,s)=>s?[F(q.x*s),Y(q.y)]:[S(q.s),Y(raw?m.raw(q.t):q.y)];
 let out=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1240 756" width="1240" height="756" font-family="system-ui,sans-serif" font-weight="600" role="img" aria-label="레귤루스 정면 측면 관절 정렬도">
 <defs><pattern id="grid" width="23.8" height="23.8" patternUnits="userSpaceOnUse" x="334" y="650.4"><path d="M0 23.8V0H23.8" stroke="#203247" fill="none"/></pattern></defs>
 <rect width="100%" height="100%" fill="#0a1422"/><rect y="51" width="1240" height="627" fill="url(#grid)"/>`;
 out+=text(20,31,'05   /   REGULUS     +     정면',gold,17,'start')+text(1215,31,'측면     /     ← 전방',ink,17,'end')+text(684,31,raw?'설정화 · 전고 정렬':'R1   /   공통 높이',teal);
 for(const x of [F(0),S(data.profile.center)])out+=line(x,52,x,668,'#607487',1,'9 5 2 5');
 if(armor){
  if(raw){
   for(const [view,X,k,ty] of [[data.front,x=>F(x-data.front.center),1.4,Y(0)],[data.profile,S,ratio*1.4,Y(m.raw(0))]]){
    const [l,t,r,b]=view.limits;
    out+=`<svg x="${X(l)}" y="${ty+k*t}" width="${(r-l)*k}" height="${(b-t)*k}" viewBox="${l} ${t} ${r-l} ${b-t}"><image href="art/regulus/01-turnaround.png" width="1536" height="1024"/></svg>`;
   }
  }else out+='<g stroke="#0a0d1c" stroke-width="2.3" stroke-linejoin="round">'+plates(m,F,S,Y)+'</g>';
 }
 const rails=['crest','booster','neck','shoulder','elbow','waist','hip','grip','jetMount','nozzle','knee','ankle','toe'];
 const special=['booster','nozzle','knee'];
 for(const id of rails){
  const q=P[id],y=Y(q.y),focus=special.includes(id),color=focus?gold:grey;
  const left=F(q.x),right=S(q.s);
  out+=line(left,y,620,y,color,focus?1.7:1,'5 4')+line(767,y,right,y,color,focus?1.7:1,'5 4');
  out+=text(624,y+5,q.label,color,14,'start')+text(765,y+5,q.Y.toFixed(1),color,14,'end');
  if(raw&&focus){
   const ty=Y(m.raw(q.t));
   out+=line(right,y,right+23,y,'#ff7980',2)+line(right+23,y,right+23,ty,'#ff7980',3)+line(right,ty,right+23,ty,'#ff7980',2);
  }
 }
 if(rig)for(const s of [-1,1,0]){
  for(const [i,j] of m.links){
   const a=xy(P[i],s),b=xy(P[j],s);
   out+=line(...a,...b,'#051323',4)+line(...a,...b,teal,1.7);
  }
 }
 for(const s of [-1,1,0])for(const q of Object.values(P)){
  if((!q.x&&s<0)||['crest','toe','crown','packTop'].includes(q.id))continue;
  const focus=special.includes(q.id);
  if(!rig&&!focus)continue;
  const [x,y]=xy(q,s);
  out+=`<circle data-view="${s?'front':'side'}" data-id="${q.id}" cx="${x}" cy="${y}" r="${focus?6:4}" stroke="${focus?gold:teal}" stroke-width="2.5" fill="#0a1422"/>`;
 }
 const dim=(x1,x2,y,t)=>line(x1,y,x2,y,grey)+[x1,x2].map(x=>line(x,y-6,x,y+6,grey)).join('')+text((x1+x2)/2,y-9,t,ink,14);
 out+=dim(F(-139),F(139),699,'어깨 외폭  '+m.spans[3][1].toFixed(1)+' U')+dim(S(191),S(407),699,'전체 깊이  '+m.spans.at(-1)[2].toFixed(1)+' U');
 for(const [x,y,t] of [[30,Y(P.crest.y),'장식 포함  '+P.crest.Y.toFixed(1)+' U'],[1199,Y(P.crown.y),'본체  100 U']]){
  const b=Y(P.toe.y);out+=line(x,y,x,b,grey)+line(x-7,y,x+7,y,grey)+line(x-7,b,x+7,b,grey)+`<g transform="translate(${x-8} ${(y+b)/2}) rotate(-90)">`+text(0,0,t)+`</g>`;
 }
 return out+text(22,737,'발끝 0 U    /    1격자 5 U    /    투구 상단 100 U',grey,14,'start')+text(1215,737,'금색  무릎·추진기     ·     민트  관절 추정축     ·     창 제외',grey,14,'end')+'</svg>';
}
