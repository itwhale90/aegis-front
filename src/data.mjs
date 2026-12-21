export const W=12,H=9,MAX_TURN=10;
export const DIRS={N:[0,-1],E:[1,0],S:[0,1],W:[-1,0]};
export const CLASSES={
 shield:{name:'방패기',label:'AEGIS',hp:34,move:3,range:3,damage:6,color:'#6dddc3',skill:'방패 전개',description:'방향을 골라 전개 · 정면 빔 차단 · 내구 2회'},
 scout:{name:'기동기',label:'STRIDER',hp:22,move:5,range:2,damage:8,color:'#ffd27a',skill:'도약',description:'3칸 이내 장애물·기체를 넘어 이동 · 행동 소비'},
 line:{name:'전열기',label:'WARDEN',hp:28,move:4,range:4,damage:7,color:'#91baff',skill:'견제 사격',description:'피해 5 · 다음 이동 거리 −2'},
 cannon:{name:'빔 포격기',label:'LANCER',hp:24,move:2,range:10,damage:14,shotRange:3,shotDamage:5,color:'#dcabff',skill:'초고출력 빔',description:'직선 관통 14 · 아군도 피격 · 이동 후 사용 불가'}
};
export const TERRAIN={wreck:[[5,0],[5,1],[5,3],[5,5],[5,7],[5,8],[8,6]],cover:[[3,2],[3,6],[7,2],[8,4],[9,6]]};
export const key=(x,y)=>`${x},${y}`;
export const terrain=(x,y)=>TERRAIN.wreck.some(p=>p[0]===x&&p[1]===y)?'wreck':TERRAIN.cover.some(p=>p[0]===x&&p[1]===y)?'cover':'floor';
export function initial(){
 const specs=[['a1','shield',2,4,'류 / 아이기스'],['a2','scout',2,6,'린 / 스트라이더'],['a3','line',1,3,'도윤 / 워든'],['a4','cannon',1,4,'세라 / 랜서'],['e1','cannon',10,4,'적 포격기'],['e2','shield',8,2,'적 방패기'],['e3','line',9,6,'적 전열기'],['e4','scout',9,7,'적 기동기'],['e5','line',10,2,'적 수비기']];
 return {version:1,turn:1,phase:'player',selected:'a1',mode:'move',layout:'dock',revision:0,log:['중계기 확보 작전 개시. 중앙의 빔 조준선을 확인하십시오.'],units:Object.fromEntries(specs.map(([id,type,x,y,name])=>[id,{id,type,x,y,name,team:id[0]==='a'?'ally':'enemy',hp:CLASSES[type].hp,moved:false,acted:false,shield:id==='e2'?{dir:'W',charge:2}:null,slow:0}])),objective:{x:10,y:4},outcome:null};
}
