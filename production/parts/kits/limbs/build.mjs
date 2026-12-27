import {writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {pack,unpack} from '../../../../tools/foundry/glb.mjs';
import {groups,slotOf} from '../../../../tools/foundry/slots.mjs';
import {heroArms} from './hero-arms.mjs';
import {heroLegs} from './hero-legs.mjs';
import {velka} from './velka.mjs';

const expected=new Set(groups.filter(g=>['arms','legs'].includes(g.id)).flatMap(g=>g.members));
export function forgeLimbs(kit){
 const {id}=kit;
 const parts=kit.markKind?velka(id):[...heroArms(id),...heroLegs(id)];
 assert.deepEqual(new Set(parts.map(slotOf)),expected);
 const nodes=[...new Set(parts.map(p=>p.parent))].map(name=>({name}));
 const bytes=pack({parts,nodes},{merge:false});
 assert.deepEqual(unpack(bytes).parts,parts);
 writeFileSync(new URL(id+'.glb',import.meta.url),bytes);
 console.log(id,parts.length,bytes.length);
 return 'limbs/'+id+'.glb';
}
