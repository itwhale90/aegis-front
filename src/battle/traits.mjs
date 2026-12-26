import {mechOf,hasAbility} from './roster.mjs';
import {CLASSES} from './data.mjs';
import {mapOf,elevationAt} from '../maps/stages.mjs';

export {mechOf};

// The old flank drill has scripted damage thresholds. AI orders use tile maps only.
export const hasTraits=s=>!!s.mapId&&s.mapId!=='legacy';
export const tactical=s=>!!mapOf(s).tiles;
// A class sets shared rules. Each chassis or named variant also supplies its own trait.
export const classTraits={
 line:{name:'기본형',trait:'제압 사격',effect:'이동 후에도 명중한 적의 다음 턴 이동력 −1. 중첩되지 않는다.'},
 shield:{name:'방어형',trait:'차폐 장갑',effect:'관통 빔을 막고 같은 행이나 열에서 뒤쪽 아군을 향한 직사를 대신 맞는다. 곡사·근접은 제외.'},
 scout:{name:'기동형',trait:'도약 추진',effect:'일반 이동 후 최대 3칸을 도약하고 착지 후 공격할 수 있다.'},
 cannon:{name:'관통형',trait:'에너지 축적',effect:'한 턴 동안 자리를 지키면 다음 관통 빔의 피해 +1. 이동하면 충전이 해제된다.'},
 tempest:{name:'포격형',trait:'곡사 포격',effect:'미사일은 건물과 높은 지형을 넘어 떨어진다. 기본 소총은 직사한다.'},
 sniper:{name:'저격형',trait:'장거리 저격',effect:'실제 피격 기체까지 4칸 이상이면 저격 피해 +1.'}
};
export function roleText(s,u){
 const role=classTraits[u.type],mech=mechOf(u);
 return hasTraits(s)?role.name+' · '+role.trait+' — '+role.effect+' / '+mech.trait+' — '+mech.effect:CLASSES[u.type].description;
}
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
// Enemies commit each step immediately and have no pending move by attack time.
// Keep the same origin-based result on real and projected units.
export const comboReadyAt=(u,origin)=>hasAbility(u,'riposte')&&Math.abs(u.x-origin.x)+Math.abs(u.y-origin.y)>=2;
export function prepareCombo(u,origin){
 if(comboReadyAt(u,origin))u.comboReady=true;
 else delete u.comboReady;
 return u;
}
export function attackBonus(s,u,target){
 if(!hasTraits(s))return 0;
 if(hasAbility(u,'riposte'))return Number(!!u.comboReady);
 if(hasAbility(u,'charge')){
  const run=straightRun(s,u,target);
  return run>=3?2:run?1:0;
 }
 if(u.type==='sniper'){
  const far=Math.abs(u.x-target.x)+Math.abs(u.y-target.y)>=4;
  return Number(far)+Number(hasAbility(u,'height')&&elevationAt(s,u.x,u.y)>elevationAt(s,target.x,target.y));
 }
 if(hasAbility(u,'precision')&&!u.moved)return 1;
 if(hasAbility(u,'skirmish')&&u.travel==='jump'&&target.hp<CLASSES[target.type].hp)return 1;
 return 0;
}
export function guard(s,u){
 u.guarding=true;
 if(hasTraits(s)&&hasAbility(u,'repair'))u.shieldHp=Math.min(CLASSES.shield.shieldHp,(u.shieldHp??0)+1);
}
export function weaponDetail(s,u,mode){
 const c=CLASSES[u.type];
 if(!hasTraits(s))return '';
 if(mode==='beam')return u.charged&&!u.moved?'충전 3 · 관통 4':'기동 2 · 직선 9';
 if(mode==='salvo')return '중심 3~4 · 주변 2';
 if(hasAbility(u,'riposte'))return u.comboReady?'근접 3 · 적 이동 −1':'근접 2 · 2칸 이동 시 +1';
 if(hasAbility(u,'charge'))return u.moved?'직진 시 4~5':'피해 3 · 직진 강화';
 if(u.type==='sniper')return '4칸부터 +1 · 7칸';
 if(u.type==='line'&&mechOf(u)?.weapon?.attackKind==='melee')return '근접 '+(c.damage+Number(hasAbility(u,'precision')&&!u.moved))+' · 적 이동 −1';
 if(u.type==='line')return u.moved?'피해 2 · 이동 −1':'피해 3 · 이동 −1';
 if(u.type==='scout')return u.travel==='jump'?'손상 적 4 · 이탈':'피해 3 · 공격 후 이탈';
 if(u.type==='shield')return '피해 2 · 밀기';
 return '피해 '+(c.shotDamage??c.damage)+' · '+(c.shotRange??c.range)+'칸';
}
