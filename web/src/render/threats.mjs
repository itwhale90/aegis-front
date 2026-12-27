import {at,trialOptions,canControl} from '../../../core/battle/rules.mjs';
import {approachPlan} from '../../../core/battle/planning.mjs';
import {cachedThreat} from '../../../core/battle/threat-rules.mjs';
export {threatAt,announcedBeams} from '../../../core/battle/threat-rules.mjs';

export function threatPreview(s,ui){
 const u=s.units[s.selected];if(ui.busy||s.outcome||!canControl(s,u)||u.acted)return null;
 let position=null,kind='move',type='move',approach=null;
 if(ui.menu?.kind==='enemy'){position={x:u.x,y:u.y};kind='current';}
 else if(s.mode==='jump'){
  const p=ui.target||ui.hover,plan=p&&trialOptions(s,u.id).jump.find(v=>v.x===p.x&&v.y===p.y);
  if(plan){position=plan;kind='jump';type=plan.steps;}
 }else if(!ui.menu&&s.mode==='move'&&ui.hover){
  const hovered=at(s,ui.hover.x,ui.hover.y);
  if(hovered?.team==='enemy'){
   approach=approachPlan(s,u.id,hovered.id);if(approach){position=approach;type=approach.steps||approach.moveType||'move';kind=approach.needsMove?'approach':'current';}
  }else if(!hovered||hovered.id===u.id){
   const {walk,jump}=trialOptions(s,u.id),plan=[...walk,...jump].find(v=>v.x===ui.hover.x&&v.y===ui.hover.y);
   if(plan){position=plan;type=plan.steps;if(plan.moveType==='jump')kind='jump';}
  }
 }
 if(!position&&ui.allEnemyRanges&&s.pendingMove?.id===u.id&&!ui.menu){
  position={x:u.x,y:u.y};kind='current';
 }
 if(!position)return null;
 const report=cachedThreat(s,u.id,position,type);
 return report?{...report,kind,approach}:null;
}
