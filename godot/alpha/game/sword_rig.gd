extends "res://v5/rig.gd"
# Only the off-hand is a guard plane. The primary edge and the buckler have
# independent reach, orientation and contact phases even on a borrowed swing.
var strike:Dictionary={}

func bind_tip(id:String,p:Vector3,side:String,spec:Dictionary={}):
	super.bind_tip(id,p,side,spec)
	if side=="L":shields.erase(id)

func tips(hit:Dictionary,trace:=false)->Array[Vector3]:
	# The alpha scene draws the swept blade as a ribbon instead of a tip flare.
	var points:Array[Vector3]=[]
	if not trace:points.append(tip(sides[hit.limb][0]))
	return points

func target(hit:Dictionary)->Vector3:
	if not guarding:return torso.to_global(chest)
	var id:String=sides.R[0]
	var front:=tip(id)
	# Paired claws converge on opposite edges of one shield, never on the sword.
	if hit.limb=="both":return front
	var half:float=shields[id].width*model_scale()*.28
	return front+Vector3.BACK*half*(1 if hit.limb=="L" else -1)

func attack(t:float):
	var move:Dictionary=action if strike.is_empty() else strike
	var hits:Array=move.hits
	var start:float=hits[0].time-.68
	var finish:float=hits.back().time+.75
	if t<=start or t>=finish:return
	var phase:=0.
	var last_time:=start
	for h in hits:
		if t<=h.time:
			phase=remap(t,last_time,h.time,phase,h.phase)
			break
		last_time=h.time
		phase=h.phase
	if t>hits.back().time:phase=remap(t,last_time,finish,phase,1.)
	var w:=smoothstep(start,start+.13,t)*(1.-smoothstep(finish-.17,finish,t))
	var rest:Dictionary={}
	if w<1.:
		for joint:Node3D in joints.values():rest[joint]=joint.transform
	seek(profile.clips.combo if move.clip=="combo" else action.clip,phase)
	for joint:Node3D in rest:joint.transform=rest[joint].interpolate_with(joint.transform,w)
