import {packages} from '../mechs/packages.generated.mjs';

export {abilities} from './abilities.mjs';
// Old maps omit mech. The class key remains the default model ID for those saves.
export const roster=[
 {id:'line',type:'line',ability:'precision',name:'워든',trait:'정밀 사격',effect:'제자리 사격 피해 +1.'},
 {id:'shield',type:'shield',ability:'repair',name:'아이기스',trait:'장갑 복구',effect:'방어할 때 쉴드 1 회복(최대 2). 방어 중 받는 피해는 절반.'},
 {id:'scout',type:'scout',ability:'skirmish',name:'스트라이더',trait:'도약 유격',effect:'도약 후 본체가 손상된 적에게 피해 +1. 근접 공격 후 1칸 이탈 가능.'},
 {id:'cannon',type:'cannon',ability:'chain',name:'랜서',trait:'연쇄 관통',effect:'충전 빔이 맞힌 적 중 두 번째 적부터 피해 +1.'},
 {id:'tempest',type:'tempest',ability:'cluster',name:'템페스트',trait:'밀집 타격',effect:'미사일 범위 안에 적이 2기 이상이면 중심 피해 +1.'},
 {id:'sniper',type:'sniper',ability:'height',name:'워든 S',trait:'고지 점령',effect:'피격 기체보다 높은 칸에서 저격하면 피해 +1. 장거리 저격과 중첩된다.'},
 ...packages
];
const index=new Map(roster.map(m=>[m.id,m]));
export const mechOf=u=>u&&index.get(u.mech??u.type);
export const validMech=u=>!!u&&mechOf(u)?.type===u.type&&!!u.type;
export const hasAbility=(u,key)=>mechOf(u)?.ability===key;
export function packaged(u){const model=mechOf(u);return model?.model?model:null;}
export const artPath=(m,file)=>new URL('../../mechs/'+m.id+'/'+file,import.meta.url).href;
