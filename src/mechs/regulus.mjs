// Compatibility entry point for the Regulus impact lab.
import {mechOf} from '../battle/roster.mjs';
import {loadField} from './package-field.mjs';
export {playStrike} from './package-field.mjs';
export const loadRegulus=renderer=>loadField(mechOf({mech:'05-regulus'}),renderer);
