import {initial,CLASSES,W,H,DIRS,terrain} from './data.mjs';
export const SAVE_KEY='aegis-front:v1';
const point=p=>p&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.x<W&&p.y>=0&&p.y<H;
const shield=v=>v===null||v===undefined||(DIRS[v.dir]&&Number.isInteger(v.charge)&&v.charge>0&&v.charge<=2);
export function valid(s){
 if(!(s?.version===1&&s.phase==='player'&&Number.isInteger(s.turn)&&s.turn>0&&s.units&&Object.keys(s.units).length===9))return false;
 if(!Object.entries(s.units).every(([id,u])=>u&&id===u.id&&CLASSES[u.type]&&['ally','enemy'].includes(u.team)&&Number.isFinite(u.hp)&&u.hp>=0&&u.hp<=CLASSES[u.type].hp&&point(u)&&shield(u.shield)))return false;
 if(!Array.isArray(s.log)||!s.log.every(l=>typeof l==='string')||s.objective?.x!==10||s.objective?.y!==4)return false;
 if(s.selected!==null&&!s.units[s.selected])return false;
 if(![null,'victory','defeat'].includes(s.outcome))return false;
 const occupied=Object.values(s.units).filter(u=>u.hp>0).map(u=>`${u.x},${u.y}`);
 if(new Set(occupied).size!==occupied.length)return false;
 if(s.pendingMove){
  const p=s.pendingMove,u=s.units[p.id];
  if(!u||u.team!=='ally'||u.hp<=0||u.acted||!u.moved||!point(p.origin)||!shield(p.origin.shield)||terrain(p.origin.x,p.origin.y)==='wreck')return false;
  if(!Array.isArray(p.path)||p.path.length<2||p.path.length>CLASSES[u.type].move+1||!p.path.every(point))return false;
  if(p.path[0].x!==p.origin.x||p.path[0].y!==p.origin.y||p.path.at(-1).x!==u.x||p.path.at(-1).y!==u.y)return false;
  if(p.path.some((v,i)=>i>0&&Math.abs(v.x-p.path[i-1].x)+Math.abs(v.y-p.path[i-1].y)!==1))return false;
 }
 return true;
}
export function load(storage){try{const raw=storage.getItem(SAVE_KEY);if(!raw)return {state:initial()};const s=JSON.parse(raw);if(!valid(s))return {state:initial(),warning:'저장 형식이 맞지 않습니다. 기존 저장은 덮어쓰지 않습니다.'};return {state:{...s,mode:['move','attack','jump','suppress','beam','shield','wait'].includes(s.mode)?s.mode:'move'}};}catch{return {state:initial(),warning:'저장 데이터를 읽지 못했습니다. 기존 저장은 덮어쓰지 않습니다.'};}}
export function save(storage,s,draft){try{storage.setItem(SAVE_KEY,JSON.stringify(draft?{...s,draft}:s));return true;}catch{return false;}}
