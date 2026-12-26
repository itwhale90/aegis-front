extends SceneTree
# Only copied into the temporary Alpha workspace. Reuse the real tactical rig,
# batching and imported models, but seek both versions to the same instant.
const Rig=preload("res://tactical_rig.gd")
const Armor=preload("res://armor.gd")
const NAMES=["flint","crag","swift","spire"]

func _initialize():
	run.call_deferred()

func run():
	var world:=Node3D.new()
	root.add_child(world)
	var camera:=Camera3D.new()
	world.add_child(camera)
	camera.projection=Camera3D.PROJECTION_ORTHOGONAL
	camera.size=3.6
	camera.position=Vector3(0,.87,14)
	camera.current=true
	var sun:=DirectionalLight3D.new()
	world.add_child(sun)
	sun.rotation_degrees=Vector3(-35,-30,0)
	var catalog=JSON.parse_string(FileAccess.get_file_as_string("res://catalog.json"))
	var sets:=[]
	for version in ["originals","models"]:
		var rows:=[]
		var counts:=[]
		for i in NAMES.size():
			var key:String=NAMES[i]
			var profile:Dictionary=catalog.models[key]
			var actor:=Node3D.new()
			world.add_child(actor)
			actor.position.x=(i-1.5)*1.55
			var model:Node3D=load("res://"+version+"/"+key+".glb").instantiate()
			actor.add_child(model)
			model.scale=Vector3.ONE*profile.scale
			var mixer:AnimationPlayer=model.find_children("*","AnimationPlayer",true,false)[0]
			mixer.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
			var rig:=Rig.new(actor,mixer,profile,{"clip":profile.clips.attack,"peak":profile.beats.attack[0],"motion":"field"})
			Armor.batch(actor,rig,version+"/"+key)
			counts.append(actor.find_children("*","MeshInstance3D",true,false).size())
			rows.append([actor,rig])
		print("ALPHA MESHES ",version," ",counts)
		sets.append(rows)
	var total:=0
	var worst:=0
	for clip in ["hover","boost","accelerate","brake","attack","special","hit","down"]:
		for t in [.2,.5,.8]:
			var images:=[]
			for i in NAMES.size():
				var id:String=clip
				if id=="special":id=["attack","block","attack","beam"][i]
				for group in sets:
					group[i][0].rotation.y=t*1.4
					group[i][1].seek(id,t)
				for joint in sets[0][i][1].joints:
					var x:Node3D=sets[0][i][1].joints[joint]
					var y:Node3D=sets[1][i][1].joints[joint]
					if not x.global_transform.is_equal_approx(y.global_transform):
						push_error("Pose mismatch "+NAMES[i]+" "+id+" "+joint)
						quit(2)
						return
				total+=1
			for k in 2:
				for j in 2:
					for row in sets[j]:row[0].visible=j==k
				await RenderingServer.frame_post_draw
				var image:=root.get_texture().get_image()
				image.convert(Image.FORMAT_RGBA8)
				if t==.5:
					image.save_png(ProjectSettings.globalize_path("res://../review/sync-"+clip+"-"+str(k)+".png"))
				images.append(image.get_data())
			var a:PackedByteArray=images[0]
			var b:PackedByteArray=images[1]
			var changed:=0
			if a!=b:
				for p in range(0,a.size(),4):
					if a[p]!=b[p] or a[p+1]!=b[p+1] or a[p+2]!=b[p+2]:changed+=1
			worst=maxi(worst,changed)
	print("ALPHA SYNC ",total," poses, max changed pixels ",worst)
	quit(0 if worst<1000 else 2)
