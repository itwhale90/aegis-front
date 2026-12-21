import {at,reachable,moveOptions,canControl} from './rules.mjs';
import {approachPlan} from './planning.mjs';
import {cachedThreat} from './threat-rules.mjs';
export {threatAt,announcedBeams} from './threat-rules.mjs';

export function threatPreview(s,ui){
 const u=s.units[s.selected];if(ui.busy||s.outcome||!canControl(s,u)||u.acted)return null;
 let position=null,kind='move',type='move',approach=null;
 if(ui.menu?.kind==='enemy'){position={x:u.x,y:u.y};kind='current';}
 else if(s.mode==='jump'){
  const p=ui.target||ui.hover;if(p&&reachable(s,u.id,true).some(v=>v.x===p.x&&v.y===p.y)){position=p;kind='jump';type='jump';}
 }else if(!ui.menu&&s.mode==='move'&&ui.hover){
  const hovered=at(s,ui.hover.x,ui.hover.y);
  if(hovered?.team==='enemy'){
   approach=approachPlan(s,u.id,hovered.id);if(approach){position=approach;type=approach.steps||approach.moveType||'move';kind=approach.needsMove?'approach':'current';}
  }else if((!hovered||hovered.id===u.id)&&moveOptions(s,u.id).some(v=>v.x===ui.hover.x&&v.y===ui.hover.y))position=ui.hover;
 }
 if(!position)return null;
 const report=cachedThreat(s,u.id,position,type);
 return report?{...report,kind,approach}:null;
}
