import {frames} from './humanoid-frame.mjs';

export const fields=[
 ['span','어깨 너비',85,120],
 ['depth','몸통 두께',75,125],
 ['waist','허리 폭',75,125],
 ['arm','팔 길이',95,120],
 ['leg','다리 길이',85,120]
];
export const storageKey='aegis-front:frame-lab:v1';
export function preset(p){
 return {base:p.id,span:Math.round(100*p.span/frames[0].span),
  depth:Math.round(100*(p.depth??1)),waist:Math.round(100*(p.waist??p.core)),
  arm:Math.round(100*p.arm),leg:Math.round(100*p.leg)};
}
export function dimensions(d){
 const p=frames.find(f=>f.id===d.base);
 const values=Object.fromEntries(fields.map(([k])=>[k,d[k]/100]));
 // Keep the original joint interval when its displayed percentage is rounded.
 values.span=d.span===preset(p).span?p.span:values.span*frames[0].span;
 return values;
}
function valid(d){
 return frames.some(p=>p.id===d?.base)&&fields.every(([k,,lo,hi])=>
  Number.isInteger(d[k])&&d[k]>=lo&&d[k]<=hi);
}
export function parseProfiles(raw){
 if(raw===null)return {version:1,draft:preset(frames.find(p=>p.id==='W')),saved:[]};
 const data=JSON.parse(raw);
 if(data?.version!==1||!valid(data.draft)||!Array.isArray(data.saved)||
  !data.saved.every(s=>valid(s)&&typeof s.name==='string'&&s.name.trim()&&s.name.length<=32)){
  throw Error('저장된 체형을 읽을 수 없습니다.');
 }
 return data;
}
