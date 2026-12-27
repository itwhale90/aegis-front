extends SceneTree
# Re-sample the real rigs with a fixed clock. No GPU readback or animation player tick.
func _initialize():
	call_deferred("audit")

func audit():
	var stage:=preload("res://stage.gd").new()
	root.add_child(stage)
	var floor_y:=10.0
	var max_delta:=0.0
	var worst:=0.0
	var failed:=false
	var tests:=0
	for test_index in range(2*stage.catalog.playlist.size()):
		stage.wide=test_index>=stage.catalog.playlist.size()
		var key:String=stage.catalog.playlist[test_index%stage.catalog.playlist.size()]
		stage.configure(stage.catalog.results[key])
		var prev:=Vector3.ZERO
		var low:=10.0
		var row_min:=1.0
		var row_max:=0.0
		var edge:=0.0
		var peak_t:=0.0
		var parts:=[]
		for actor in stage.actors:
			for child in actor.find_children("*","MeshInstance3D",true,false):
				if not child.name.begins_with("Jet"):parts.append([child,child.get_aabb()])
		for j in range(int(stage.move.duration*60)+1):
			var t:=j/60.0
			stage.pose(t)
			var pos:=stage.actors[0].position
			if j:max_delta=maxf(max_delta,(pos-prev).length())
			prev=pos
			if j%3!=0:continue
			var cam:Camera3D=stage.cam
			var world_to_view:=cam.global_transform.affine_inverse()
			var k:=.5/tan(deg_to_rad(cam.fov*.5))
			for pair in parts:
				var trans:Transform3D=pair[0].global_transform
				var bounds:AABB=pair[1]
				var local:AABB=world_to_view*trans*bounds
				low=minf(low,(trans*bounds).position.y)
				var extent:float=k/maxf(.001,-local.end.z)
				var high:float=.5-local.position.y*extent
				if high>row_max:peak_t=t
				row_max=maxf(row_max,high)
				row_min=minf(row_min,.5-local.end.y*extent)
				edge=maxf(edge,maxf(-local.position.x,local.end.x)*extent*9/16)
			tests+=1
		print("wide " if stage.wide else "auto ",key," y=",snappedf(low,.001)," screen=",snappedf(row_min,.001),"...",snappedf(row_max,.001)," time=",peak_t," width=",edge)
		worst=maxf(worst,row_max)
		floor_y=minf(floor_y,low)
		if row_min<.118 or row_max>.849 or edge>.499 or low<-.01:failed=true
	print("SAMPLES ",tests," min height=",floor_y," max 60hz step=",max_delta," max screen y=",worst)
	quit(1 if failed else 0)
