extends SceneTree
# Run against a prepared V5 or Alpha copy. Use an external plan so no gameplay data is written.
func _initialize():
	call_deferred("run")

func record(values: Array, p: Vector3):
	values.append_array([p.x,p.y,p.z])

func run():
	var args := OS.get_cmdline_user_args()
	var data:Dictionary = JSON.parse_string(FileAccess.get_file_as_string(args[0]))
	var source:="res://v5/stage.gd" if FileAccess.file_exists("res://v5/stage.gd") else "res://stage.gd"
	var stage = load("res://fight.gd" if "--alpha" in args else source).new()
	root.add_child(stage)
	if "--alpha" in args:
		stage.add_child(load("res://v5/deck.gd").new())
		stage.cam.current=true
	if "--formation" in args:
		var menu = load("res://hangar.gd").new()
		menu.load_roster(stage.catalog)
		menu.setup({"fight":stage},stage.catalog.missions,false)
		root.add_child(menu)
		menu.show_screen("edit")
		await process_frame
		await process_frame
		var n:int = menu.roster.keys().find("probe")
		if n<9:
			push_error("Missing second page")
			quit(1)
			return
		for key in ["page/"+str(n/9),"unit/"+str(n)]:
			if not menu.hits.has(key):
				push_error("Missing formation button "+key)
				quit(1)
				return
			menu.tap(menu.hits[key].get_center())
			await process_frame
			await process_frame
		if menu.squads[menu.missions[0].id][0]!="probe":
			push_error("Failed to assign test unit")
			quit(1)
			return
		if "--frames" in args:
			await RenderingServer.frame_post_draw
			root.get_texture().get_image().save_png(args[1]+"-formation.png")
		menu.queue_free()
		await process_frame
		print("FORMATION PASS")
	var out := FileAccess.open(args[1],FileAccess.WRITE)
	var count := 0
	var contacts := 0
	var max_error := 0.0
	var fallback := 0
	for key in data.playlist:
		var plan:Dictionary = data.results[key]
		stage.configure(plan)
		if "--rewind" in args:
			var playback = load("res://v5/playback.gd").new()
			playback.setup(plan,stage.move)
			var hits:=0
			for step in 12:
				for cue in playback.advance(15.0 if step==0 else 0.0):
					if cue[0]=="impact":hits+=1
			if hits!=stage.marks.size() or not playback.done or playback.snapshot()!=plan.after:
				push_error("Skipped contact or lost playback remainder "+key)
				quit(1)
				return
			playback.seek(0)
			if playback.snapshot()!=plan.before or not playback.advance(0).is_empty():
				push_error("Stale events "+key)
				quit(1)
				return
		if stage.rigs[0].get("using_fallback"):
			fallback+=1
			if stage.rigs[0].poses.strike.shoulderL.basis.is_equal_approx(stage.rigs[0].poses.coil.shoulderL.basis):
				push_error("Static fallback "+key)
				quit(1)
				return
		var times := [0.0,.45,.71,stage.marks.back().time+.61,stage.move.duration]
		for h in stage.marks:
			times.append_array([h.time-1./60,h.time,h.time+1./60,h.time+.16])
		times.sort()
		for t in times:
			stage.pose(t)
			var values := []
			for actor in stage.rigs:
				var names:Array=actor.joints.keys()
				names.sort()
				for id in names:
					var tr:Transform3D = actor.joints[id].global_transform
					record(values,tr.origin)
					record(values,tr.basis.x.normalized())
					record(values,tr.basis.y.normalized())
				for port in actor.ports:record(values,port.global_position)
			record(values,stage.cam.position)
			record(values,stage.cam.basis.z)
			for h in stage.marks:
				if h.time!=t:continue
				contacts+=1
				var tips = stage.rigs[0].tips(h)
				for i in tips.size():
					var goal:Vector3 = stage.target_now
					if tips.size()==2:
						if plan.guard:goal=stage.rigs[1].target({"limb":"L" if i==0 else "R"})
						else:goal.z+=float(stage.rigs[1].profile.span)*(1 if i==0 else -1)
					max_error=maxf(max_error,tips[i].distance_to(goal))
				for p in stage.rigs[0].tips(h,true):record(values,p)
			out.store_line(JSON.stringify([key,t,values],"",false,true))
			count+=1
		if "--frames" in args:
			for active in [false,true]:
				stage.clear_effects()
				stage.effects=active
				for h in stage.marks:
					for i in range(-9,2):
						var time:float=h.time+i/60.
						stage.pose(time)
						if i==0:stage.impact(h)
						stage.update_fx(time,1./60)
					await RenderingServer.frame_post_draw
					var path:String=args[1]+"-"+key.replace("/","-")+"-"+str(h.time)+("-fx" if active else "-clean")+".png"
					if root.get_texture().get_image().save_png(path)!=OK:push_error("Capture failed")
			stage.effects=true
		if "--rewind" in args:
			stage.clear_effects()
			stage.pose(0)
			var initial := []
			for actor in stage.rigs:
				for joint in actor.joints.values():initial.append(joint.global_position)
			for frame in range(ceil(stage.move.duration*60)):stage.pose(frame/60.0)
			stage.pose(0)
			var i:=0
			for actor in stage.rigs:
				for joint in actor.joints.values():
					if joint.global_position.distance_to(initial[i])>.00001:
						push_error("Rewind "+key+" "+str(joint.name))
						quit(1)
						return
					i+=1
		await process_frame
	out.close()
	print("POSES pairs=",data.playlist.size()," samples=",count," contacts=",contacts," fallback=",fallback," error=",max_error)
	quit(1 if max_error>=.01 or ("--fallback" in args and fallback==0) else 0)
