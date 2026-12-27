extends "res://v5/rig.gd"

func seek(id:String,t:float):
	super.seek(id,t)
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
