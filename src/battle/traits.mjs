import {CLASSES,isRegulus} from './data.mjs';
import {mapOf} from '../maps/stages.mjs';

// Keep the original training scenarios and their scripted damage thresholds intact.
export const tactical=s=>!!mapOf(s).tiles;
const roles={
 regulus:'돌진 · 공격 직전 창 방향으로 직진한 거리가 1~2칸이면 피해 +1, 3칸 이상이면 +2',
 scout:'도약 참격 · 도약 후 손상된 적에게 피해 +1, 근접 공격 후 1칸 이탈 가능',
 line:'제압 사격 · 제자리 사격 시 적 기체에 피해 +1, 적의 다음 이동력 −1',
 shield:'전선 유지 · 빔 차단, 방어 시 쉴드 1 회복 및 피해 절반',
 cannon:'연쇄 관통 · 정지 충전 빔은 두 번째 적부터 피해 +1',
 tempest:'밀집 타격 · 적 2기 이상을 폭발 범위에 넣으면 중심 피해 +1'
};
export const roleText=(s,u)=>tactical(s)?roles[isRegulus(u)?'regulus':u.type]:CLASSES[u.type].description;
export function straightRun(s,u,target){
 const route=s.pendingMove;
 if(!u.moved||route?.id!==u.id)return 0;
 const {path}=route;
 const x=target.x-u.x,y=target.y-u.y;
 let length=0;
 for(let i=path.length-1;i>0;i--){
  const dx=path[i].x-path[i-1].x,dy=path[i].y-path[i-1].y;
  if(dx*y!==dy*x||dx*x+dy*y<=0)break;
  length+=Math.abs(dx)+Math.abs(dy);
 }
 return length;
}
export function attackBonus(s,u,target){
 if(!tactical(s))return 0;
 if(isRegulus(u)){
  const run=straightRun(s,u,target);
  return run>=3?2:run?1:0;
 }
 if(u.type==='line'&&!u.moved)return 1;
 if(u.type==='scout'&&u.travel==='jump'&&target.hp<CLASSES[target.type].hp)return 1;
 return 0;
}
export function guard(s,u){
 u.guarding=true;
 if(tactical(s))u.shieldHp=Math.min(CLASSES.shield.shieldHp,(u.shieldHp??0)+1);
}
export function weaponDetail(s,u,mode){
 const c=CLASSES[u.type];
 if(!tactical(s))return '';
 if(mode==='beam')return u.charged&&!u.moved?'충전 3 · 관통 4':'기동 2 · 직선 9';
 if(mode==='salvo')return '중심 3~4 · 주변 2';
 if(isRegulus(u))return u.moved?'직진 시 4~5':'피해 3 · 직진 강화';
 if(u.type==='line')return u.moved?'피해 2 · 4칸':'피해 3 · 이동 −1';
 if(u.type==='scout')return u.travel==='jump'?'손상 적 4 · 이탈':'피해 3 · 공격 후 이탈';
 if(u.type==='shield')return '피해 2 · 밀기';
 return '피해 '+(c.shotDamage??c.damage)+' · '+(c.shotRange??c.range)+'칸';
}
