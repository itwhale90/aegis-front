export const W=12,H=9,MAX_TURN=10;
export const DIRS={N:[0,-1],E:[1,0],S:[0,1],W:[-1,0]};
export const CLASSES={
 shield:{name:'방패기',label:'AEGIS',hp:34,move:3,range:3,damage:6,color:'#6dddc3',skill:'방패 강화',description:'정면 빔 기본 1회 차단 · 강화 2회 · 측후면 취약'},
 scout:{name:'기동기',label:'STRIDER',hp:20,move:5,range:1,damage:12,color:'#ffd27a',skill:'도약',description:'근접 12 · 이동 5 또는 도약 3 후 공격 · 낮은 체력'},
 line:{name:'전열기',label:'WARDEN',hp:28,move:4,range:4,damage:7,color:'#91baff',skill:'견제 사격',description:'피해 5 · 다음 이동 거리 −2'},
 cannon:{name:'빔 포격기',label:'LANCER',hp:16,move:2,range:10,damage:14,weakDamage:8,shotRange:3,shotDamage:5,color:'#dcabff',skill:'관통 빔',description:'이동 빔 8 · 한 턴 제자리 유지 후 14 · 체력 16'}
};
export const TERRAIN={wreck:[[5,0],[5,1],[5,3],[5,5],[5,7],[5,8],[8,6]],cover:[[3,2],[3,6],[7,2],[8,4],[9,6]]};
export const key=(x,y)=>`${x},${y}`;
export const terrain=(x,y)=>TERRAIN.wreck.some(p=>p[0]===x&&p[1]===y)?'wreck':TERRAIN.cover.some(p=>p[0]===x&&p[1]===y)?'cover':'floor';
export function initial(){
 const specs=[['a1','shield',2,4,'류 / 아이기스'],['a2','scout',2,6,'린 / 스트라이더'],['a3','line',1,3,'도윤 / 워든'],['a4','cannon',1,4,'세라 / 랜서'],['e1','cannon',10,4,'적 포격기'],['e2','shield',8,2,'적 방패기'],['e3','line',9,6,'적 전열기'],['e4','scout',9,7,'적 기동기'],['e5','line',10,2,'적 수비기']];
 return {version:2,turn:1,phase:'player',selected:'a1',mode:'move',layout:'dock',revision:0,log:['중계기 확보 작전 개시. 방패의 측후면과 포격기의 사선을 노리십시오.'],units:Object.fromEntries(specs.map(([id,type,x,y,name])=>[id,{id,type,x,y,name,team:id[0]==='a'?'ally':'enemy',hp:CLASSES[type].hp,moved:false,acted:false,facing:id[0]==='a'?'E':'W',charged:type==='cannon',shield:type==='shield'?{dir:id[0]==='a'?'E':'W',charge:1}:null,slow:0}])),objective:{x:10,y:4},outcome:null};
}
export function flankDrill(){
 const s=initial();s.scenario='flank';s.selected='a2';
 const positions={a1:[6,4],a2:[7,4],a3:[6,2],a4:[3,4],e1:[10,4],e2:[8,4],e3:[0,8],e4:[9,3],e5:[9,5]};
 for(const [id,[x,y]] of Object.entries(positions))Object.assign(s.units[id],{x,y});
 s.log=['돌파 훈련 · 정면 빔은 방패에 막힙니다. 지원 사격과 도약으로 포격기를 노리세요.'];return s;
}
