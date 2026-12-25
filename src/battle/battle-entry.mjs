import {factoryBattle} from '../maps/stages.mjs';
import {load,SAVE_KEY} from './storage.mjs';
import {DRAFT,testBattle} from '../maps/map-design.mjs';

const other='aegis-front:other-battle:v1';
export function battleSlot(storage,alternate){
 return {
  getItem:k=>storage.getItem(k===SAVE_KEY&&alternate?other:k),
  setItem:(k,v)=>storage.setItem(k===SAVE_KEY&&alternate?other:k,v)
 };
}
export function openBattle(storage,field){
 if(field==='test'){
  const design=JSON.parse(sessionStorage.getItem(DRAFT));
  return {state:testBattle(design),retry:()=>testBattle(design)};
 }
 const current=load(storage);
 if(current.warning)return current;
 try{
  if(current.state.mapId!=='factory'){
   const raw=storage.getItem(SAVE_KEY);
   storage.setItem(other,raw);
   storage.setItem(SAVE_KEY,JSON.stringify(factoryBattle()));
  }
  if(field==='resume'&&storage.getItem(other))return load(battleSlot(storage,true));
  return current.state.mapId==='factory'?current:load(storage);
 }catch{return {...current,warning:'기존 저장을 보존하기 위해 자동 저장을 중지했습니다.'};}
}
