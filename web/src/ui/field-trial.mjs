import {trialBattle} from '../../../core/battle/field-trial.mjs';
import {readDraft} from '../mechs/draft.mjs';

export async function openTrial(id){
 const {mech,dir,preview}=await readDraft(id);
 if(!mech.study?.field)throw Error('준비되지 않은 전장 시연');
 return {...trialBattle(mech,{trialBase:dir.href,preview:preview.href}),preview:preview.href};
}
