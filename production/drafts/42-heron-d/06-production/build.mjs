// Build the complete draft once. Sample that same skeleton when baking each detachable set.
import {readFileSync,writeFileSync} from 'node:fs';
import {buildDraft} from '../../../../scripts/mech/build-draft.mjs';
import {bakeClips} from '../../../../scripts/mech/bake-clips.mjs';
import {loadGLB} from '../../../../scripts/mech/final-plan.mjs';
import {clips,sample} from '../05-motion/motion.mjs';

const src=new URL('./',import.meta.url);
const kit=new URL('../../../parts/kits/heron-d/',src);
await buildDraft(new URL('../',src));
const {scene:source}=await loadGLB(new URL('blockout.glb',src));
for(const slot of ['arms','torso','legs']){
 const file=readFileSync(new URL(slot+'.glb',src));
 // Each bake must start from the actual bind pose, never from the last frame of another part.
 const root=source.clone(true);
 const takes={...clips};
 if(slot==='torso')delete takes.rest; // Neutral torso has no animated channels.
 const data=bakeClips({root,clips:takes,sample,file});
 writeFileSync(new URL(slot+'.glb',kit),data);
}
