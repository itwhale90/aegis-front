import test from 'node:test';
import assert from 'node:assert/strict';
import {factoryBattle} from '../../core/maps/stages.mjs';
import {boardProjection,DEFAULT_TILT} from '../../web/src/camera/board-projection.mjs';
import {stopAngle} from '../../web/src/camera/camera-motion.mjs';
import {idleFrames,idleYaw} from '../../web/src/mechs/idle-frames.mjs';
import {moveOptions,movePath,trialOptions,executeTrial} from '../../core/battle/rules.mjs';

test('idle cache angles preserve all eight camera stops for each cardinal heading',()=>{
 const s=factoryBattle();
 for(let i=0;i<8;i++){
  const p=boardProjection(s,'angled',stopAngle(i));
  for(const [x,y] of [[1,0],[0,1],[-1,0],[0,-1]]){
   const v=p.vector(x,y);
   const yaw=Math.atan2(-v.x,v.y/Math.sin(DEFAULT_TILT*Math.PI/180));
   assert.ok(Math.abs(idleYaw(yaw)-yaw)<1e-9);
  }
 }
});

test('idle raster and mount are shared only for matching appearance and angle',t=>{
 const old=globalThis.document;
 globalThis.document={createElement:()=>({width:104,height:104})};
 t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document;});
 let draws=0;
 const idle=idleFrames(()=>({x:++draws}),()=>false);
 const ally={variant:'warden/ally/detail/1/0.55'};
 const frame=idle.get(ally,.2);
 assert.equal(idle.get({...ally},.2+Math.PI*2),frame);
 assert.notEqual(idle.get({...ally,variant:'warden/enemy/detail/1/0.55'},.2).canvas,frame.canvas);
 assert.notEqual(idle.get(ally,.4).point.x,frame.point.x);
 assert.equal(draws,3);
});

test('batched movement agrees with individual routes after repositioning',()=>{
 const s=factoryBattle();
 for(const u of Object.values(s.units).filter(v=>v.team==='ally')){
  const id=u.id;
  const [step]=trialOptions(s,id).walk;
  assert.ok(step);
  const next=executeTrial(s,id,step.steps).state;
  assert.equal(next.pendingMove?.id,id);
  const options=moveOptions(next,id);
  const walk=trialOptions(next,id).walk;
  for(const p of options){
   if(p.x===step.x&&p.y===step.y)continue;
   const actual=walk.find(v=>v.x===p.x&&v.y===p.y);
   const path=movePath(next,id,p);
   assert.deepEqual(actual?.path,path.length?path:p.path);
  }
 }
});
