import {test} from 'node:test';
import assert from 'node:assert/strict';
import {placeMenu,overlapArea} from '../../web/src/ui/menu-layout.mjs';
test('546 화면에서 공격자와 적이 양옆에 있어도 둘을 모두 피한다',()=>{
 const zones=[{x:175,y:405,width:54,height:62},{x:345,y:405,width:54,height:62}];
 const r=placeMenu({viewport:{width:546,height:836},width:194,height:150,anchor:{x:372,y:435},protectedRects:zones});
 assert.ok(zones.every(z=>overlapArea(r,z)===0));assert.ok(r.x>=8&&r.x+r.width<=538&&r.y>=8&&r.y+r.height<=828);
});
test('가로·세로 빔 사선과 source/target를 함께 피하고 같은 입력의 배치는 같다',()=>{
 for(const line of [{x:10,y:340,width:510,height:14},{x:270,y:240,width:14,height:400}]){
  const input={viewport:{width:546,height:836},width:194,height:90,anchor:{x:400,y:350},protectedRects:[{x:12,y:320,width:50,height:55},{x:380,y:320,width:50,height:55}],corridors:[line]};
  const r=placeMenu(input);assert.equal(overlapArea(r,line),0);assert.ok(input.protectedRects.every(z=>!overlapArea(r,z)));assert.deepEqual(placeMenu(input),r);
 }
});
test('화면 모서리와 작은 화면에서도 메뉴를 화면 안에 유지한다',()=>{
 for(const viewport of [{width:320,height:568},{width:546,height:836},{width:1440,height:900}])for(const anchor of [{x:0,y:0},{x:viewport.width,y:viewport.height}]){
  const r=placeMenu({viewport,width:194,height:250,anchor});assert.ok(r.x>=8&&r.y>=8&&r.x+r.width<=viewport.width-8&&r.y+r.height<=viewport.height-8);
 }
});
