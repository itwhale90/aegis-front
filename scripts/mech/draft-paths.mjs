import {existsSync} from 'node:fs';

const root=new URL('../../',import.meta.url);
export const drafts=new URL('production/drafts/',root);

// Keep existing work in tmp/ addressable without creating two drafts for one ID.
export function draftFolder(id,project=root){
 if(!/^\d{2,}-[a-z0-9-]+$/.test(id))throw Error('Invalid mech ID');
 const current=new URL('production/drafts/'+id+'/',project);
 const previous=new URL('tmp/'+id+'/',project);
 return !existsSync(new URL('mech.json',current))&&existsSync(new URL('mech.json',previous))?previous:current;
}

// Published previews and old saves still address the runtime package in mechs/.
const velkaSources=new Set(['37-flint','38-crag','39-swift','40-spire']);
export function productionFolder(id,project=root){
 if(!/^\d{2,}-[a-z0-9-]+$/.test(id))throw Error('Invalid mech ID');
 const folder=velkaSources.has(id)?'tmp/initial-mechs/velka/':'mechs/';
 return new URL(folder+id+'/06-production/',project);
}
