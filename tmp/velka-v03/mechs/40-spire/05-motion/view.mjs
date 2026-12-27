import {standardRig} from '../../../../../web/src/mechs/standard-rig.mjs';
import {clips,sample} from './motion.mjs';
import {palette} from './palette.mjs';
export {clips};
export const defaultLines={outer:3,inner:2};
export const {createView,createFieldRig}=standardRig(clips,sample,palette);
