import {palette} from './palette.mjs';
import {standardRig} from '../../../web/src/mechs/standard-rig.mjs';
import {clips,sample} from './motion.mjs';
export {clips};
export {defaultLines} from '../../../web/src/mechs/pixel-ink.mjs';
export const {createView,createFieldRig}=standardRig(clips,sample,palette);
