// The chassis owns all pivot transforms and animation tracks. Parts supply
// only rigid geometry expressed in their parent joint's neutral basis (U).
const pair=(id,label)=>['L','R'].map((s,i)=>[id+s,label+(i?' R':' L')]);
export const slots=[
 ['weapon','무장 · 동작'],['head','머리'],['chest','흉갑'],...pair('shoulder','어깨'),
 ...pair('upper','상완'),...pair('forearm','전완'),...pair('hand','손'),
 ['waist','허리'],['thigh','허벅지'],['shin','종아리'],['feet','발'],
 ['back','등 장비'],['jets','추진기']
].map(([id,label])=>({id,label}));

// Authoring controls only. Recipes, socket transforms and motions keep the
// same individual slots, including asymmetric custom parts from old files.
export const groups=[
 ['weapon','무장 · 동작',['weapon']],
 ['head','머리',['head']],
 ['chest','흉갑',['chest']],
 ['shoulders','어깨',['shoulderL','shoulderR']],
 ['arms','팔 · 손',['upperL','upperR','forearmL','forearmR','handL','handR']],
 ['legs','하체',['waist','thigh','shin','feet']],
 ['propulsion','등 · 추진기',['back','jets']]
].map(([id,label,members])=>({id,label,members}));

export function slotOf({parent:p,name}){
 if(p?.startsWith('Pod_'))return 'weapon';
 if(name.startsWith('Cuisse_Visor'))return 'thigh';
 if(p.startsWith('Support_'))return 'handR';
 if(p==='neck')return 'head';
 if(p==='Hull'||name.startsWith('Belt_'))return 'waist';
 if(p==='waist'){
  if(/^Pack_(Elevator|Trunnion)/.test(name))return 'weapon';
  return name.startsWith('Pack_')?'back':'chest';
 }
 if(['weapon','bladeR','edgeL','edgeR','shieldPlate','cannon','lance'].includes(p)||
    /^(shield|claw|finger[0-2]|tip[0-2]|thumb|thumbTip)[LR]$/.test(p))return 'weapon';
 const side=p.at(-1);
 switch(p.slice(0,-1)){
  case 'pauldron':return 'shoulder'+side;
  case 'shoulder':return 'upper'+side;
  case 'wrist': case 'elbow':return 'forearm'+side;
  case 'grip':return 'hand'+side;
  case 'kneeGuard':case 'hip':return 'thigh';
  case 'knee':return /^(Calf(_Cowl)?|Jetpack_Bracket)(\.\d+)?$/.test(name)?'jets':'shin';
  case 'rollerDrive':case 'rollerGuide':case 'ankle':return 'feet';
  case 'booster':return 'back';
  case 'vector': case 'vernier': case 'jetMount': case 'nozzle':return 'jets';
 }
 throw Error('미분류 부품 '+p+'/'+name);
}

// A weapon set includes its contact markers, motion, and any required hardware.
export function incompatible(host,slot,donor){
 if(slot==='weapon'||host.key===donor.key)return '';
 // A reinforced version of the host has the same blade rails / shield seat.
 if(donor.markKind===host.kind&&/^(forearm|hand)/.test(slot))return '';
 if(host.kind==='cannon'&&['back','shoulderL'].includes(slot)&&!donor.cannonMount)return '어깨포의 승강부와 반동 공간 필요';
 if(host.kind==='scout'&&/^(forearm|hand)/.test(slot))return '양팔 전용 블레이드 레일 필요';
 if(host.kind==='shield'&&/^(forearm|hand)/.test(slot))return '방패 지지대와 타격용 건틀릿 필요';
 if(donor.kind==='shield'&&/^(forearmL|handL)$/.test(slot))return '대형 건틀릿과 소총 손잡이 간섭';
 if(donor.kind==='shield'&&host.kind==='scout'&&['chest','shoulderL','shoulderR'].includes(slot))return '경량 프레임의 팔 회전 범위 초과';
 if(host.kind==='cannon'&&donor.kind==='line'&&slot==='head')return '안테나와 포신 간섭';
 return '';
}
