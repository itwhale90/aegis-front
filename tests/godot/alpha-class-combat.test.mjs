import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatch,start} from '../../godot/alpha2/engine.mjs';
import {apply,resolveBarrages,startSide,traceBeam} from '../../core/battle/rules.mjs';

test('Waiting or skipping charges once, moving preserves it and either weapon consumes it',()=>{
 const s=start();
 s.units.a1.y=5;
 s.units.e1.x=13;
 const beam=(v)=>traceBeam(v,'a4','E');
 assert.equal(beam(s).cells.length,7);
 const rested=apply(s,{id:'a4',type:'wait'}).state;
 assert.equal(rested.units.a4.charged,true);
 const ready=startSide(startSide(s,'enemy'),'ally');
 assert.equal(beam(ready).cells.length,9);
 const p=dispatch(ready,{op:'select',id:'a4'});
 const q=dispatch(p.raw,{op:'move',steps:p.menu.moves[0].steps});
 assert.ok(q.state.units.a4.charged);
 const spent=apply(q.raw,{id:'a4',type:'beam',dir:'E'}).state;
 assert.equal(startSide(startSide(spent,'enemy'),'ally').units.a4.charged,false);
 const near=start();
 Object.assign(near.units.a4,{charged:true,x:5,y:6});
 assert.equal(apply(near,{id:'a4',type:'attack',target:'e4'}).state.units.a4.charged,false);
});

test('A charged shot can destroy a warehouse and continue through the opening',()=>{
 const s=start();
 Object.assign(s.units.a4,{x:1,y:4});
 assert.equal(traceBeam(s,'a4','E').stop.x,2);
 s.units.a4.charged=true;
 const r=apply(s,{id:'a4',type:'beam',dir:'E'});
 assert.equal(r.state.buildingHp['2,4'],0);
 assert.ok(r.events[0].cells.some(c=>c.x>2));
});

test('Focus has no early damage, survives reload, rechecks occupancy, cancels if destroyed',()=>{
 const p=dispatch(start(),{op:'select',id:'a5'});
 const aim=p.menu.focus.find(c=>c.x===6&&c.y===8);
 assert.equal(aim.event.cells.length,10); // 3×3 and one extra fuel blast tile
 const q=dispatch(p.raw,{op:'act',cmd:aim.cmd});
 assert.deepEqual(q.frames[0].changes,[]);
 assert.deepEqual(q.raw.destroyedTanks,p.raw.destroyedTanks);
 const saved=dispatch(JSON.parse(JSON.stringify(q.raw)),{op:'restore'}).raw;
 const impact=resolveBarrages(saved,'ally');
 for(const h of aim.forecast)assert.equal(impact.state.units[h.id].hp,h.after);
 Object.assign(saved.units.e3,{x:12,y:9});
 const missed=resolveBarrages(saved,'ally');
 assert.equal(missed.state.units.e3.hp,5);
 assert.equal(missed.state.barrages.length,0);
 saved.units.a5.hp=0;
 assert.deepEqual(resolveBarrages(saved,'ally').frames,[]);
});

test('Five operations reproduce every turn-one aim, including terrain and delayed forecasts',()=>{
 let total=0;
 for(const mode of ['factory','dock','ridge','siege','frontier']){
  const s=start(mode);
  for(const u of Object.values(s.units).filter(v=>v.team==='ally')){
   const {menu,raw}=dispatch(s,{op:'select',id:u.id});
   for(const key of ['attack','beam','salvo','focus'])for(const aim of menu[key]??[]){
    if(!aim.cmd)continue;
    const {state,events}=apply(raw,aim.cmd);
    assert.deepEqual(events,[aim.event]);
    const next=key==='focus'?resolveBarrages(state,'ally').state:state;
    const changes=aim.forecast??aim.changes;
    for(const v of Object.values(raw.units)){
     const h=changes.find(c=>c.id===v.id);
     assert.equal(next.units[v.id].hp,h?.after??v.hp);
     assert.equal(next.units[v.id].shieldHp,h?.left??v.shieldHp);
    }
    for(const wall of aim.event.structures??[])assert.equal(next.buildingHp[wall.x+','+wall.y],wall.after);
    total++;
   }
  }
 }
 console.log('Forecast cases',total);
 assert.ok(total>100);
});
