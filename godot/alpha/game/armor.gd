extends RefCounted
# Preserve the V5 rig, socket points, individually animated meshes and foot markers.
# Reuse a single surface for static pieces with the same joint and material.
static var surfaces:={}

static func batch(root:Node3D,rig,model:String):
	var excluded:={}
	for side in rig.feet:
		for foot in side:excluded[foot[0]]=true
	for i in rig.mixer.get_animation_list():
		var animation:Animation=rig.mixer.get_animation(i)
		for track in animation.get_track_count():
			var path:=animation.track_get_path(track).get_concatenated_names()
			var node:Node=rig.mixer.get_node(rig.mixer.root_node).get_node_or_null(NodePath(path))
			if node is MeshInstance3D:excluded[node]=true
	var groups:={}
	for piece:MeshInstance3D in root.find_children("*","MeshInstance3D",true,false):
		if excluded.has(piece) or piece.get_child_count() or piece.mesh.get_surface_count()!=1:continue
		if not piece.transform.is_equal_approx(Transform3D.IDENTITY) or not piece.visible:continue
		var material:=piece.get_active_material(0)
		if not material:continue
		var key:=model+"/"+str(root.get_path_to(piece.get_parent()))+"/"+str(material.get_instance_id())
		if not groups.has(key):groups[key]=[]
		groups[key].append(piece)
	for key in groups:
		var group:Array=groups[key]
		if group.size()<2:continue
		var first:MeshInstance3D=group[0]
		if not surfaces.has(key):
			var tool:=SurfaceTool.new()
			for piece in group:tool.append_from(piece.mesh,0,Transform3D.IDENTITY)
			tool.set_material(first.get_active_material(0))
			surfaces[key]=tool.commit()
		first.mesh=surfaces[key]
		for i in range(1,group.size()):group[i].free()
