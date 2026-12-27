import {shared} from './shared.mjs';
import {clips,sample} from './motion.mjs';
import {palette} from '../../../parts/kits/heron/palette.mjs';
const [{standardRig},{defaultLines}]=await Promise.all([shared('standard-rig.mjs'),shared('pixel-ink.mjs')]);
export {clips,defaultLines};
export const {createView,createFieldRig}=standardRig(clips,sample,palette);
