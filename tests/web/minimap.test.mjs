import {test} from 'node:test';
import assert from 'node:assert/strict';
import {minimapView,minimapPoint} from '../../web/src/camera/minimap.mjs';

test('미니맵 화면 영역은 카메라 중심과 현재 배율로 표시하고 맵 경계에서 자른다',()=>{
 const map={width:20,height:15};
 assert.deepEqual(minimapView(map,{left:1000,top:750},{width:800,height:500},100),{x:6,y:5,width:8,height:5});
 assert.deepEqual(minimapView(map,{left:0,top:0},{width:800,height:500},100),{x:0,y:0,width:4,height:2.5});
 assert.deepEqual(minimapView(map,{left:2000,top:1500},{width:800,height:500},100),{x:16,y:12.5,width:4,height:2.5});
});
test('전체 보기는 맵 전체, 부분 가림은 실제 창에서 보이는 지도 부분만 표시한다',()=>{
 const map={width:20,height:15};
 assert.deepEqual(minimapView(map,{left:200,top:150},{width:1000,height:800},20),{x:0,y:0,width:20,height:15});
 assert.deepEqual(minimapView(map,{left:1000,top:750},{width:800,height:500,clip:{x:0,y:100,width:800,height:300}},100),{x:6,y:6,width:8,height:3});
});
test('미니맵 클릭은 화면 위치를 맵 좌표로 바꾸고 가장자리 밖을 보정한다',()=>{
 const rect={left:100,top:200,width:200,height:150};
 assert.deepEqual(minimapPoint({x:285,y:275},rect,{width:20,height:15}),{x:18.5,y:7.5});
 assert.deepEqual(minimapPoint({x:-10,y:1000},rect,{width:20,height:15}),{x:0,y:15});
 assert.deepEqual(minimapPoint({x:200,y:275},rect,{width:12,height:9}),{x:6,y:4.5});
});
