import {copyFileSync, mkdirSync, readFileSync, existsSync} from 'node:fs';

function sync(source, destination) {
  const from = new URL(source, import.meta.url);
  const to = new URL(destination, import.meta.url);
  mkdirSync(new URL('.', to), {recursive:true});
  if (!existsSync(to) || !readFileSync(from).equals(readFileSync(to))) copyFileSync(from, to);
}

export function prepareResources(project) {
  if (project === 'comparison') {
    const folder = '../comparison/godot/';
    sync('../comparison/shared/scenario.json', folder+'data/scenario.json');
    sync('../duel-v2/game/regulus.glb', folder+'assets/regulus.glb');
    for (const name of ['NotoSansKR.ttf','OFL.txt']) sync('../duel-v3/game/'+name, folder+'assets/'+name);
    return;
  }
  if (project === 'duel-v5') {
    for (const file of ['crash.wav','skid.wav','pass.wav']) sync('../duel-v3/game/sfx/'+file,'../duel-v5/game/sfx/'+file);
  }
  if (!['duel-v2','duel-v3','duel-v4','duel-v5'].includes(project)) throw Error('Unknown project '+project);
  for (const type of ['impact','weapon','jet']) for (let i=0;i<3;i++) {
    const name = type+i+'.wav';
    sync('sfx/'+name, '../'+project+'/game/sfx/'+name);
  }
}
