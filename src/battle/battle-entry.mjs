import {factoryOperation,redCompanyBattle} from '../maps/stages.mjs';
import {load,SAVE_KEY} from './storage.mjs';
import {DRAFT,testBattle} from '../maps/map-design.mjs';

const other='aegis-front:other-battle:v1';
const redCompany='aegis-front:red-company:v1';
export function battleSlot(storage,mapId){
 const key=mapId==='red-company'?redCompany:!mapId||mapId==='factory'?SAVE_KEY:other;
 return {
  getItem:k=>storage.getItem(k===SAVE_KEY?key:k),
  setItem:(k,v)=>storage.setItem(k===SAVE_KEY?key:k,v)
 };
}
export function openBattle(storage,field){
 if(field==='test'){
  const design=JSON.parse(sessionStorage.getItem(DRAFT));
  return {state:testBattle(design),retry:()=>testBattle(design)};
 }
 if(field==='red-company'){
  const result=load(battleSlot(storage,field),redCompanyBattle);
  if(result.state.mapId===field)return result;
  return {state:redCompanyBattle(),warning:'적색 중대 저장을 읽지 못해 자동 저장을 중지했습니다.'};
 }
 const current=load(storage);
 if(current.warning)return current;
 try{
  if(current.state.mapId!=='factory'){
   const raw=storage.getItem(SAVE_KEY);
   storage.setItem(other,raw);
   storage.setItem(SAVE_KEY,JSON.stringify(factoryOperation()));
  }
  if(field==='resume'&&storage.getItem(other))return load(battleSlot(storage,field));
  return current.state.mapId==='factory'?current:load(storage);
 }catch{return {...current,warning:'기존 저장을 보존하기 위해 자동 저장을 중지했습니다.'};}
}
