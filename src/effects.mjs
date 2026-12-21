import {icon} from './sprites.mjs';
import {mapOf} from './data.mjs';
const NS='http://www.w3.org/2000/svg';
const xy=p=>({x:p.x*80+40,y:p.y*80+37});
const el=(tag,attrs={})=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
const animate=async(node,frames,duration)=>{try{await node.animate(frames,{duration,fill:'forwards',easing:'ease-out'}).finished;}catch{/* tab close or explicit cancellation only affects presentation */}};
export const LABELS={move:'이동 경로 재생',jump:'도약 → 착지',melee:'접근 → 베기 → 명중',shot:'발사 → 명중',beam:'주포 충전 → 관통 / 차단',shield:'방어',wait:'대기'};

export async function playEffect(event,before){
 const host=document.getElementById('fx');host.replaceChildren();host.dataset.kind=event.kind;
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){delete host.dataset.kind;return;}
 const map=mapOf(before),svg=el('svg',{viewBox:`0 0 ${map.width*80} ${map.height*80}`,'aria-hidden':'true'});host.append(svg);
 const from=event.from&&xy(event.from),to=event.to&&xy(event.to);
 const ring=async(p,color='#a2ffe0',text='')=>{
  const q=xy(p),g=el('g',{transform:`translate(${q.x} ${q.y})`});
  g.append(el('path',{d:'M-22,0 L0,-22 L22,0 L0,22 Z',fill:'none',stroke:color,'stroke-width':3}));
  if(text){const t=el('text',{x:17,y:5,fill:color,'font-size':18,'font-weight':800,stroke:'#07111c','stroke-width':3,'paint-order':'stroke'});t.textContent=text;g.append(t);}
  svg.append(g);await animate(g,[{opacity:1},{opacity:0}],220);
 };
 if(event.kind==='move'||event.kind==='jump'){
  const actor=el('g',{'data-fx-actor':event.id,'data-from':`${event.from.x},${event.from.y}`});
  actor.style.transform=`translate(${from.x}px,${from.y}px)`;
  actor.innerHTML=icon(before.units[event.id]);svg.append(actor);
  const path=event.path?.length>1?event.path:[event.from,event.to];
  const frames=event.kind==='jump'?[{transform:`translate(${from.x}px,${from.y}px) scale(1)`},{transform:`translate(${(from.x+to.x)/2}px,${(from.y+to.y)/2-65}px) scale(1.12)`,offset:.5},{transform:`translate(${to.x}px,${to.y}px) scale(1)`}]:path.map(p=>{const q=xy(p);return {transform:`translate(${q.x}px,${q.y}px)`};});
  await animate(actor,frames,event.kind==='jump'?440:Math.min(430,120+path.length*30));
  if(event.kind==='jump')await ring(event.to,'#ffd27a','착지');
 }else if(event.kind==='melee'){
  const actor=document.querySelector(`[data-unit="${event.id}"] .unit-shape`),dx=Math.sign(to.x-from.x),dy=Math.sign(to.y-from.y);
  if(actor)await animate(actor,[{transform:'translate(0,0)'},{transform:`translate(${dx*13}px,${dy*13}px)`,offset:.5},{transform:'translate(0,0)'}],160);
  const slash=el('path',{d:`M${to.x-20},${to.y+20} L${to.x+20},${to.y-20}`,stroke:'#ffe0a0','stroke-width':7,'stroke-linecap':'round'});svg.append(slash);
  await animate(slash,[{opacity:0,strokeWidth:2},{opacity:1,strokeWidth:9,offset:.4},{opacity:0,strokeWidth:3}],150);await ring(event.to,'#ffd27a',`−${event.damage}`);
 }else if(event.kind==='shot'){
  const shooter=document.querySelector(`[data-unit="${event.id}"] .unit-shape`);
  if(shooter)animate(shooter,[{transform:'translate(0,0)'},{transform:`translate(${-Math.sign(to.x-from.x)*5}px,${-Math.sign(to.y-from.y)*5}px)`,offset:.3},{transform:'translate(0,0)'}],180);
  const muzzle=el('circle',{cx:from.x,cy:from.y,r:10,fill:event.suppress?'#9ab9ff':'#ffe3a1'});svg.append(muzzle);
  await animate(muzzle,[{opacity:1,r:10},{opacity:0,r:22}],70);
  const bullet=el('circle',{r:5,fill:event.suppress?'#9ab9ff':'#ffe3a1'});svg.append(bullet);
  await animate(bullet,[{transform:`translate(${from.x}px,${from.y}px)`},{transform:`translate(${to.x}px,${to.y}px)`}],110);
  bullet.remove();await ring(event.to,event.suppress?'#91baff':'#ffd27a',`−${event.damage}${event.suppress?' ↓':''}`);
 }else if(event.kind==='beam'){
  const charge=el('circle',{cx:from.x,cy:from.y,r:20,fill:'none',stroke:'#e0b1ff','stroke-width':4});svg.append(charge);host.dataset.stage='charge';
  await animate(charge,[{opacity:.2,strokeWidth:1},{opacity:1,strokeWidth:10}],190);
  const last=event.cells.at(-1);if(last){
   const end=xy(last),beam=el('line',{x1:from.x,y1:from.y,x2:end.x,y2:end.y,stroke:'#ebd6ff','stroke-width':12});svg.append(beam);host.dataset.stage='fire';
   await animate(beam,[{opacity:0,strokeWidth:2},{opacity:1,strokeWidth:16,offset:.3},{opacity:.6,strokeWidth:5}],200);
   host.dataset.stage='impact';await Promise.all(event.hits.map(h=>ring(before.units[h.id],h.blocked?'#97ffe2':'#e3b0ff',h.blocked?'◆ 차단':`−${h.damage}`)));
   if(!event.hits.length)await ring(last,'#dcabff',event.stop?'차단':'');
   host.dataset.stage='afterglow';await animate(svg,[{opacity:1},{opacity:0}],140);
  }
 }else if(event.kind==='shield'){
  const q=xy(event.to),g=el('g',{transform:`translate(${q.x} ${q.y})`});
  g.append(el('rect',{x:-32,y:-28,width:64,height:55,rx:14,fill:'none',stroke:'#97ffe2','stroke-width':7}));svg.append(g);
  await animate(g,[{opacity:0},{opacity:1,offset:.4},{opacity:.3}],330);
 }
 host.replaceChildren();delete host.dataset.kind;delete host.dataset.stage;
}
