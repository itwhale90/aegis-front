import {assign} from '../paint-schemes.mjs';

// Each group refers to the donor's unpainted material. Swaps are simultaneous.
// Unlisted regions retain their original colours, including lenses and crests.
const main='crimson',sub='steel',trim='ivory',white='ceramic';
const panels={
 shoulders:['shoulderL','shoulderR'],arms:['upperL','upperR'],
 cuffs:['forearmL','forearmR'],hands:['handL','handR']
};
export const patterns=[
 {id:'01',name:'기존 단색 중심형',note:'원래 조합과 도색',map:[]},
 {id:'02',name:'균형 투톤형',note:'가슴과 어깨, 골반과 무릎을 교차 배색',map:[
  ['head chest shin',sub,main],['shoulders hands arms waist',main,sub],
  ['cuffs feet',main,sub],['cuffs feet',sub,main],
  ['thigh waist',trim,sub],['thigh',main,sub],['back',sub,trim],
  ['weapon',main,sub],['weapon',sub,main]
 ]},
 {id:'03',name:'상체 강조형',note:'어깨와 가슴에 주색 집중',map:[
  ['chest shoulders cuffs',sub,main],['waist thigh shin feet jets weapon hands',main,sub],
  ['waist thigh jets',trim,sub],['head',main,white],['head',sub,white],['shin',sub,main],
  ['shin',trim,main],['feet',sub,main]
 ]},
 {id:'04',name:'하체 강조형',note:'어두운 상체 아래로 이어지는 주색',map:[
  ['head chest shoulders cuffs arms back hands weapon',main,sub],
  ['thigh shin feet jets',sub,main],['thigh',trim,main],['feet',main,sub],['shin',main,sub],
  ['shoulders chest',sub,white],['back',trim,main],['cuffs',sub,main]
 ]},
 {id:'05',name:'공통 백색 장갑형',note:'투구와 전완, 허벅지에 공통 백색',map:[
  ['head cuffs thigh',main,white],['head thigh cuffs',sub,white],
  ['thigh waist',trim,white],['chest',sub,white],['feet hands arms',main,sub],
  ['shoulders',sub,white],['shin',trim,sub],['weapon',main,sub]
 ]},
 {id:'06',name:'다크 밀리터리형',note:'짙은 외장과 제한된 식별색',map:[
  ['head chest arms hands cuffs waist thigh shin feet weapon back jets',main,sub],
  ['head shoulders waist thigh shin jets cuffs',trim,sub],
  ['back',trim,main],['cuffs',sub,main],['shin',sub,main],
  ['chest',sub,main],['shoulders',main,sub],['shoulders',sub,main],
  ['weapon',trim,main]
 ]},
 {id:'07',name:'주인공 기체형',note:'밝은 몸체와 선명한 견갑, 강조색 장비',map:[
  ['head chest thigh shin',main,white],['head chest thigh',sub,white],
  ['thigh',trim,white],['shoulders',sub,trim],['cuffs',main,trim],
  ['waist',main,sub],['feet',sub,main],['weapon',main,trim],['back',sub,trim]
 ]},
 {id:'08',name:'비대칭 포인트형',note:'한쪽 견갑과 반대편 팔에 밝은 장갑',map:[
  ['shoulderL forearmR',main,white],
  ['shoulderR forearmL',sub,main],['upperL handR',main,sub],
  ['back',main,sub],['thigh waist',trim,sub],['shin',sub,main],
  ['head',main,sub],['weapon',main,sub],['back',sub,main]
 ]}
];
// Use the original national palette throughout. Only the location of the two
// armour tones changes. Broad thigh and hip inserts no longer use trim paint.
export const duos=[
 {id:'A',name:'주색 중심형',note:'주색 외장과 보조색 연결부',map:[
  ['arms hands',main,sub],['thigh waist',trim,main],['thigh shin',sub,main]
 ]},
 {id:'B',name:'균형형',note:'견갑과 허벅지에 보조색',map:[
  ['shoulders thigh arms hands',main,sub],['shoulders',sub,main],['thigh waist',trim,sub],
  ['feet',sub,main],['feet',main,sub],['weapon',main,sub],['back',sub,main]
 ]},
 {id:'C',name:'중앙 집중형',note:'투구부터 골반까지 주색 연결',map:[
  ['head chest waist thigh',sub,main],['waist thigh',trim,main],
  ['shoulders cuffs arms hands feet weapon',main,sub],['shoulders',sub,main],['shin',main,sub],['shin',sub,main]
 ]},
 {id:'D',name:'외곽 강조형',note:'어깨와 전완, 정강이에 주색',map:[
  ['chest waist thigh arms hands',main,sub],['waist thigh',trim,sub],['cuffs shin shoulders',sub,main],
  ['back',main,sub],['back',sub,main],['chest',sub,main],['weapon',sub,main]
 ]},
 {id:'E',name:'상하 교차형',note:'인접한 장갑을 번갈아 배색',map:[
  ['shoulders waist shin hands',main,sub],['shoulders shin chest arms feet',sub,main],
  ['waist',trim,sub],['thigh',trim,main],['feet',main,sub],['cuffs',sub,main],
  ['back',main,sub],['back',sub,main]
 ]},
 {id:'F',name:'장갑 분할형',note:'기본 · 장갑 곡면을 따라 나눈 두 색',map:[
  ['thigh waist',trim,sub],['hands arms',main,sub]
 ]}
];
// The same placements cover different areas on a wide shield, cloak and wing.
// Adjust the supporting panels per silhouette without changing palette values.
const balance={
 light:{B:[['weapon',main,main]],C:[['thigh',sub,sub]],D:[['feet',sub,main],['waist',main,main]],
  E:[['thigh',sub,main]],F:[['waist',sub,main]]},
 standard:{A:[['head',sub,main]],C:[['weapon',main,main]],D:[['feet',sub,main]],
  E:[['weapon',sub,main]],F:[['thigh',trim,main]]},
 heavy:{A:[['feet',sub,main],['feet',main,sub]],B:[['weapon',main,main]],
  C:[['back jets',sub,main],['shin',main,main]],D:[['chest weapon',sub,sub]],
  E:[['weapon',main,sub]],F:[['waist',trim,main]]}
};
export const defaultPattern='F';
export function patternRecipe(id,recipe){
 const pattern=patterns.find(p=>p.id===id)??duos.find(p=>p.id===id);
 if(!pattern)throw Error('미등록 도색 패턴');
 const r=structuredClone(recipe);
 if(id==='F')r.panelStyle='faceted';
 else delete r.panelStyle;
 delete r.assignments;
 if(id==='08')r.mark.color=r.colors.steel;
 for(const [groups,from,to] of pattern.map.concat(balance[r.frame]?.[id]??[])){
  for(const group of groups.split(' ')){
   for(const key of panels[group]??[group])assign(r,key,from,to);
  }
 }
 return r;
}

// A recipe is self-contained. Recognise a layout even after a JSON round trip
// or manual edits, without a second, potentially stale pattern field.
function layout(r){
 return JSON.stringify([r.panelStyle,Object.entries(r.assignments??{}).flatMap(([slot,row])=>
  Object.entries(row).map(([from,to])=>[slot,from,to])).sort()]);
}
export function patternOf(recipe,choices=[...duos,patterns[0]]){
 const key=layout(recipe);
 return choices.find(p=>layout(patternRecipe(p.id,recipe))===key)?.id;
}
