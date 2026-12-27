import {copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';

const shared = new URL('./', import.meta.url);

export function sync(source, destination) {
  mkdirSync(new URL('.', destination), {recursive:true});
  if (!existsSync(destination) || !readFileSync(source).equals(readFileSync(destination))) {
    copyFileSync(source, destination);
  }
}

export function prepareFont(folder) {
  for (const file of ['NotoSansKR.ttf','OFL.txt']) sync(new URL('fonts/'+file, shared), new URL(file, folder));
}

export function prepareSounds(folder, {basic=true, duel=true}={}) {
  if (basic) for (const type of ['impact','weapon','jet']) for (let i=0;i<3;i++) {
    const file = type+i+'.wav';
    sync(new URL('sfx/'+file, shared), new URL(file, folder));
  }
  if (duel) for (const file of ['crash.wav','skid.wav','pass.wav']) {
    sync(new URL('sfx/duel/'+file, shared), new URL(file, folder));
  }
}

// Keep res://v5/ stable for existing rigs and shaders. Archived V6 supplies its
// frozen script source explicitly, while Alpha needs only shared/ and alpha/.
export function prepareCombat(game, source = new URL('combat/', shared)) {
  prepareFont(new URL('font/', game));
  prepareSounds(new URL('sfx/', game));
  const folder = new URL('v5/', game);
  mkdirSync(folder, {recursive:true});
  for (const file of ['rig.gd','deck.gd','stage.gd','audio.gd','playback.gd','combat_fx.gd','impact.gd','dust.gdshader']) {
    const text = readFileSync(new URL(file, source),'utf8').replace(/res:\/\/(?=\w+\.gd)/g,'res://v5/');
    const out = new URL(file, folder);
    if (!existsSync(out) || readFileSync(out,'utf8') !== text) writeFileSync(out, text);
  }
}
