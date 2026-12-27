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
