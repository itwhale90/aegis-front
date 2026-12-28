import {finishReview} from './review-output.mjs';
// node scripts/verify/verify-frames-alpha.mjs [--frame=light|standard|heavy] [--graphics]
// Run the unmodified Alpha review with four freshly built GLBs in a disposable project.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {cpSync,copyFileSync,existsSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {basename,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {AnimationMixer,LoopOnce,Vector3} from '../../assets/three/three.module.min.js';
import {loadFrames} from '../../tools/foundry/frames/core.mjs';
import {loadGLB} from '../mech/final-plan.mjs';

const {values:{graphics,frame}}=parseArgs({options:{graphics:{type:'boolean'},frame:{type:'string'}}});
assert.ok(frame===undefined||['light','standard','heavy'].includes(frame),'Expected --frame=light|standard|heavy');
const root=fileURLToPath(new URL('../../',import.meta.url));
const engine=process.env.GODOT??join(root,'godot/shared/runtime/Godot_v4.8-stable_win64_console.exe');
const alpha=join(root,'godot/alpha2');
const rules=join(alpha,'runtime/rules.cjs'),catalogFile=join(alpha,'game/catalog.json');
assert.ok(existsSync(catalogFile)&&existsSync(rules),'Prepare Alpha with godot/alpha2/Build-Rules.ps1 and node godot/alpha2/prepare.mjs first');
const catalog=JSON.parse(readFileSync(catalogFile));
const squad=[
 ['37-flint','standard','rifle'],
 ['38-crag','heavy','shield'],
 ['39-swift','light','blades'],
 ['40-spire','standard','cannon']
];

// In elbow space a forearm blade must stay rigid even when the shoulder and
// elbow move. Verify both physical tips against the offsets used by TacticalRig.
function checkBlades({scene,animations},tips){
 assert.deepEqual(tips.map(t=>t.side).sort(),['L','R']);
 const arms=tips.map(({side,node,offset})=>{
  const elbow=scene.getObjectByName('elbow'+side);
  const blade=scene.getObjectByName(node),tip=new Vector3(...offset);
  assert.ok(elbow&&blade,'Missing Swift mount '+side);
  let gap=Infinity;
  blade.traverse(mesh=>{
   if(!mesh.isMesh)return;
   const vertices=mesh.geometry.attributes.position;
   for(let i=0;i<vertices.count;i++){
    const p=mesh.localToWorld(new Vector3().fromBufferAttribute(vertices,i));
    gap=Math.min(gap,blade.worldToLocal(p).distanceTo(tip));
   }
  });
  assert.ok(gap<.01,'Swift '+side+' blade tip misses socket by '+gap+' U');
  const sample=()=>elbow.worldToLocal(blade.localToWorld(tip.clone()));
  return {side,sample,rest:sample(),gap};
 });
 const mixer=new AnimationMixer(scene);
 let maxDrift=0,poses=0;
 for(const clip of animations){
  const action=mixer.clipAction(clip).setLoop(LoopOnce,1).play();
  action.clampWhenFinished=true;
  const steps=2*Math.ceil(clip.duration*15);
  for(let i=0;i<=steps;i++){
   mixer.setTime(clip.duration*i/steps);
   for(const arm of arms){
    const drift=arm.sample().distanceTo(arm.rest);
    assert.ok(drift<.01,'Swift '+arm.side+' forearm drift '+drift+' U in '+clip.name+' at '+i+'/'+steps);
    maxDrift=Math.max(maxDrift,drift);
   }
   poses++;
  }
  action.stop();
 }
 return {poses,maxDriftU:maxDrift,maxTipGapU:Math.max(...arms.map(a=>a.gap))};
}

const {build}=await loadFrames();
const output=join(root,'test-output');
mkdirSync(output,{recursive:true});
const out=mkdtempSync(join(output,'frames-alpha-')),game=join(out,'game');
console.log('Alpha frames:',out);
mkdirSync(join(out,'runtime'));
mkdirSync(join(out,'review'));
copyFileSync(rules,join(out,'runtime/rules.cjs'));
cpSync(join(alpha,'game'),game,{recursive:true,filter:path=>
 basename(path)!=='.godot'&&!lstatSync(path).isSymbolicLink()});
// Only point the worker in this copy to the Node executable running the test.
writeFileSync(join(game,'catalog.json'),JSON.stringify({...catalog,node:process.execPath}));
const models={};
for(const [id,defaultFrame,weapon] of squad){
 const key=id.split('-')[1],spec=catalog.models[key],file=key+'.glb';
 assert.equal(spec?.id,id,'Stale Alpha catalog');
 assert.equal(spec.file,'res://models/'+file);
 const size=frame??defaultFrame,target=join(game,'models',file);
 writeFileSync(target,build(size,weapon).bytes);
 const glb=await loadGLB(target);
 const clips=glb.animations.filter(a=>a.duration>0).map(a=>a.name);
 for(const clip of [...Object.values(spec.clips),spec.guard?.clip].filter(Boolean))
  assert.ok(clips.includes(clip),id+' missing motion '+clip);
 for(const {node} of [...spec.sockets.jets,...spec.sockets.tips])
  assert.ok(glb.scene.getObjectByName(node),id+' missing socket '+node);
 models[key]={frame:size,weapon,clips};
 if(key==='swift')models[key].blades=checkBlades(glb,spec.sockets.tips);
 console.log(id,size,weapon,models[key].blades??'');
}

function run(suite,args){
 const log=join(out,suite+'.log');
 const result=spawnSync(engine,['--path',game,'--log-file',join(out,suite+'-godot.log'),...args],
  {cwd:out,encoding:'utf8',windowsHide:!graphics||suite==='import',maxBuffer:16*1024*1024,timeout:240000});
 const lines=result.stdout+'\n'+result.stderr;
 writeFileSync(log,lines);
 if(result.error)throw result.error;
 const problem=lines.match(/^(?:SCRIPT )?ERROR:.*|Assertion failed.*|CrashHandler.*/m);
 if(result.status!==0||problem)throw Error(log+' · '+(problem?.[0]??lines.slice(-640)));
 return lines;
}
run('import',['--headless','--import']);
const log=run('review',[...(graphics?[]:['--headless']),'--resolution','1152x648','--fixed-fps','30','--','--review']);
const pass=log.match(/ALPHA REVIEW PASS (\d+)/);
assert.ok(pass,'Missing PASS in '+join(out,'review.log'));
const orders=log.match(/^ALPHA \w+ map=red-company .*/gm)??[];
assert.ok(orders.some(s=>s.startsWith('ALPHA act ')&&s.includes('selected=a3')),'Missing Swift action');
const captures=[];
if(graphics){
 for(const name of ['map','squad','bash','field','rifle','guard','blades','pass','bank','recover','beam']){
  const file='red-'+name+'.png',png=readFileSync(join(out,'review',file));
  assert.equal(png.toString('ascii',1,4),'PNG');
  assert.equal(png.readUInt32BE(16),1152);
  assert.equal(png.readUInt32BE(20),648);
  captures.push(file);
 }
 console.log('Captures:',join(out,'review'));
}
writeFileSync(join(out,'summary.json'),JSON.stringify({models,checks:Number(pass[1]),orders,captures},null,2)+'\n');
console.log(pass[0],orders.length,'red-company commands');
finishReview(out);
