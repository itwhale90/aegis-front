// Both comparison models use the same neutral joints and local axes.
export function setRegulusPose(root,hover){
 // Pitch around the pelvis without changing the authored rest transforms.
 const body=root.getObjectByName('Regulus_R1');
 const pitch=hover ? .135 : 0;
 body.rotation.x=pitch;
 body.position.set(0,57.35*(1-Math.cos(pitch)),-57.35*Math.sin(pitch));
 for(const sign of [-1,1]){
  const side=sign<0?'L':'R';
  const set=(name,x,z=0)=>root.getObjectByName(name+side).rotation.set(hover?x:0,0,hover?z:0);
  set('hip',sign<0 ? -.31 : -.2,sign*.155);
  set('knee',sign<0 ? .94 : .88);
  set('ankle',.04);
  set('jetMount',sign<0 ? .18 : .46,sign<0 ? -.05 : -.54);
  set('booster',.16,-sign*.09);
  set('shoulder',sign<0 ? -.15 : -.08,sign*.084);
  set('elbow',-.26);
  set('wrist',sign<0 ? .41 : .34,-sign*.084);
 }
 const lance=root.getObjectByName('lance');
 if(lance)lance.rotation.set(hover ? .11 : 0,hover ? .09 : 0,0);
}
