extends Node3D
# A joint read by the existing roller, socket and melee solvers.
# The AnimationPlayer drives Skeleton3D directly. Only procedural corrections
# (wheel roll, planted ankles, guard and blade resets) flow in reverse.
var skeleton:Skeleton3D
var index:int

func pull():
	set_notify_local_transform(false)
	transform=skeleton.get_bone_pose(index)
	set_notify_local_transform(true)

func _notification(what:int):
	if what==NOTIFICATION_LOCAL_TRANSFORM_CHANGED and skeleton:
		skeleton.set_bone_pose(index,transform)

static func attach(model:Node3D,profile:Dictionary):
	var sk:=model.find_child("Skeleton3D",true,false) as Skeleton3D
	if not sk:return
	var selected:={}
	for socket in profile.sockets.tips+profile.sockets.jets:selected[socket.node]=true
	for name in ["waist","neck","hipL","hipR","shoulderL","shoulderR","kneeL","kneeR","ankleL","ankleR","rollerDriveL","rollerDriveR","rollerGuideL","rollerGuideR"]:
		selected[name]=true
	var needed:={}
	for i in sk.get_bone_count():
		var n:=str(sk.get_bone_name(i))
		if not selected.has(n) and not n.begins_with("Pod_"):continue
		var j:=i
		while j>=0:
			needed[j]=true
			j=sk.get_bone_parent(j)
	var links:={}
	for i in sk.get_bone_count():
		if not needed.has(i):continue
		var link:=new()
		link.name=sk.get_bone_name(i)
		link.skeleton=sk
		link.index=i
		links.get(sk.get_bone_parent(i),sk).add_child(link)
		link.pull()
		links[i]=link
	for mesh in sk.find_children("*","MeshInstance3D",true,false):
		if profile.type=="scout":mesh.lod_bias=16.0
		mesh.custom_aabb=AABB(Vector3(-110,-32,-94),Vector3(220,204,245))
