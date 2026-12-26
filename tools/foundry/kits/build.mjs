// Rebuild the eight derivative kits, then pin their exact GLBs for the browser.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {forge,sources} from './heritage/build.mjs';
import {forgeLimbs} from './limbs/build.mjs';
import './velka-plus/build.mjs';

const read=path=>readFileSync(new URL(path,import.meta.url));
const hash=path=>createHash('sha256').update(read(path)).digest('hex');
const catalog='catalog.json';
const [falcon]=JSON.parse(read(catalog));
if(falcon.id!=='falcon'||hash('falcon/parts.glb')!==falcon.source)throw Error('매 외장 버전 확인');
const kits=[falcon];
const names={regulus:'레귤루스',fenrir:'펜리르',paladin:'팔라딘',rampart:'램파트'};
for(const source of sources){
 const {id,badge,version}=forge(source);
 const file='heritage/'+id+'.glb';
 const fit=structuredClone(falcon.fit);
 fit.cannon.head=[.78,.81,.91];
 kits.push({id,name:names[id],key:id+'@'+version+'-01',kind:'armor',file,source:hash(file),badge,fit,ratios:{legs:1}});
}
const library=JSON.parse(read('../library/catalog.json'));
for(const key of ['37-flint@V04','38-crag@V04','39-swift@V05','40-spire@V04']){
 const unit=library.find(u=>u.key===key);
 if(!unit)throw Error('원본 규격 누락 '+key);
 const id=unit.id.slice(3),file='velka-plus/'+id+'.glb';
 const fit={};
 for(const [kind,shoulder,width,height] of [['line',1,1,1],['scout',.88,.86,1],['shield',1.23,1.16,1.07],['cannon',1,1,1]]){
  if(kind===unit.kind)continue;
  const factor=shoulder/(unit.kind==='scout'?.88:unit.kind==='shield'?1.23:1);
  fit[kind]={shoulder:[factor,factor,factor],chest:[width/(unit.kind==='scout'?.86:unit.kind==='shield'?1.16:1),height/unit.ratios.torso,1]};
  if(kind==='cannon')fit[kind].head=[.82,.9,.94];
 }
 kits.push({id,name:unit.name+' 개량',key:id+'@'+unit.version+'-01',kind:'armor',markKind:unit.kind,
  cannonMount:unit.kind==='cannon',file,source:hash(file),ratios:{legs:unit.ratios.legs},fit});
}
const lifts={
 falcon:{standard:2,heavy:2},regulus:{heavy:2},paladin:{heavy:3},
 flint:{heavy:1},crag:{heavy:1},swift:{light:7,standard:8,heavy:5},spire:{heavy:1}
};
for(const kit of kits){
 kit.railLift=lifts[kit.id];
 if(kit.id==='falcon')continue;
 const file=forgeLimbs(kit);
 kit.limbs={file,source:hash(file)};
}
writeFileSync(new URL(catalog,import.meta.url),'[\n'+kits.map(k=>'  '+JSON.stringify(k)).join(',\n')+'\n]\n');
