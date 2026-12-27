import test from 'node:test';
import assert from 'node:assert/strict';
import {pixelStudy} from '../../tools/warden/warden-pixels.mjs';

test('워든의 부품 경계는 뒤쪽에만 그리며 그림자와 독립적으로 조절된다',()=>{
 const n=10,data=new Uint8ClampedArray(n*n*4),ids=new Uint8Array(data.length);
 for(let i=0;i<n*n;i++){
  data.set([210,190,180,255],4*i);
  ids.set(i%n<5?[1,100,0,255]:[2,125,0,255],4*i);
 }
 const sample=(key,x,opts={})=>pixelStudy({width:n,data},ids,key,
  {brightness:86,inner:1,outer:2,shadow:60,shine:0,...opts})[(50+x)*4];
 assert.ok(sample('G',4)<sample('F',4));
 assert.equal(sample('G',5),sample('F',5));
 assert.equal(sample('G',4,{inner:0}),sample('F',4));
 assert.ok(sample('H',3)<sample('G',3));
 assert.equal(sample('H',3,{shadow:0}),sample('G',3));
 assert.ok(sample('H',5,{shine:95})>sample('G',5));
});
