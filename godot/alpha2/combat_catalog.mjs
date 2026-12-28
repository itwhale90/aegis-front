// Studio reference timelines in seconds. In play, animation sockets and damage_clock own timing.
import {copyFileSync,writeFileSync,mkdirSync} from 'node:fs';
const root=new URL('../../art/audio/combat/',import.meta.url);
mkdirSync(new URL('original/',root),{recursive:true});
for(const key of ['weapon0','weapon1','weapon2','jet0','jet1','pass','impact0','impact2','punch','slam','blade']){
 copyFileSync(new URL('game/'+(key==='blade'?'':'sfx/')+key+'.wav',import.meta.url),new URL('original/'+key+'.wav',root));
}
const levels={rifle:-8,support:-13,shield:-9,bash:-6,blades:-6,beam:-7,charged:-12,cannon:-6,missile:-12,detonate:-11,sniper:-5,hit:-10,pierce:-9,block:-6,blast:-6,boost:-12,brake:-12};
const scenes=[];
const fx={support:'rifle',bash:'shield',charged:'beam',hit:'impact',pierce:'impact',block:'shield',boost:'jet',brake:'dust'};
const event=(at,key,role='attack',extra={})=>({at:+at.toFixed(4),key,role,fx:fx[key]||key,db:levels[key],skipOriginal:!extra.originalKey&&!extra.originalUrl,...extra});
const old=(originalKey,originalDb,originalPitch=1)=>({originalKey,originalDb,originalPitch});
const eteru=(name,originalDb)=>({originalUrl:'/art/vfx/eteru-audio/'+name+'_1.ogg',originalDb});
const impact=(at,heavy=false,key='hit')=>[event(at,key,'hit',old(heavy?'impact2':'impact0',-7.5)),event(at,key,'hit',{...old(heavy?'slam':'punch',-6.5),originalOnly:true,fx:''})];
const add=(id,label,duration,events)=>scenes.push({id,label,duration,events:events.sort((a,b)=>a.at-b.at)});
add('rifle','소총',1.4,[...[.22,.31,.4,.49,.58].map(t=>event(t,'rifle','attack',old('weapon0',-13))),...impact(.28),event(.46,'hit','hit',{db:-14}),event(.64,'hit','hit',{db:-13})]);
add('support','지원 사격',1,[event(.2,'support'),event(.28,'hit','hit',{db:-15})]);
add('shield','방패 전개',1,[event(.117,'shield','attack',{...old('weapon2',-11,.84),originalAt:0})]);
add('bash','방패 돌진',1.5,[event(.14,'boost','attack',{...old('weapon2',-15,.88),originalAt:0}),event(.276,'boost','attack',{...old('pass',-13,1.32),originalOnly:true,fx:''}),event(.6,'bash'),...impact(.6,true)]);
add('blades','통과 베기',1.7,[event(.3,'boost','attack',{...old('blade',-5),originalAt:0}),event(.55,'blades','attack',{lead:.042}),event(.7,'pierce','hit'),event(1.06,'brake','tail')]);
for(const charged of [false,true])add(charged?'charged':'beam',charged?'충전 빔':'관통 빔',2.4,[
event(.525,charged?'charged':'boost','attack',{...old('jet1',-13,1.35),originalAt:0,db:charged?-12:-17,fx:'beam'}),
event(.875,'beam','attack',{...eteru('sonic_boom',-14),db:charged?-5:-7}),
event(1.0415,'pierce','hit',eteru('impact_lightning',-11.5)),
event(1.0415,'pierce','hit',{...eteru('impact_seismic',-18.5),originalOnly:true,fx:''}),
event(1.0415,'pierce','hit',{...old('punch',-10.5),originalOnly:true,fx:''})]);
add('cannon','중포',1.9,[event(.621,'cannon','attack',old('weapon1',-6,.81)),...impact(.746,true,'pierce')]);
add('missile','미사일',2.7,Array.from({length:12},(_,i)=>[event(.55+.088*i,'missile','attack',{db:i===0?-12:-14,pitch:1+.017*(i%5),...old('weapon1',-13,1.34),originalOnly:i%2===1,fx:'jet'}),...(i%2?[]:[event(1.0015+.088*i,'detonate','hit',{fx:'missile',db:i===0||i===10?-8:-13,pitch:.93+.025*(i%5)})])]).flat().concat(impact(1.0015,true).map(e=>({...e,originalOnly:true,fx:''}))));
add('sniper','저격',2,[event(.825,'sniper','attack',old('weapon1',-6,.81)),...impact(.99,true,'pierce'),event(0,'boost','attack',{...old('jet1',-13,1.35),originalOnly:true,fx:''})]);
for(const [k,l] of Object.entries({hit:'장갑 피격',pierce:'관통',block:'호위 차단',blast:'격파'}))add(k,l,1.55,[...impact(.16,false,k==='blast'?'hit':k),...(k==='blast'?[event(.26,'blast','tail')]:[])]);
add('boost','가속 · 제동',1.5,[event(.07,'boost','attack',old('pass',-10,1.12)),event(.76,'brake','tail')]);
writeFileSync(new URL('catalog.json',root),JSON.stringify({levels,scenes},null,2)+'\n');
