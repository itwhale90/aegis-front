import test from 'node:test';
import assert from 'node:assert/strict';
import {stopAngle,snapAngle,turnAccumulator,createCamera} from '../../web/src/camera/camera-motion.mjs';
import {boardProjection,DEFAULT_TILT} from '../../web/src/camera/board-projection.mjs';
import {elevationInitial} from '../../core/maps/stages.mjs';

test('old camera angles snap to the nearest of eight views',()=>{
 const stops=[0,57,90,147,180,237,270,327];
 assert.deepEqual(stops.map((_,i)=>Math.round(snapAngle(i/2)*90)),stops);
 assert.deepEqual(stops.map(v=>Math.round(snapAngle(v/90)*90)),stops);
 assert.equal(snapAngle(undefined),0);
});
test('drag and twist accumulate without oscillating at a step boundary',()=>{
 const step=turnAccumulator();
 assert.deepEqual([.18,.12,-.05,.02,-.1,1,-1].map(step),[0,.5,0,0,-.5,1,-1]);
});
test('camera keeps the cursor pivot through zoom and queued turns across north',t=>{
 let tick;
 const saved={};
 for(const [key,value] of Object.entries({matchMedia:()=>({matches:false}),requestAnimationFrame:fn=>{tick=fn;return 1},cancelAnimationFrame:()=>{}})){
  saved[key]=globalThis[key];
  globalThis[key]=value;
  t.after(()=>{if(saved[key]===undefined)delete globalThis[key];else globalThis[key]=saved[key]});
 }
 const state=elevationInitial();
 const ui={rotation:3.5,tilt:DEFAULT_TILT,cellSize:80,view:'angled'};
 const project=()=>boardProjection(state,ui.view,ui.rotation,ui.tilt).ground(280,200);
 const viewport={clientWidth:400,clientHeight:500,scrollLeft:project().x-30,scrollTop:project().y+25};
 const anchor={x:280,y:200,z:0,screenX:230,screenY:225};
 const camera=createCamera({ui,state:()=>state,viewport,clampZoom:x=>x,draw(){},finish(){}});
 camera.move({turn:.5,anchor,zoom:90});
 tick(performance.now()+100);
 assert.ok(ui.rotation>3.5&&ui.rotation<4);
 assert.ok(ui.cellSize>80&&ui.cellSize<90);
 camera.move({turn:.5,anchor,zoom:camera.zoom+5});
 camera.settle();
 assert.ok(Math.abs(ui.rotation-stopAngle(1))<1e-8);
 assert.equal(ui.cellSize,95);
 assert.ok(Math.abs(project().x*95/80-viewport.scrollLeft-30)<1e-8);
 assert.ok(Math.abs(project().y*95/80-viewport.scrollTop+25)<1e-8);
 assert.equal(camera.active,false);
});
