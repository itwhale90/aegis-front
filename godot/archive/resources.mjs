import {prepareFont, prepareSounds, sync} from '../shared/resources.mjs';

export function prepareResources(project) {
  if (project === 'comparison') {
    const folder = new URL('comparison/godot/',import.meta.url);
    sync(new URL('comparison/shared/scenario.json',import.meta.url), new URL('data/scenario.json',folder));
    sync(new URL('duel-v2/game/regulus.glb',import.meta.url), new URL('assets/regulus.glb',folder));
    prepareFont(new URL('assets/', folder));
    return;
  }
  if (!['duel-v2','duel-v3','duel-v4','duel-v5'].includes(project)) throw Error('Unknown project '+project);
  const game = new URL(project+'/game/',import.meta.url);
  if (project === 'duel-v3') prepareFont(game);
  prepareSounds(new URL('sfx/', game), {duel: project === 'duel-v3' || project === 'duel-v5'});
}
