import test from 'node:test';
import assert from 'node:assert/strict';
import {battleScene} from '../../web/src/render/render.mjs';
import {elevationInitial} from '../../core/maps/stages.mjs';
import {boardProjection} from '../../web/src/camera/board-projection.mjs';

test('relay walls mask team rings with the hull and release them after rotation',()=>{
 const state=elevationInitial();
 function scene(rotation,view='angled'){
  const ui={view,rotation,cellSize:72,busy:true,dir:'E'};
  return battleScene(state,ui,boardProjection(state,view,rotation),true).markup;
 }
 const view=scene(1);
 for(const [id,shape] of [['a2','ellipse'],['e3','polygon'],['a1','ellipse']]){
  const mask='mask="url(#cover-'+id+')"';
  assert.ok(view.includes('<'+shape+' '+mask+' class="team-ring"'));
  assert.ok(view.includes('class="covered-hull" '+mask));
 }
 for(const clear of [scene(2.5),scene(1,'flat')]){
  assert.doesNotMatch(clear,/mask="url\(#cover-/);
  assert.equal(clear.match(/class="team-ring"/g).length,7);
 }
});
