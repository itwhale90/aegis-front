import {mechOf} from './roster.mjs';
export const MAX_TURN=10;
export const SAVE_VERSION=7;
export const DIRS={N:[0,-1],E:[1,0],S:[0,1],W:[-1,0]};
export const CLASSES={
 tempest:{name:'템페스트',label:'TEMPEST',hp:5,move:3,range:4,damage:2,attackName:'소총 사격',skill:'미사일 일제사격',salvoRange:6,centerDamage:3,splashDamage:2,color:'#84edcf',description:'소총 피해 2 · 미사일 중심 3 / 인접 2 · 적과 건물 피격'},
 shield:{name:'방패기',label:'AEGIS',hp:6,shieldHp:2,move:3,range:1,damage:2,attackKind:'bash',attackName:'방패 밀치기',color:'#6dddc3',skill:'방어',description:'높은 체력 · 빔을 받아 뒤를 보호 · 방어 시 피해 절반'},
 scout:{name:'기동기',label:'STRIDER',hp:5,move:5,range:1,damage:3,attackKind:'melee',attackName:'황색 빔 검',color:'#ffd27a',skill:'도약',description:'근접 3 · 이동 5 + 도약 3 후 공격 · 낮은 체력'},
 line:{name:'전열기',label:'WARDEN',hp:6,move:4,range:4,damage:2,color:'#91baff',description:'5연사 · 총 피해 2 · 사거리 4'},
 sniper:{name:'워든 S',label:'WARDEN S',chassis:'line',hp:4,move:3,range:7,damage:2,attackName:'저격 사격',color:'#8fd9f4',description:'단일 직사 · 4칸부터 +1 · 고지에서 +1'},
 cannon:{name:'관통기',label:'LANCER',hp:4,move:2,range:9,damage:3,weakDamage:2,shotRange:2,shotDamage:1,color:'#dcabff',skill:'관통 빔',description:'기동 빔 2 · 준비 빔 3 · 직선 사거리 9'}
};

// A weapon variant can reuse one chassis across the atlas, flight and 3D renderers.
export const chassis=type=>CLASSES[type]?.chassis??type;
// Named machines can swap a weapon without changing class movement or traits.
export const weaponFor=u=>mechOf(u)?.weapon??CLASSES[u.type];
export const isRegulus=u=>u?.mech==='05-regulus';
export function attackName(u){
 const mech=mechOf(u);
 const powered=mech?.ability==='riposte'?u.comboReady:u.moved;
 return (powered&&mech?.movingAttack)||mech?.attack||CLASSES[u.type].attackName||(u.type==='line'?'5연사':'기본 사격');
}
