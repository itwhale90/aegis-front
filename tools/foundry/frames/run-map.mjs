import {factoryMap as map} from '../../../core/maps/factory-map.mjs';
import {factoryScene} from '../../../web/src/terrain/terrain-model.mjs';
import {pavement} from '../../../web/src/terrain/pavement.mjs';
import {furnace} from '../../../web/src/terrain/furnace.mjs';

const canvas=()=>document.createElement('canvas');
const lane=map.tiles.findIndex(row=>row.every(kind=>kind==='road'))+.5;
const modes={track:[25,24],side:[0,21],field:[45,32]};

export async function createRoad(){
 const grid=map.tiles.flatMap((row,y)=>row.map((kind,x)=>{
  const cell={x,y,kind,h:map.heights[y][x]};
  return {...cell,canvas:pavement(cell,map)};
 }));
 for(const cell of grid.filter(c=>c.kind==='furnace')){
  const image=new Image();
  image.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80">'+furnace(cell.x,cell.y,map)+'</svg>');
  await image.decode();
  cell.canvas.getContext('2d').drawImage(image,0,0,48,48);
 }
 const surface=canvas(),scene=factoryScene(surface,null,{grid,map,game:true});

 // As in the tactical view, fade foreground structures that hide the road.
 const occluders=new Set(map.buildings.filter(b=>b.y>lane).map(b=>b.id));
 const texture=canvas(),g=texture.getContext('2d');
 const res=132;
 const width=20*res,height=12*res;
 scene.resize(width,height);texture.width=width;texture.height=height;
 let cached;
 function view(mode){
  const [yaw,pitch]=modes[mode].map(x=>x*Math.PI/180);
  const a=Math.cos(yaw),b=Math.sin(yaw),p=Math.sin(pitch);
  const dx=a,dy=b*p;
  const dir=[dx/Math.hypot(dx,dy),dy/Math.hypot(dx,dy)];
  if(mode!==cached){
   const render=faded=>scene(yaw,pitch,10,0,0,undefined,6,faded);
   render(occluders);
   g.clearRect(0,0,width,height);g.drawImage(surface,0,0);
   render(new Set());
   g.globalAlpha=.13;g.drawImage(surface,0,0);g.globalAlpha=1;
   cached=mode;
  }
  function draw(ctx,unit,x,y,progress,cells){
   // x,y is the screen position of the actor's tile center, not a bone.
   const dz=lane-map.height/2,dist=(progress-.5)*cells;
   ctx.fillStyle='#1a2c37';ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);
   ctx.drawImage(texture,x-(10+dx*dist-b*dz)*unit,y-(6+dy*dist+p*a*dz)*unit,20*unit,12*unit);
   ctx.save();
   ctx.transform(dx*unit,dy*unit,-b*unit,a*p*unit,x,y);
   const start=-cells*progress;
   for(const finish of [0,1]){
    const u=start+finish*cells;
    ctx.fillStyle=finish?'#ffd188':'#95f4e4';
    ctx.fillRect(u-.018,-.46,.036,.92);
    for(const s of [-1,1]){
     ctx.fillRect(u-.22,s*.44-.015,.44,.03);
     ctx.fillRect(u-.07,s*.5-.06,.14,.12);
    }
   }
   for(let k=1;k<cells;k++){
    const u=start+k;
    ctx.fillStyle='#e4eef6be';ctx.fillRect(u-.013,.38,.026,.09);
    ctx.fillRect(u-.013,-.47,.026,.09);
   }
   ctx.restore();
  }
  return {draw,dx,dy,dir,pitch,yaw:Math.PI/2-yaw};
 }
 return view;
}
