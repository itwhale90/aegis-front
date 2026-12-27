import test from 'node:test';
import assert from 'node:assert/strict';
import {paintPixels} from '../../mechs/05-regulus/05-motion/ink.mjs';

function surface(){
 const n=11,p=new Uint8Array(n*n*4),out=new Uint8ClampedArray(p.length);
 const set=(x,y,id,depth=100,light=140)=>p.set([id,light,depth,255],4*(y*n+x));
 const get=(x,y)=>Array.from(out.slice(4*((n-1-y)*n+x),4*((n-1-y)*n+x)+4));
 const draw=lines=>paintPixels(p,[null,'emblem','amber','ivory','crimson','core'],out,n,false,false,false,lines);
 return {set,get,draw};
}
const ink=[9,6,21,255];
test('표면 255개를 넘겨도 뒤쪽 장갑이 같은 번호의 앞쪽 장갑과 구별된다',()=>{
 const draw=(low,alpha)=>{
  const tones=Array(259).fill('crimson');
  tones[3]=tones[256]='ivory';
  const out=new Uint8ClampedArray(4);
  paintPixels(new Uint8Array([low,140,110,alpha]),tones,out,1);
  return [...out];
 };
 assert.deepEqual(draw(1,254),draw(3,255));
 assert.deepEqual(draw(3,254),draw(255,255));
 assert.notDeepEqual(draw(3,254),draw(3,255));
 assert.equal(draw(0,0)[3],0);
});
test('선 굵기 · 외곽과 부품 선을 독립 조정하고 0에서 끄거나 기본값으로 복원한다',()=>{
 const {set,get,draw}=surface();
 for(let x=0;x<=4;x++)set(x,5,4);
 set(5,5,3);
 draw();
 const original=Array.from({length:11},(_,x)=>get(x,5));
 draw({outer:0,inner:2});
 assert.equal(get(6,5)[3],0);
 assert.deepEqual(get(3,5),ink);
 assert.notDeepEqual(get(2,5),ink);
 draw({outer:6,inner:0});
 assert.deepEqual(get(5,0),ink);
 assert.equal(get(10,0)[3],0);
 assert.notDeepEqual(get(4,5),ink);
 draw({outer:0,inner:0});
 assert.equal(get(5,0)[3],0);
 assert.notDeepEqual(get(4,5),ink);
 draw({outer:2,inner:1});
 assert.deepEqual(Array.from({length:11},(_,x)=>get(x,5)),original);
});
test('굵은 부품 선 · 깊이 차는 뒤쪽에만 그리고 발광부와 문양은 보존한다',()=>{
 const {set,get,draw}=surface();
 for(let x=0;x<=8;x++)set(x,5,4,x<5?100:120);
 set(2,5,5);set(3,5,1);
 draw({outer:0,inner:4});
 assert.deepEqual(get(1,5),ink);
 assert.notDeepEqual(get(0,5),ink);
 assert.notDeepEqual(get(5,5),ink);
 assert.equal(get(2,5)[0],255);
 assert.deepEqual(get(3,5),[255,196,94,255]);
});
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
