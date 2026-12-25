import {boardProjection,DEFAULT_TILT} from './board-projection.mjs';
import {stopAngle} from './camera-motion.mjs';
import {battleScene} from './render.mjs';
import {renderTerrain} from './battle-terrain.mjs';
import {relayScenery} from './relay-scenery.mjs';
import {intactBuildings} from './stages.mjs';
import {createMechRenderer} from './mech-renderer.mjs';
import {tempestRenderer} from './tempest-model.mjs';
import {formation,lane,sequences,markers} from './regulus-sortie.mjs';
import {deployed} from './regulus-deployed.mjs';

const $=id=>document.getElementById(id);
const board=$('board'),field=$('field'),world=$('world');
const state=formation(),units=Object.values(state.units);
const ui={view:'angled',rotation:0,tilt:DEFAULT_TILT,cellSize:94,busy:true,depthScale:{far:1,near:1}};
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const pitch=ui.tilt*Math.PI/180;
const cell=80*.72*Math.SQRT2;
const press=(b,value)=>b.setAttribute('aria-pressed',String(value));
let mech,regulus,projection,heading,hero,victim,overlay,readout,targetAir,slots;
const defaultStop=()=>field.clientWidth<field.clientHeight*.8?1:7;
let zoom=1,stop=defaultStop(),closeup=false,fx=true,loop=true,playing=false,mode='full',time=0,last=0,pending=0;
const unitNode=id=>board.querySelector('[data-unit="'+id+'"]');
const locate=x=>projection.point({x,y:lane.y});
const translate=({x,y})=>'translate('+x+' '+y+')';
function rebuild(){
 ui.rotation=stopAngle(stop);
 projection=boardProjection(state,'angled',ui.rotation,ui.tilt);
 const v=projection.vector(1,0);
 heading=Math.atan2(v.x,v.y/Math.sin(pitch));
 const {markup,scenery}=battleScene(state,ui,projection,true);
 // Fade scenery along the preview's entire road, never the whole map.
 const path=Array.from({length:lane.enemy-lane.start},(_,i)=>({id:'path'+i,x:lane.start+i,y:lane.y}));
 const corridor=relayScenery(projection,path,[],intactBuildings(state));
 renderTerrain(board,state,projection,ui.rotation,ui.tilt,new Set([...scenery.fadedIds,...corridor.fadedIds]));
 if(board.dataset.terrain!=='c2')throw Error('C2 지형을 표시할 수 없습니다.');
 world.style.width=projection.width+'px';world.style.height=projection.height+'px';
 board.setAttribute('viewBox',projection.viewBox);board.innerHTML=markup;
 for(const u of units){
  if(u.id==='r15')continue;
  const canvas=document.createElement('canvas');canvas.className='flight-model';
  unitNode(u.id).querySelector('.mech-sprite').append(canvas);
  mech.render(canvas,{type:u.type,team:u.team,paint:1,yaw:-heading+(u.team==='enemy'?Math.PI:0),pitch});
 }
 hero=unitNode('r15');victim=unitNode('e3');
 // A stationary unit's wall mask must not travel with the flying rig.
 for(const o of hero.querySelectorAll('[mask]'))o.removeAttribute('mask');
 hero.setAttribute('aria-label','레귤루스 R15');
 targetAir=victim.querySelector('.hover-air');
 slots=[...victim.querySelectorAll('.hp-slot')];
 board.insertAdjacentHTML('beforeend','<g id="impact" pointer-events="none"/><g id="readout" pointer-events="none"/>');
 overlay=$('impact');readout=$('readout');
 for(const node of [hero,victim]){
  const meter=node.querySelector('.unit-readout');
  const parent=document.createElementNS(board.namespaceURI,'g');
  if(node===victim)parent.setAttribute('transform',translate(locate(lane.enemy)));
  parent.dataset.meter=node.dataset.unit;
  parent.append(meter);readout.append(parent);
 }
 regulus.attach(hero,overlay);
}
function camera(f){
 const w=field.clientWidth;
 const low=document.querySelector('.controls');
 const top=document.querySelector('.camera').getBoundingClientRect().bottom+6;
 const bottom=low.getBoundingClientRect().top-6;
 const pts=units.map(u=>projection.point(u));
 const span=key=>Math.max(...pts.map(p=>p[key]))-Math.min(...pts.map(p=>p[key]));
 const fit=Math.min(w/(span('x')+157),(bottom-top)/(span('y')+134));
 const start=locate(lane.start),end=locate(lane.enemy);
 const laneFit=Math.min(w/(Math.abs(end.x-start.x)+145),(bottom-top)/(Math.abs(end.y-start.y)+135));
 const normal=Math.min(laneFit,Math.max(.72,fit*.99));
 const near=Math.min(w/254,(bottom-top)/166,Math.max(normal*1.86,1.85));
 const scale=(closeup?near:normal)*zoom;
 const base=locate((lane.start+lane.enemy)/2+Math.min(.45,Math.max(0,(laneFit/scale-1)*2)));
 // Lead the attack a little so the defender is visible before the strike.
 const lead=Math.max(0,Math.min(1,(f.after+.82)/.82));
 const focus=locate(Math.min(lane.enemy-.48,f.x+.24+lead*1.14));
 const follow=closeup?1:Math.max(0,Math.min(1,(scale/laneFit-1)*1.65));
 const ys=pts.map(p=>p.y);
 const centerY=(Math.min(...ys)+Math.max(...ys))/2-38;
 const cx=base.x+(focus.x-base.x)*follow,cy=centerY+(focus.y-32-centerY)*follow;
 const shake=fx&&!reduced&&f.after>regulus.hold&&f.after<regulus.hold+.115?
  3*Math.sin((f.after-regulus.hold)*69)*(1-(f.after-regulus.hold)/.115):0;
 world.style.transform='translate('+Math.round(w/2-cx*scale+shake*Math.sin(heading))+'px,'+
  Math.round((top+bottom)/2-cy*scale+shake*Math.cos(heading)*.5)+'px) scale('+scale+')';
}
function draw(){
 const f=regulus.frame(time),p=locate(f.x);
 const position=translate(p);
 for(const o of [hero,overlay,readout.firstChild])o.setAttribute('transform',position);
 const front=units.filter(u=>u.id!=='r15'&&projection.point(u).y>p.y)
  .sort((a,b)=>projection.point(a).y-projection.point(b).y)[0];
 const next=front?unitNode(front.id):board.querySelector('.rear-unit-markers');
 if(hero.nextElementSibling!==next)next.before(hero);
 regulus.draw(f,heading,pitch,fx);
 // A steep view stacks the meters over the opposing chassis.
 const enemy=locate(lane.enemy);
 const stack=Math.abs(enemy.x-p.x)<43&&Math.abs(enemy.y-p.y)<85;
 readout.lastChild.setAttribute('transform',translate({x:enemy.x+(stack?(enemy.x>p.x?42:-42):0),y:enemy.y}));
 const knock=projection.vector(f.recoil*15,0);
 targetAir.style.transform='translate('+knock.x+'px,'+(knock.y-6*f.recoil)+'px) rotate('+(Math.sin(heading)*13*f.recoil)+'deg)';
 targetAir.style.filter=fx&&f.after>=0&&f.after<.135?'brightness(2.3)':'';
 for(const slot of slots.slice(-2))slot.setAttribute('class','hp-slot '+(!f.health?'filled':f.after<.17?'wounded':'empty'));
 camera(f);
 const [start,end]=sequences[mode];
 $('seek').value=Math.round((time-start)*1000/(end-start));$('clock').textContent=(time-start).toFixed(2)+' s';
 $('label').textContent=f.stage;
}
function queue(){if(regulus&&!pending)pending=requestAnimationFrame(tick)}
function play(v){
 if(v&&time>=sequences[mode][1])time=sequences[mode][0];
 playing=v;last=0;$('play').textContent=v?'일시 정지':'재생';queue();
}
function tick(now){
 pending=0;
 const [start,end]=sequences[mode];
 if(last&&playing){
  time+=(now-last)*Number($('rate').value)/1000;
  if(time>=end){
   if(loop)time=start+(time-start)%(end-start);
   else {time=end;play(false)}
  }
 }
 last=now;draw();if(playing)queue();
}
function select(m){
 mode=m;
 for(const b of document.querySelectorAll('[data-mode]'))press(b,b.dataset.mode===m);
 time=sequences[m][0];
}
function rotate(step){
 stop=(stop+8+step)%8;rebuild();last=0;queue();
}
function magnify(d){zoom=Math.max(.7,Math.min(1.85,zoom+d));queue()}
async function init(){
 mech=createMechRenderer(true,tempestRenderer());
 if(!mech.available)throw Error('WebGL 2가 필요합니다.');
 regulus=await deployed(cell);
 rebuild();
 $('loading').hidden=true;
 $('left').onclick=()=>rotate(-1);$('right').onclick=()=>rotate(1);
 $('closeup').onclick=()=>{zoom=1;press($('closeup'),closeup=!closeup);queue()};
 $('minus').onclick=()=>magnify(-.15);$('plus').onclick=()=>magnify(.15);
 $('reset').onclick=()=>{zoom=1;stop=defaultStop();press($('closeup'),closeup=false);rotate(0)};
 field.addEventListener('wheel',e=>{
  if(e.target.closest('.controls'))return;
  e.preventDefault();magnify(-Math.sign(e.deltaY)*.10);
 },{passive:false});
 $('sparks').onclick=()=>{press($('sparks'),fx=!fx);queue()};
 $('loop').onclick=()=>press($('loop'),loop=!loop);
 $('play').onclick=()=>play(!playing);
 $('seek').oninput=e=>{
  const [start,end]=sequences[mode];
  time=start+(end-start)*e.target.value/1000;play(false);
 };
 $('contact').onclick=()=>{if(mode==='move')select('rush');time=markers.명중;play(false)};
 for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{select(b.dataset.mode);play(true)};
 window.addEventListener('resize',queue);
 document.addEventListener('visibilitychange',()=>{last=0});
 play(!reduced);
}
init().catch(e=>{$('loading').textContent=e.message;console.error(e)});
