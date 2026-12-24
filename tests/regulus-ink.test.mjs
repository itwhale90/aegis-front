import test from 'node:test';
import assert from 'node:assert/strict';
import {paintPixels} from '../src/regulus-ink.mjs';

function surface(){
 const n=11,p=new Uint8Array(n*n*4),out=new Uint8ClampedArray(p.length);
 const set=(x,y,id,depth=100,light=140)=>p.set([id,light,depth,255],4*(y*n+x));
 const get=(x,y)=>Array.from(out.slice(4*((n-1-y)*n+x),4*((n-1-y)*n+x)+4));
 const draw=()=>paintPixels(p,[null,'emblem','amber','ivory','crimson','core'],out,n);
 return {set,get,draw};
}
const ink=[9,6,21,255];
test('R7 · 바깥 두 픽셀만 칠하고 화면 끝에서 반대쪽 줄로 번지지 않는다',()=>{
 const {set,get,draw}=surface();
 set(0,3,4);draw();
 assert.deepEqual(get(1,3),ink);assert.deepEqual(get(2,3),ink);
 assert.equal(get(3,3)[3],0);assert.equal(get(10,2)[3],0);
 assert.equal(get(0,5)[3],255);assert.equal(get(0,6)[3],0);
});
test('R7 · 같은 색 장갑은 뒤쪽에만 경계가 생기고 한 픽셀 렌즈와 문양은 살아남는다',()=>{
 const {set,get,draw}=surface();
 set(1,5,4);set(2,5,4,124);
 set(5,5,2);set(6,5,3,120);set(7,5,5);set(8,5,1);
 draw();
 assert.deepEqual(get(1,5),ink);assert.notDeepEqual(get(2,5),ink);
 assert.ok(get(5,5)[0]===255&&get(5,5)[1]>100);
 assert.ok(get(7,5)[1]>get(5,5)[1]);
 assert.deepEqual(get(8,5),[255,196,94,255]);
});
test('R7 · 같은 장갑의 연속적인 조도 변화가 다섯 색으로 제한된다',()=>{
 const {set,get,draw}=surface();
 for(let y=2;y<9;y++)for(let x=1;x<=9;x++)set(x,y,4,100,(x-1)*31);
 draw();
 assert.equal(new Set(Array.from({length:9},(_,i)=>get(i+1,5).join())).size,5);
});
