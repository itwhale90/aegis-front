import {corps} from '../../godot/alpha2/service.mjs';
import {readFile,readdir,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {trials,sources,airKits} from '../../godot/alpha2/trials.mjs';
import {roster} from '../../godot/alpha2/roster.mjs';

const scriptPath='story/drafts/프롤로그_공국의마지막날_통합대본.md';
const alpha='godot/alpha2/',story=alpha+'game/story/';
// Manual correspondence by spoken quote within each section. Do not infer IDs
// from similar strings, and invalidate a section if quote count changes.
const spoken={
 '01':'ask finger seat',
 '02':'wave me link worry stop mistake reply teach promise next',
 '03':'drop net hq front push stop west go behind',
 '04':'alarm A B order west room farewell',
 '05':'check count seat people return child request',
 '06':'ask stay teach what hand promise seat go here left third yes report clear intact thanks',
 '07':'west ours','08':'black answer','09':'','10':'father friend wait',
 '11':'call find dead leave go knight why alone lib loud reply dinner all try last brake'
};
function manuscript(script){
 const sections={};
 let scene;
 for(const [i,line] of script.split(/\r?\n/).entries()){
  if(line.startsWith('## ')){
   const head=line.match(/^## (\d\d)\s+(.+?)\s+\d+:/);
   scene=head?(sections[head[1]]={id:head[1],title:head[2],quotes:[],planned:new Set()}):null;
  }
  if(!scene)continue;
  for(const [cg] of line.matchAll(/CG-\d\d[A-Z]?/g))scene.planned.add(cg);
  // Linked illustrations mark the beginning of a shot. CG-05C is a silent
  // interlude, not a background for the next exchange.
  const art=line.match(/\]\(\.\.\/\.\.\/art\/events\/prologue\/(?:v\d+\/)?(CG-\d\d[A-Z]?)\.png\)/);
  if(art)scene.image=art[1]==='CG-05C'?null:art[1];
  const quote=line.match(/^>\s*([^“(]+?)(?:\s*\([^)]*\))?\s*“([^”]+)”/);
  if(quote)scene.quotes.push({line:i+1,who:quote[1].trim(),text:quote[2],image:scene.image});
 }
 return sections;
}
const numberAt=(text,pattern)=>text.split(/\r?\n/).findIndex(line=>!line.trim().startsWith('#')&&pattern.test(line))+1;
const imagePath=id=>'art/events/prologue/'+(id.startsWith('CG-05')?'v02/':'')+id+'.png';
const cgID=/^CG-\d\d[A-Z]?$/;
export function compareScript(script,dialogue,sequence,code,hosted=false){
 const parts=manuscript(script),results=[];
 const cues=[
  {id:'CG-02B',mode:'link'},
  {id:'CG-03B',mode:'hailen'},
  {id:'CG-05C',after:'06_promise'}
 ];
 const timed=cues.map(cue=>({...cue,line:numberAt(code,new RegExp('_image\\("'+cue.id+'"\\)'))}));
 const promise=code.match(/if line_ids\[index\]\s*==\s*"06_promise":\s+if promise_hold==0\.:\s+promise_hold=[.\d]+/);
 const hold=Number(code.match(/if promise_hold>=([.\d]+):_advance/)?.[1]);
 for(const id of Object.keys(spoken).sort()){
  const map=spoken[id];
  const section=parts[id]??{id,title:'대본 없음',quotes:[],planned:new Set()};
  const ids=map?map.split(' ').map(suffix=>id+'_'+suffix):[];
  const mapped=ids.length===section.quotes.length;
  const rows=[],seen=new Set(),prefix=id+'_';
  const add=(key,group,shot,radio=false)=>{
   if(!key.startsWith(prefix)||radio&&seen.has(key))return;
   const item=dialogue.lines[key],who=dialogue.speakers[item?.speaker]?.name||'';
   const n=ids.indexOf(key);
   const source=mapped&&n>=0?section.quotes[n]:null;
   const changes=[];
   if(!item)changes.push('대사 누락');
   if(!source)changes.push(item?.speaker==='off'?'연출':'연결 필요');
   else{
    if(source.who!==who)changes.push('화자');
    if(source.text!==item?.text)changes.push('본문');
   }
   if(!radio&&seen.has(key))changes.push('중복');
   seen.add(key);
   const picture=cgID.test(shot.image)?shot.image:'';
   if(source?.image&&picture!==source.image)changes.push('CG');
   // Hosted snapshots only echo words already visible in the public script.
   const visible=!hosted||source?.text===item?.text;
   const row={key,group,mode:shot.mode,radio,picture,source,changes,
    who:!hosted||who===source?.who?who:'',text:visible?item?.text:'',redacted:!visible};
   rows.push(row);
   for(const cue of timed){
    if(cue.after?cue.after!==key:cue.mode!==shot.mode)continue;
    if(cue.after&&(!promise||!hold||!code.match(/if promise_hold>0\.:\s+draw_texture_rect\(_image\("CG-05C"\)/)))continue;
    if(cue.line)rows.push({key:cue.id,mode:'code',picture:cue.id,group:'dialogue.gd · '+cue.line+'행',
     seconds:cue.after?hold:undefined,changes:['연출'],text:cue.after?'약속 직후 · 빗소리와 함께 정지':'코드로 삽입되는 컷'});
   }
  };
  for(const [group,shots] of Object.entries(sequence.scenes)){
   const order=[...shots.entries()];
   if(group==='ending'&&dialogue.lines['01_realm']?.text){
    const loss=order.findIndex(([,shot])=>shot.lines.includes('11_loss'));
    if(loss>=0){
     const [entry]=order.splice(loss,1);
     order.splice(order.findIndex(([,shot])=>shot.lines.includes('11_shoes'))+1,0,entry);
    }
   }
   for(const [i,shot] of order){
    for(const insert of sequence.inserts??[])if(insert.before===shot.lines[0]){
     for(const key of insert.lines)if(dialogue.lines[key]?.text)add(key,group+' · 추가 컷',insert);
    }
    for(const key of shot.lines)add(key,group+'.'+i,shot);
   }
  }
  const reel=rows.length;
  for(const [group,keys] of Object.entries(sequence.radio))for(const key of keys)add(key,group,{mode:'radio'},true);
  for(const [group,key] of Object.entries(sequence.cutins))add(key,group,{mode:'cutin'},true);
  // Conditional combat messages do not have a guaranteed temporal order.
  const fixed=rows.filter(r=>r.source&&!r.radio);
  const expected=[...fixed].sort((a,b)=>a.source.line-b.source.line);
  fixed.forEach((row,i)=>{if(expected[i]!==row)row.changes.push('순서')});
  section.quotes.forEach((source,i)=>{
   if(!mapped||!seen.has(ids[i]))rows.push({key:mapped?ids[i]:'원고 '+source.line+'행',source,changes:[mapped?'순서표 누락':'연결 필요']});
  });
  const images=[...new Set([...section.planned,...rows.map(r=>r.picture).filter(Boolean)])].map(key=>({
   key,planned:section.planned.has(key),actual:rows.some(r=>r.picture===key),path:imagePath(key)
  }));
  results.push({id,title:section.title,rows,reel,images,mapped});
 }
 return results;
}

async function exists(root,file){
 if(!file||file.split('/').some(p=>!p||p.startsWith('.')||/[:\\]/.test(p)))return false;
 try{return (await stat(join(root,file))).isFile()}catch{return false}
}
const textAt=(root,path)=>readFile(join(root,path),'utf8');
const jsonAt=async(root,path)=>JSON.parse(await textAt(root,path));
const trialWeapons={heronMissiles:'missiles',heronSniper:'sniper',heron:'rifle',heronGuard:'shield',heronCannon:'cannon',heronBlades:'blades'};
async function machines(root,prepare,gallery,campaign,hosted){
 const rows=[];
 const keys=Object.keys({...trials,...roster}).sort((a,b)=>Number(b==='heronBlades')-Number(a==='heronBlades'));
 for(const key of keys){
  const air=airKits[key],base=air?.base||key,trial=trials[key];
  const def=trial??roster[key];
  const home='mechs/'+def.id+'/';
  const meta=trial?null:await jsonAt(root,home+'mech.json');
  const art=trial?(hosted?'art/service/':alpha+'cards/')+'RN-'+def.type+'.png':home+meta.images.find(i=>i.id==='main').file;
  const model=air?'':trial&&!sources[base]?'tools/foundry/weapons/specialists.mjs':trial?sources[base].replace(/^\.\.\/\.\.\//,'')+'.glb':home+meta.model;
  const motion=trial?(air?'web/src/mechs/sd-flight.mjs':'tools/foundry/frames/roller-combat.mjs'):home+'05-motion/motion.mjs';
  const catalog=gallery.entries.find(e=>e.id===def.id||e.variants.some(v=>v.file===art));
  const ref=trial?(air?/studio\.build\(recipe\)/:/sync\(sources\[base\]/):/sync\(path\+model/;
  const evidence=numberAt(prepare,trial?/studio\.build\(recipe\)/:ref);
  const weapon=trialWeapons[base];
  const tool=trial&&!air?'/tools/foundry/index.html?issue=RN/'+def.type:trial?'/tools/foundry/index.html?kit=heron-d&frame=standard&legs='+(air?'base':'roller2')+'&weapon='+weapon:'/'+catalog?.detailPage;
  const paths=[trial?alpha+'cards/RN-'+def.type+'.png':art,model,motion,...(weapon==='blades'?['tools/foundry/weapons/beam-blades.mjs']:[])].filter(Boolean);
  const files=await Promise.all(paths.map(async path=>({path,found:await exists(root,path)})));
  const stages=Object.entries(campaign.stages).filter(([,s])=>Object.values(s.crew).some(c=>(corps[c.model]?.base??c.model)===key)).map(([id])=>id);
  const output=alpha+'game/models/'+key+'.glb';
  rows.push({id:def.id,key,name:def.name,trial:!!trial,art,version:trial?(air?'부유형':def.name.split(' ')[0]):meta.version,
   tool:trial||catalog?.detailPage?tool:null,web:catalog?.id,viewer:!!catalog?.detailPage,stages,files,evidence,
   built:hosted?null:await exists(root,output),generated:!!trial,
   motion:trial?Object.values(def.clips):Object.values(def.actions),
   weapon:trial?.weapon??meta.battle?.attack??meta.role,role:trial?(air?'부유형':'롤러 대시형'):meta.role,
   trait:trial?.field?.trait??meta.battle?.trait,description:trial?.field?.effect??meta.battle?.effect});
 }
 return rows;
}

async function people(root,pilots,campaign,scenes){
 const files=await readdir(join(root,'story/characters'));
 const portraits=await readdir(join(root,'art/characters/portraits'));
 const people=[];
 for(const file of files.filter(f=>/^\d\d_.*\.md$/.test(f)).sort()){
  const path='story/characters/'+file;
  const intro=await textAt(root,path);
  const match=intro.match(/^# (CH-\d+)\s*·\s*([^\r\n]+)/);
  if(!match)continue;
  const [,id,name]=match;
  const pilot=pilots[id],face=pilot?.portrait?pilot.portrait+'.png':portraits.find(p=>p.startsWith(file.slice(0,2)+'-')&&p.endsWith('.png'));
  const rides=[];
  for(const [stage,s] of Object.entries(campaign.stages)){
   for(const seat of Object.values(s.crew))if(seat.pilot===id)rides.push({stage,mech:seat.mech,model:corps[seat.model]?.base??seat.model,role:seat.role});
  }
  const appears=scenes.filter(s=>s.rows.some(r=>r.source?.who===name.split(' ')[0]||r.source?.who===name)).map(s=>s.id);
  people.push({id,name,path,face:face?'art/characters/portraits/'+face:'',trait:pilot?.trait,rides,appears});
 }
 return people;
}
export async function review(root,{hosted=false}={}){
 const [script,dialogue,sequence,code,prepare,gallery,pilots,campaign]=await Promise.all([
  textAt(root,scriptPath),jsonAt(root,story+'dialogue.ko.json'),jsonAt(root,story+'sequence.json'),
  textAt(root,story+'dialogue.gd'),textAt(root,alpha+'prepare.mjs'),jsonAt(root,'assets/special-mechs/gallery.json'),
  jsonAt(root,story+'pilots.json'),jsonAt(root,story+'campaign.json')
 ]);
 const scenes=compareScript(script,dialogue,sequence,code,hosted);
 for(const scene of scenes)for(const cut of scene.images){
  cut.found=await exists(root,cut.path);
  cut.build=numberAt(prepare,new RegExp("'"+cut.key+"'"));
 }
 const [mechs,characters]=await Promise.all([machines(root,prepare,gallery,campaign,hosted),people(root,pilots,campaign,scenes)]);
 return {hosted,scriptPath,scenes,mechs,characters};
}
