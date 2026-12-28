import {finishReview} from './review-output.mjs';
// Compare the stock and cooked Velka squad in Alpha without changing the game's
// imports, player save, roster or review captures. Run after preparing Alpha.
import assert from 'node:assert/strict';
import {cpSync,copyFileSync,existsSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {join,basename,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {loadLibrary} from '../../tools/foundry/core.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const alpha=join(root,'godot/alpha2');
const engine=process.env.GODOT??join(root,'godot/shared/runtime/Godot_v4.8-stable_win64_console.exe');
const output=join(root,'test-output');
const graphics=process.argv.includes('--graphics');
const kit=process.argv.find(a=>a.startsWith('--kit='))?.slice(6);
const library=kit?await loadLibrary():null;
const ids=['37-flint','38-crag','39-swift','40-spire'];
const frames=['map','squad','bash','field','rifle','guard','blades','pass','bank','recover','beam'];
const catalogFile=join(alpha,'game/catalog.json');
const rules=join(alpha,'runtime/rules.cjs');
assert.ok(existsSync(catalogFile)&&existsSync(rules),'Run godot/alpha2/Build-Rules.ps1 and node godot/alpha2/prepare.mjs first');
const catalog=JSON.parse(readFileSync(catalogFile));
// Only invoke the current Node executable, independent of the machine which prepared Alpha.
catalog.node=process.execPath;
const inputs=ids.map(id=>{
 const key=id.split('-')[1],file=key+'.glb';
 const mech=join(root,'mechs',id);
 const stock=resolve(mech,JSON.parse(readFileSync(join(mech,'mech.json'))).model);
 const assembled=join(output,'foundry',id,'alpha.glb');
 if(!kit)assert.ok(existsSync(assembled),'Missing foundry export '+assembled);
 assert.equal(catalog.models[key]?.id,id,'Stale Alpha catalog');
 assert.equal(catalog.models[key].file,'res://models/'+file);
 assert.ok(readFileSync(join(alpha,'game/models',file)).equals(readFileSync(stock)),id+' · run node godot/alpha2/prepare.mjs first');
 return {file,stock,assembled};
});

const out=mkdtempSync(join(output,'foundry-alpha-'));
console.log('Alpha comparison:',out);
function execute(stage,suite,args){
 const log=join(stage,suite+'.log');
 const r=spawnSync(engine,['--path',join(stage,'game'),'--log-file',join(stage,suite+'-godot.log'),...args],
  {cwd:stage,encoding:'utf8',windowsHide:!graphics||suite==='import',maxBuffer:16*1024*1024,timeout:240000});
 const lines=r.stdout+'\n'+r.stderr;
 writeFileSync(log,lines);
 if(r.error)throw r.error;
 const problem=lines.match(/^(?:SCRIPT )?ERROR:.*|Assertion failed.*|CrashHandler.*/m);
 if(r.status!==0||problem)throw Error(log+' · '+(problem?.[0]??lines.slice(-640)));
 return lines;
}

function inspect(label){
 const stage=join(out,label),game=join(stage,'game');
 mkdirSync(join(stage,'runtime'),{recursive:true});
 mkdirSync(join(stage,'review'));
 copyFileSync(rules,join(stage,'runtime/rules.cjs'));
 cpSync(join(alpha,'game'),game,{recursive:true,filter:path=>
  basename(path)!=='.godot'&&!lstatSync(path).isSymbolicLink()});
 writeFileSync(join(game,'catalog.json'),JSON.stringify(catalog));
 for(const model of inputs){
  const target=join(game,'models',model.file);
  if(kit&&label==='assembled'){
   const unit=library.units.find(u=>u.id===catalog.models[basename(model.file,'.glb')].id);
   const recipe=library.applyKit(unit.recipe,kit);
   writeFileSync(target,library.build(recipe,{merge:false}).bytes);
  }else copyFileSync(model[label],target);
 }
 if(graphics&&!kit&&label==='assembled'){
  mkdirSync(join(game,'originals'));
  for(const model of inputs)copyFileSync(model.stock,join(game,'originals',model.file));
  copyFileSync(join(root,'tools/foundry/review.gd'),join(game,'foundry_review.gd'));
 }
 execute(stage,'import',['--headless','--import']);
 console.log(label,'import OK');
 const log=execute(stage,'review',[...(graphics?[]:['--headless']),'--resolution','1152x648',
  '--fixed-fps','30','--','--review']);
 const pass=log.match(/ALPHA REVIEW PASS (\d+)/);
 assert.ok(pass,label+' · Missing PASS in '+join(stage,'review.log'));
 const orders=log.match(/^ALPHA \w+ map=red-company .*/gm)??[];
 assert.ok(orders.some(s=>s.startsWith('ALPHA act ')&&s.includes('selected=a3')),label+' · missing scout test');
 console.log(label,pass[0],orders.length,'red-company commands');
 return {checks:Number(pass[1]),orders};
}

const stock=inspect('stock'),assembled=inspect('assembled');
assert.deepEqual(assembled,stock,'Different Alpha checks or command sequence');
// Compare captures separately from the deterministic assertions. The real-time
// FPS display and idle animation phase can differ across worker round trips.
const captures=[];
if(graphics&&!kit){
 const sync=execute(join(out,'assembled'),'sync',['--resolution','1152x648','--fixed-fps','30','--script','res://foundry_review.gd']);
 assert.match(sync,/ALPHA SYNC 96 poses/);
 console.log(sync.match(/^ALPHA .*$/gm).join('\n'));
}
if(graphics){
 for(const name of frames){
  const file='red-'+name+'.png';
  const [a,b]=['stock','assembled'].map(label=>readFileSync(join(out,label,'review',file)));
  for(const png of [a,b]){
   assert.equal(png.toString('ascii',1,4),'PNG');
   assert.equal(png.readUInt32BE(16),1152);
   assert.equal(png.readUInt32BE(20),648);
  }
  captures.push({file,identicalPNG:a.equals(b)});
 }
 console.log('Captures:',join(out,'stock/review'),join(out,'assembled/review'));
 console.log('Review nonidentical PNGs:',captures.filter(c=>!c.identicalPNG).map(c=>c.file).join(', ')||'none');
}
writeFileSync(join(out,'summary.json'),JSON.stringify({stock,assembled,captures},null,2)+'\n');
console.log('PASS · stock and assembled Alpha gameplay checks');
finishReview(out);
