extends "res://review.gd"

# Independent launches with --disable-vsync --fixed-fps 30 -- --bench-issue
# plus --baseline, --first-skin or neither. Fixed simulation, real timer.
const WARMUP := 120
const SAMPLES := 180
const ROUNDS := 3
var variant := "baseline" if "--baseline" in OS.get_cmdline_user_args() else ("first" if "--first-skin" in OS.get_cmdline_user_args() else "optimized")
var report := {}

func reset_clocks():
	g.clock=0.
	g.tick=0
	g.yard.flame_clock=0.
	# Omit the changing FPS text from both reference images.
	g.fps=0
	g.sample_start=Time.get_ticks_msec()

func geometry():
	var total:=0
	var surfaces:=0
	var details:={}
	for actor:Node3D in g.units.values():
		var meshes:=actor.find_children("*","MeshInstance3D",true,false)
		total+=meshes.size()
		for piece:MeshInstance3D in meshes:
			if piece.mesh:surfaces+=piece.mesh.get_surface_count()
		details[actor.get_meta("model")]=meshes.size()
	report.meshes=total
	report.surfaces=surfaces
	report.by_model=details

func measure(view:Dictionary):
	reset_clocks()
	await frames(WARMUP)
	view.distance=g.desired
	view.static_bytes=Performance.get_monitor(Performance.MEMORY_STATIC)
	view.video_bytes=Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED)
	view.buffer_bytes=Performance.get_monitor(Performance.RENDER_BUFFER_MEM_USED)
	view.texture_bytes=Performance.get_monitor(Performance.RENDER_TEXTURE_MEM_USED)
	for i in ROUNDS:
		view.rounds.append(await sample_idle())

func sample_idle():
	var times:Array[int]=[]
	var calls:Array[int]=[]
	var primitives:Array[int]=[]
	var start:=Time.get_ticks_usec()
	var last:=start
	for i in SAMPLES:
		await g.get_tree().process_frame
		var now:=Time.get_ticks_usec()
		times.append(now-last)
		last=now
		calls.append(int(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)))
		primitives.append(int(Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME)))
	times.sort()
	calls.sort()
	primitives.sort()
	var mid:=floori(SAMPLES*.5)
	return {
		"fps":1000000.0*SAMPLES/maxi(1,last-start),
		"median_ms":(times[mid-1]+times[mid])*.0005,
		"p95_ms":times[ceili(SAMPLES*.95)-1]*.001,
		"calls":calls[mid],"primitives":primitives[mid]
	}

func attack(id:String,cell:Vector2i,kind:String):
	await press("pick/"+id)
	if kind=="salvo":g.command("salvo")
	g.click_cell(cell)
	check(not g.aim.is_empty(),"preview "+kind)
	if g.aim.is_empty():return
	var expected:Array=g.aim.changes.duplicate(true)
	g.focus=g.goal
	g.distance=g.desired
	await frames(10)
	g.confirm_aim()
	if g.dialog=="friendly":g.command("friendly")
	var began:=Time.get_ticks_msec()
	var started:=false
	while g.busy:
		await frames(1)
		if Time.get_ticks_msec()-began>30000:
			check(false,"attack timeout")
			return
		if g.active.is_empty() or g.active.event.id!=id:continue
		if not started:
			started=true
			reset_clocks()
		if g.progress>.54 and not report.has(kind):
			report[kind]=g.progress
			await shot("bench-"+variant+"-"+kind)
	check(report.has(kind),"capture "+kind)
	for change in expected:
		check(g.state.units[change.id].hp==change.after,"preview "+change.id)
	await frames(12)

func run(host):
	g=host
	if headless:
		check(false,"renderer required for issue benchmark")
		return
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path("res://../review"))
	await frames(8)
	await press("maps")
	await press("deploy")
	check(g.units.size()==12 and g.review,"isolated factory deployment")
	g.choose_quality(1)
	report={"variant":variant,"adapter":RenderingServer.get_video_adapter_name(),
		"resolution":str(g.get_window().size),"quality":g.quality,"units":g.units.size(),
		"warmup":WARMUP,"samples_per_round":SAMPLES,"rounds":[]}
	await measure(report)
	geometry()
	# Readback, disk I/O and worker latency stay outside the measured interval.
	reset_clocks()
	await frames(12)
	await shot("bench-"+variant+"-field")
	g.desired=g.max_distance
	g.distance=g.desired
	report.far={"rounds":[]}
	await measure(report.far)
	reset_clocks()
	await frames(12)
	await shot("bench-"+variant+"-far")
	g.desired=report.distance
	g.distance=g.desired
	await frames(8)
	g.command("zoom_in")
	g.command("zoom_in")
	await attack("a5",Vector2i(6,7),"salvo")
	await attack("a6",Vector2i(9,2),"sniper")
	await lineup()
	var data:=JSON.stringify(report)
	var path:=ProjectSettings.globalize_path("res://../review/bench-"+variant+".json")
	var file:=FileAccess.open(path,FileAccess.WRITE)
	check(file!=null,"write "+path)
	if not file:return
	file.store_line(data)
	file.close()
	print("ISSUE_BENCH ",data)
	g.get_tree().quit()

# Match bone poses at fixed times, independent of AI and rendering throughput.
func lineup():
	g.set_process(false)
	g.hud.hide()
	for child in g.yard.get_children():
		if child is Node3D and not child is DirectionalLight3D:child.hide()
	g.cam.projection=Camera3D.PROJECTION_ORTHOGONAL
	g.cam.size=6.7
	g.cam.position=Vector3(0,1.0,12)
	g.cam.rotation=Vector3.ZERO
	var rows:=[]
	for type in ["shield","scout","line","cannon","tempest","sniper"]:
		for side in 2:
			var id:String=g.state.units.keys().filter(func(k):return g.state.units[k].type==type and k.begins_with("a" if side==0 else "e"))[0]
			var actor:Node3D=g.units[id]
			actor.show()
			for mesh in g.fades[id]:
				mesh.material_override=null
				mesh.transparency=0
			rows.append([actor,g.rigs[id]])
	for pose in ["hover","dash","attack"]:
		for i in rows.size():
			var actor:Node3D=rows[i][0]
			var rig=rows[i][1]
			actor.position=Vector3((i%4-1.5)*2.88,(1-floori(i/4.))*2.16,0)
			actor.rotation=Vector3(0,.48 if pose=="hover" else -1.1 if pose=="dash" else -.50,0)
			rig.hover(0.)
			rig.seek(pose,rig.profile.beats.attack[0] if pose=="attack" else .37)
		await frames(4)
		await shot("bench-"+variant+"-"+pose)
