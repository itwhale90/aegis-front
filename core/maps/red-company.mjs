import {legend} from './factory-map.mjs';

// Shared v2 deployment for the web battle and the Alpha mission selector.
export function redCompanyDesign(){
 const tiles=[
  'GGGGGGGGGGGG',
  '..D....c..R.',
  '============',
  '...c....T...',
  '==========P=',
  '....r..c..S.',
  '============',
  '..c..D...r..',
  'GGGGGGGGGGGG'
 ].map(row=>Array.from(row,c=>legend[c]));
 return {
  version:2,name:'벨카 연방 · 적색 중대',objective:{x:10,y:4},
  tiles,heights:tiles.map(row=>row.map(()=>0)),
  positions:{
   a1:{x:2,y:4,team:'ally',type:'line',mech:'37-flint'},
   a2:{x:3,y:6,team:'ally',type:'shield',mech:'38-crag'},
   a3:{x:1,y:6,team:'ally',type:'scout',mech:'39-swift'},
   a4:{x:1,y:2,team:'ally',type:'cannon',mech:'40-spire'},
   e1:{x:6,y:4,team:'enemy',type:'line'},
   e2:{x:6,y:2,team:'enemy',type:'scout'},
   e3:{x:9,y:2,team:'enemy',type:'shield'},
   e4:{x:10,y:6,team:'enemy',type:'cannon'}
  }
 };
}
