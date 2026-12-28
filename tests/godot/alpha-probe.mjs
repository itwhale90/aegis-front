// node --import ./tests/godot/alpha2-probe.mjs --test tests/godot/alpha2-rules.test.mjs
// Preload before the rules module builds its local ID lookup. Nothing is saved.
import assert from 'node:assert/strict';
import {roster} from '../../godot/alpha2/roster.mjs';
import source from '../../mechs/05-regulus/mech.json' with {type:'json'};

assert.ok(!Object.hasOwn(roster,'probe'),'Test package key already used');
roster.probe={
 ...structuredClone(roster.regulus),
 id:'99-probe',
 name:'검증기',
 field:{...source.battle}
};
