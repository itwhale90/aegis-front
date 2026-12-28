extends "res://v5/rig.gd"

var links:Array=[]
func seek(id:String,t:float):
	super.seek(id,t)
	if links.is_empty() and joints.waist.has_method("pull"):
		for joint in joints.values():
			if joint.has_method("pull"):links.append(joint)
	for link in links:link.pull()
	# After each launch the tactical arc owns the projectile. Restore
	# all rounds and the stowed pod angle even on a skipped attack.
	if profile.get("type","")=="tempest":
		var firing:bool=id==profile.clips.attack
		for side in ["L","R"]:
			var pod:String="Pod_"+side
			if not firing:
				joints[pod].position=Vector3.ZERO
				joints[pod].quaternion=Quaternion(Vector3.RIGHT,-.06)
			for i in 6:
				var round_node:Node3D=joints[pod+"Round"+str(i)]
				var beat:float=profile.beats.attack[i*2+(1 if side=="R" else 0)]
				round_node.visible=not firing or t<beat or t>.91
				if not round_node.visible:round_node.scale=Vector3.ONE*.0001
				if not firing:
					round_node.position.z=15.
					round_node.scale=Vector3.ONE
					joints[pod+"Round"+str(i)+"Jet"].scale=Vector3.ONE*.001
	# Both airborne and roller Herons key the blade lengths only in attack.
	# A skipped cut must extinguish even if its final key was never visited.
	if profile.get("passThrough",false) and id!=profile.clips.attack:
		for edge in ["edgeL","edgeR"]:
			if joints.has(edge):joints[edge].scale=Vector3.ONE*.001

# Field attacks use the authored GLB timeline. Close-ups can still target this
# rig's chest or the two edges of the single guard plate.
func target(hit:Dictionary)->Vector3:
	if not guarding:return torso.to_global(chest)
	var center:=contact_point()
	if hit.limb=="both":return center
	return center+Vector3.BACK*profile.guard.width*model_scale()*.28*(1 if hit.limb=="L" else -1)

func contact_point(beam:=false)->Vector3:
	# Use the precise muzzle offset, including hollow barrels whose collision
	# surface would resolve to the breech.
	# The handheld cannon uses a single bore for both rounds and beams.
	var spec:Dictionary=profile.sockets.tips[1 if beam and profile.sockets.tips.size()>1 else 0]
	return tip_nodes[spec.node].to_global(vector(spec.offset))

func duration(clip:String)->float:
	return mixer.get_animation(clip).length
