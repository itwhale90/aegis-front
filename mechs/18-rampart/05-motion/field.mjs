import {standardRig} from '../../../web/src/mechs/standard-rig.mjs';
import {palette} from './palette.mjs';
import {clips,sample} from './motion.mjs';
export const {createFieldRig,createView}=standardRig(clips,sample,palette);
