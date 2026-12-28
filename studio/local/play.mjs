import {spawn} from 'node:child_process';
import {realpath} from 'node:fs/promises';
import {join} from 'node:path';

const error=(message,status)=>Object.assign(Error(message),{status});
let pending=false;

export async function playScene(root,scene){
 if(typeof scene!=='string'||!/^(0[1-9]|1[0-3])$/.test(scene))throw error('장면 01~13을 선택하세요.',400);
 if(pending)throw error('Alpha 2를 준비하고 있습니다.',409);
 pending=true;
 try{
  const cwd=join(await realpath(root),'godot','alpha2');
  const script=join(cwd,'launch.mjs');
  if(await realpath(script)!==script)throw error('Alpha 2 실행기 경로를 확인하세요.',409);
  await new Promise((resolve,reject)=>{
   const child=spawn(process.execPath,[script,'--studio-scene='+scene],{
    cwd,windowsHide:true,stdio:['ignore','ignore','pipe']
   });
   let tail='';
   child.stderr.setEncoding('utf8').on('data',chunk=>{tail=(tail+chunk).slice(-900)});
   child.once('error',reject);
   child.once('close',code=>code===0?resolve():reject(error('Alpha 2 시작 실패 · '+tail,500)));
  });
  return {scene,message:'Alpha 2 장면 '+scene+' 검수 창을 열었습니다. 진행 기록은 저장되지 않습니다.'};
 }finally{pending=false}
}
