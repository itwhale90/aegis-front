import {prepareResources} from '../archive/resources.mjs';
const selected = process.argv.slice(2);
for (const project of selected.length ? selected : ['comparison','duel-v2','duel-v3','duel-v4','duel-v5']) {
  if (project === 'duel-v4') await import('../archive/duel-v4/prepare.mjs');
  else if (project === 'duel-v5') await import('../archive/duel-v5/prepare.mjs');
  else prepareResources(project);
}
