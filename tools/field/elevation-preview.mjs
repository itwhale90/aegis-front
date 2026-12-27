import {DIRS} from '../../core/battle/data.mjs';
import {icon} from '../../web/src/mechs/sprites.mjs';

// One level is half a tile; this scene tops out at four levels.
const levels=[
 [1,2,2,3,4],
 [0,2,2,3,4],
 [0,0,1,2,3],
 [0,0,1,1,2]
];
const start=[0,1], ledge=[1,1];
const level=([x,y])=>levels[y]?.[x];
const same=([x,y],[a,b])=>x===a&&y===b;
const dirs=Object.values(DIRS);

function canStep(from,to,jump=false){
 if(level(to)===undefined) return false;
 const rise=level(to)-level(from);
 return jump?rise===2:rise>=-2&&rise<=1;
}

function walkingPath(from,to){
 const queue=[[from]], seen=new Set([from.join()]);
 for(let i=0;i<queue.length;i++){
  const path=queue[i], current=path.at(-1);
  if(same(current,to)) return path;
  for(const [dx,dy] of dirs){
   const next=[current[0]+dx,current[1]+dy], key=next.join();
   if(!seen.has(key)&&canStep(current,next)){
    seen.add(key);
    queue.push([...path,next]);
   }
  }
 }
 return [];
}

const routes={
 stairs:{path:walkingPath(start,ledge),text:'반 칸 계단 · 일반 이동',color:'#a8f7dd'},
 jump:{path:canStep(start,ledge,true)?[start,ledge]:[],text:'기동기 도약 · 한 칸 턱을 바로 넘기',color:'#ffd580',arc:true},
 drop:{path:walkingPath(ledge,start),text:'한 칸 내려가기 · 일반 이동, 바로 올라가는 길은 도약 전용',color:'#afe1ff'}
};

const svg=document.getElementById('elevation-board');
const result=document.getElementById('elevation-result');
const travel=document.getElementById('travel');
const buttons=[...document.querySelectorAll('[data-route]')];
const project=(x,y,h)=>[245+(x-y)*53,91+(x+y)*27-h*22];
const polygon=(points,attrs)=>`<polygon points="${points.map(point=>point.join(',')).join(' ')}" ${attrs}/>`;
const diamond=(x,y,h,r)=>[[x-r,y-r],[x+r,y-r],[x+r,y+r],[x-r,y+r]].map(([x,y])=>project(x,y,h));
const tileColors=['#32464f','#3e565b','#4a615f','#576760','#616c62'];
const tiles=levels.flatMap((row,y)=>row.map((h,x)=>({x,y,h}))).sort((a,b)=>a.x+a.y-b.x-b.y);
const unit={type:'scout',team:'ally',hp:5};
let selected='stairs', completed=false;

function render(animate=false){
 const {path,color,text,arc}=routes[selected];
 const active=path[completed?path.length-1:0];
 const tilePath=new Set(path.map(cell=>cell.join()));
 const ground=tiles.map(({x,y,h})=>{
  const top=diamond(x,y,h,.5);
  const side=level([x+1,y])??0, front=level([x,y+1])??0;
  const sideBottom=diamond(x,y,side,.5),frontBottom=diamond(x,y,front,.5);
  const wall=(a,b,bottom,fill)=>polygon([top[a],top[b],bottom[b],bottom[a]],`fill="${fill}" stroke="#17262e"`);
  return `<g data-elevation="${h}" data-tile="${x},${y}" data-route-tile="${tilePath.has([x,y].join())}">
   ${h>side?wall(1,2,sideBottom,'#25363e'):''}${h>front?wall(2,3,frontBottom,'#344750'):''}
   ${polygon(top,`fill="${tileColors[h]}" stroke="#182932" stroke-width="2"`)}
  </g>`;
 }).join('');
 const heights=tiles.filter(({x,y})=>tilePath.has([x,y].join())||x===4&&y===0).map(({x,y,h})=>{
  const [cx,cy]=project(x,y,h);
  return `<text class="board-label" x="${cx+24}" y="${cy+5}" text-anchor="middle">${['0','½','1','1½','2'][h]}</text>`;
 }).join('');
 const points=path.map(([x,y])=>project(x,y,level([x,y])));
 const marks=path.map(([x,y])=>polygon(diamond(x,y,level([x,y]),.39),`fill="none" stroke="${color}" stroke-width="2"`)).join('');
 const segments=points.slice(1).map(([x,y],i)=>{
  const [a,b]=points[i];
  const shape=arc&&i===0?`Q ${(a+x)/2-15} ${Math.min(b,y)-50} ${x} ${y}`:`L ${x} ${y}`;
  return `<path d="M ${a} ${b} ${shape}" fill="none" stroke="${color}" stroke-width="3" ${arc&&i===0?'stroke-dasharray="6 4"':''} marker-end="url(#route-arrow)"/>`;
 }).join('');
 const [ux,uy]=project(...active,level(active));
 svg.innerHTML=`<defs><marker id="route-arrow" markerWidth="4" markerHeight="4" refX="4" refY="3" viewBox="0 0 6 6" orient="auto"><path d="M0 0L6 3L0 6Z" fill="${color}"/></marker></defs>
  ${ground}<g data-travel-path="${selected}">${marks}${segments}</g>${heights}
  <g data-position="${active.join()}" transform="translate(${ux} ${uy-26})"><g data-traveler>${icon(unit,[],null,'E','boost')}</g></g>`;
 if(animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const frames=arc?[points[0],[(points[0][0]+ux)/2,(points[0][1]+uy)/2-42],points.at(-1)]:points;
  svg.querySelector('[data-traveler]').animate(frames.map(([x,y])=>({transform:`translate(${x-ux}px,${y-uy}px)`})),{duration:180*(frames.length-1)});
 }
 result.textContent=`${text} · ${path.length-1}구간${completed?' · 도착':''}`;
 travel.textContent=completed?'출발점으로':'이동 실행';
}

for(const button of buttons) button.addEventListener('click',()=>{
 selected=button.dataset.route;
 completed=false;
 for(const option of buttons) option.setAttribute('aria-pressed',String(option===button));
 render();
});
travel.addEventListener('click',()=>{
 completed=!completed;
 render(completed);
});
render();
