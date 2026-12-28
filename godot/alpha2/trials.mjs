import {designation} from './service.mjs';
// Alpha 2 field tests. Kept separate from the generated roster and the web atlas.
const heron={
 action:'tactical',playable:true,scale:.016,color:'ffc15c',jet:'72e4ff',
 motion:{drive:'roller',axles:{rollerDrive:6,rollerGuide:2.5}},
 clips:{idle:'hover',move:'dash',attack:'attack',hit:'hit',down:'down'}
};
const sockets={
 chest:{node:'waist',offset:[0,8,17]},jets:[],
 feet:['L','R'].map(side=>({node:'ankle'+side,offset:[0,-11,0]}))
};
const plate={axis:[0,0,1],width:44,height:78};
const front=[0,0,19];
const muzzle={node:'weapon',offset:[0,3,88],side:'L'};
export const trials={
 heronMissiles:{
  ...heron,id:'42-heron-missiles',name:designation('tempest'),type:'tempest',actions:{},
  field:{ability:'cluster',trait:'밀집 타격',effect:'범위 안에 적이 2기 이상이면 중심 피해 +1.',attack:'미사일 일제사격'},
  weapon:'미사일 일제사격',file:'res://models/heronMissiles.glb',weight:1.42,span:.27,
  beats:{attack:Array.from({length:12},(_,i)=>(.55+i*.088)/2.1)},
  sockets:{...sockets,tips:Array.from({length:12},(_,i)=>{
   const side=i%2?'R':'L',n=i>>1;
   return {node:'Pod_'+side,side,offset:[(i%2?1:-1)*(n%3-1)*8.8,n<3?4.5:-4.5,17]};
  })}
 },
 heronSniper:{
  ...heron,id:'42-heron-sniper',name:designation('sniper'),type:'sniper',actions:{},
  field:{ability:'height',trait:'고지 점령',effect:'더 높은 칸에서 저격하면 피해 +1. 장거리 저격과 중첩된다.',attack:'정밀 사격'},
  weapon:'정밀 사격',file:'res://models/heronSniper.glb',weight:.91,span:.22,
  beats:{attack:[.5]},sockets:{...sockets,tips:[{node:'weapon',side:'L',offset:[0,6,83.5]}]}
 },
 heron:{
  ...heron,id:'42-heron-rd',name:designation('line'),type:'line',actions:{},
  field:{ability:'precision',trait:'정밀 사격',effect:'이동하지 않고 소총으로 공격하면 피해 +1.'},
  weapon:'소총 5연사',file:'res://models/heron.glb',weight:1,span:.2,
  clips:{...heron.clips,rollingShot:'rollingShot'},
  beats:{attack:[.22,.31,.40,.49,.58]},
  sockets:{...sockets,tips:[{node:'weapon',offset:[0,6,48.35],side:'L'}]}
 },
 heronGuard:{
  ...heron,id:'42-heron-guard',name:designation('shield'),type:'shield',actions:{},
  field:{ability:'repair',trait:'장갑 복구',effect:'방어할 때 쉴드 1 회복(최대 2). 방어 중 받는 피해는 절반.'},
  weapon:'방패 돌진',file:'res://models/heronGuard.glb',weight:1.45,span:.24,
  beats:{attack:[.5]},
  sockets:{...sockets,tips:[{...plate,node:'shieldR',offset:front,side:'R'}]},
  guard:{...plate,clip:'block',peak:.4,front}
 },
 heronCannon:{
  ...heron,id:'42-heron-cannon',name:designation('cannon'),type:'cannon',actions:{},
  field:{ability:'chain',trait:'연쇄 관통',effect:'충전 빔이 맞힌 적 중 두 번째 적부터 피해 +1.',attack:'중포 사격'},
  weapon:'중포 사격',file:'res://models/heronCannon.glb',weight:1.34,span:.26,color:'65deff',
  clips:{...heron.clips,beam:'beam'},
  beats:{attack:[.46],beam:[.5]},
  sockets:{...sockets,tips:[muzzle]}
 },
 heronBlades:{
  ...heron,id:'42-heron-blades',name:designation('scout'),type:'scout',actions:{},
  field:{ability:'skirmish',trait:'도약 유격',effect:'도약 후 본체가 손상된 적에게 피해 +1. 근접 공격 후 1칸 이탈 가능.',attack:'고속 통과 베기'},
  weapon:'광선 쌍날',file:'res://models/heronBlades.glb',weight:1,span:.22,color:'21efda',jet:'21efda',
  passThrough:true,beats:{attack:[.55/1.45]},release:.70/1.45,
  sockets:{...sockets,tips:['R','L'].map(side=>({node:'edge'+side,offset:[0,0,38],side})),
   jets:['R','L'].map(side=>({node:'vernier'+side,axis:[0,-1,0]}))}
 }
};
export const sources={
 heron:'../../production/parts/kits/heron-d/rd-02',
 heronGuard:'../../production/parts/kits/heron-d/rd-02-guard',
 heronCannon:'../../production/parts/kits/heron-d/rd-02-cannon',
 heronBlades:'../../production/parts/kits/heron-d/rd-02-blades'
};

// Only the drive changes. Share the pilot art, weapon sockets, traits and
// contact beats with the roller loadouts, including the right-edge flyby.
export const airKits={
 heronAir:{base:'heron',weapon:'rifle',id:'42-heron-air',name:designation('line')+' · 부유'},
 heronAirBlades:{base:'heronBlades',weapon:'blades',id:'42-heron-air-blades',name:designation('scout')+' · 부유'}
};
for(const [key,{base,id,name}] of Object.entries(airKits)){
 const donor=trials[base];
 trials[key]={
  ...donor,id,name,file:'res://models/'+key+'.glb',motion:{drive:'air'},
  clips:{...donor.clips,move:'boost',special:'airSpecial'},
  sockets:{...donor.sockets,jets:['L','R'].map(side=>({node:'vernier'+side,axis:[0,-1,0]}))}
 };
}
