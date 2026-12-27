import {factoryScene} from './terrain-model.mjs';
import {pavement} from './pavement.mjs';
import {buildings} from './relay-scenery.mjs';
import {intactBuildings,mapOf,elevationAt,terrain} from '../../../core/maps/stages.mjs';
import {clampTilt} from '../camera/board-projection.mjs';

let canvas,layer,draw,current,frame,failed;
// Bound all yaw angles by the map diagonal. Keep the existing pixel density
// inside the visible portion without reallocating the WebGL buffer every tick.
function reserve(map,tilt){
 const diagonal=80*.72*Math.SQRT2*Math.hypot(map.width,map.height);
 const pitch=Math.ceil(clampTilt(tilt)/12)*12*Math.PI/180;
 draw.resize(Math.min(2048,Math.ceil((diagonal+72)*.64)),Math.min(2048,Math.ceil((diagonal*Math.sin(pitch)+124)*.64)));
}
function createScene(s,map){
 const tiles=Array.from({length:map.height},(_,y)=>Array.from({length:map.width},(_,x)=>terrain(x,y,s)));
 const level={...map,tiles,buildings:intactBuildings(s)??(s.mapId==='elevation'?buildings:[])};
 const grid=tiles.flatMap((row,y)=>row.map((kind,x)=>{
  const cell={x,y,kind:kind==='wreck'&&!map.buildings?'rubble':kind,h:elevationAt(s,x,y)};
  return {...cell,canvas:pavement(cell,level)};
 }));
 return factoryScene(canvas,null,{map:level,grid,game:true});
}

export function renderTerrain(board,s,p,rotation,tilt,faded){
 if(!p.iso||failed){
  if(canvas)canvas.hidden=true;
  delete board.dataset.terrain;
  return;
 }
 const map=mapOf(s),damage=JSON.stringify([s.destroyedTanks,Object.keys(s.buildingHp??{}).filter(k=>s.buildingHp[k]===0)]);
 try{
  if(!canvas){
   canvas=document.createElement('canvas');canvas.id='terrain-c2';
   layer=document.createElement('div');layer.className='terrain-window';
   layer.setAttribute('aria-hidden','true');layer.append(canvas);board.before(layer);
  }
  if(current!==map||damage!==frame?.damage){
   draw?.dispose();draw=createScene(s,map);current=map;frame=null;
  }
  const key=[rotation,tilt,...(faded??[])].join('/');
  if(frame?.key!==key){
   // Use the SVG ground basis so the 3D floor and interactive cells share one camera.
   const unit=80*.72*Math.SQRT2,center=p.ground(map.width*40,map.height*40);
   const scale=Math.min(.64,2048/Math.max(p.width,p.height));
   const w=Math.round(p.width*scale),h=Math.round(p.height*scale);
   if(!frame||canvas.width<w||canvas.height<h)reserve(map,tilt);
   // Anchor the lower left corner. Only the unused top/right margins are clipped.
   const extraX=p.width*(canvas.width/w-1),extraY=p.height*(canvas.height/h-1);
   canvas.style.width=100*canvas.width/w+'%';canvas.style.height=100*canvas.height/h+'%';
   draw(Math.PI/4+rotation*Math.PI/2,clampTilt(tilt)*Math.PI/180,(p.width+extraX)/(2*unit),
    ((p.width+extraX)/2-center.x)/unit,(center.y-(p.height-extraY)/2)/unit,undefined,(p.height+extraY)/(2*unit),faded);
   frame={key,damage};
  }
  canvas.hidden=false;board.dataset.terrain='c2';
 }catch(error){
  failed=true;if(canvas)canvas.hidden=true;
  delete board.dataset.terrain;console.warn('C2 terrain unavailable',error);
 }
}

export function collapseTowers(hits,speed=1){
 if(!draw||canvas.hidden)return;
 const towers=hits.map(({x,y})=>'plant-'+x+'-'+y);
 const scene=draw,start=performance.now();
 return new Promise(resolve=>{
  function tick(now){
   if(scene!==draw)return resolve();
   const t=Math.min(1,(now-start)*speed/310);
   scene.crush(towers,t*t);
   if(t<1)requestAnimationFrame(tick);else resolve();
  }
  requestAnimationFrame(tick);
 });
}
