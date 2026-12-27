import {featherPaths} from '../../web/src/mechs/feather.mjs';
import {roenMarks,duchyPaths} from '../../web/src/mechs/roen-marks.mjs';

// Keep the original feather ID so old recipes select the same mirrored geometry.
const nation='로엔 공국';
export const roenHeraldry=[
 ...roenMarks.map(([code,id,name,,paths])=>({
  id:'crest-roen-'+id,nation,code,paths,
  label:code+' · '+name+(code==='F'?' 국장':''),
  short:code==='F'?'수호익 국장':name,
  ...(code==='E'?{hole:1}:{})
 })),
 {id:'feather',nation,code:'R',label:'R · 백익기사단 깃털 (레귤루스)',short:'백익기사단',paths:featherPaths},
 {id:'duchy',nation,code:'L',label:'L · 수호의 검 (레오니스)',short:'레오니스',paths:duchyPaths,hole:3}
];

// The first four nations are workshop examples, independent of story factions.
// One ink per crest. Paths use the same 32×32 face as the Regulus feather.
// Leave open channels between polygons so the armor itself forms the cutouts.
const pair=left=>[left,left.map(([x,y])=>[32-x,y]).reverse()];
export const heraldry=[
 {
  id:'crest-wingblade',nation:'벨카 연방',label:'익검',
  paths:[
   [[16,1],[20,9],[18,23],[16,31],[14,23],[12,9]],
   ...pair([[1,4],[10,10],[11,16],[5,13],[7,16],[11,19],[12,25],[5,19]])
  ]
 },
 {
  id:'crest-thunder',nation:'벨카 연방',label:'뇌격',
  paths:[
   [[17,1],[27,1],[18,12],[26,12],[8,31],[13,18],[6,18]],
   [[1,6],[11,6],[8,11],[4,11]],
   [[21,21],[31,21],[27,26],[16,26]]
  ]
 },
 {
  id:'crest-anchor',nation:'해양 동맹',label:'해신',
  paths:[
   [[16,1],[22,9],[18,8],[18,22],[25,18],[22,16],[31,12],[29,23],[27,21],
    [16,31],[5,21],[3,23],[1,12],[10,16],[7,18],[14,22],[14,8],[10,9]]
  ]
 },
 {
  id:'crest-corsair',nation:'해양 동맹',label:'쾌속선',
  paths:[
   [[19,2],[14,18],[2,18]],
   [[21,6],[29,15],[18,18]],
   [[1,21],[15,21],[31,18],[23,26],[8,26]],
   [[11,28],[21,28],[17,31],[14,31]]
  ]
 },
 {
  id:'crest-hart',nation:'삼림 공국',label:'백록',
  paths:[
   ...pair([[1,3],[6,9],[9,10],[7,1],[12,6],[13,15],[7,14],[3,11]]),
   [[4,16],[12,18],[16,14],[20,18],[28,16],[21,23],[18,31],[14,31],[11,23]]
  ]
 },
 {
  id:'crest-ranges',nation:'삼림 공국',label:'연봉',
  paths:[
   [[1,25],[11,5],[17,16],[14,21],[11,15],[6,25]],
   [[12,29],[23,10],[31,25],[25,25],[23,20],[18,29]],
   [[16,5],[20,1],[24,5],[20,9]]
  ]
 },
 {
  id:'crest-polaris',nation:'설원 연합',label:'북극성',
  paths:[
   [[16,1],[20,12],[31,16],[20,20],[16,31],[12,20],[1,16],[12,12]],
   ...pair([[3,3],[11,6],[10,10],[6,11]]),
   ...pair([[3,29],[6,21],[10,22],[11,26]])
  ]
 },
 {
  id:'crest-eclipse',nation:'설원 연합',label:'월식',
  paths:[
   [[17,1],[9,7],[7,15],[10,22],[18,25],[25,23],[30,18],[28,25],[21,30],
    [12,30],[5,26],[1,19],[1,12],[5,5],[12,1]],
   [[22,3],[25,10],[31,12],[25,15],[22,21],[19,15],[12,12],[19,10]]
  ]
 },
 {
  id:'crest-empire',nation:'발테르 제국',label:'쌍두 독수리 국장',short:'쌍두 독수리',
  // art/factions/empire.svg at shield scale. Keep the beaks and split tail,
  // omitting the subpixel eye holes and widening the central gap.
  paths:pair([[15,30],[12,27],[12,20],[10,22],[10,18],[12,16],[12,12],
   [8,16],[8,23],[5,27],[5,16],[1,20],[1,10],[9,10],[7,8],[4,7.5],
   [2,9.5],[2,7],[5,6],[6,5],[13,4],[11,6],[15,10],[15,13],[13,12],[15,15]])
 }
];
