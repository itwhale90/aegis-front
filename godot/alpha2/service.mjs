// Stable save IDs and foundry kit names never depend on the player-facing designation.
export const roles={
 line:'일반형',shield:'방어형',scout:'기동형',cannon:'관통형',tempest:'포격형',sniper:'저격형'
};
export function designation(type,enemy=false){
 if(!Object.hasOwn(roles,type))throw Error('Unknown service role: '+type);
 return (enemy?'VT':'RN')+'-01 '+roles[type];
}
export const corps={
 line:{base:'heron',kit:'A',weapon:'rifle'},
 shield:{base:'heronGuard',kit:'F',weapon:'shield'},
 scout:{base:'heronBlades',kit:'B',weapon:'blades'},
 cannon:{base:'heronCannon',kit:'A',weapon:'cannon'},
 tempest:{base:'heronMissiles',kit:'F',weapon:'missiles'},
 sniper:{base:'heronSniper',kit:'B',weapon:'sniper'}
};
export const imperialKey=type=>'valter_'+type;
export const archiveKeys=['flint','crag','swift','spire'];
export const issue=Object.fromEntries(Object.entries(corps).map(([type,{base}])=>[type,[base,imperialKey(type)]]));
