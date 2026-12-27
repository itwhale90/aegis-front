extends RefCounted
# Deterministic input review, never reads or writes a player's save.
var g
var checks:=0
var headless:=DisplayServer.get_name()=="headless"
var seen:={}
var bench:="--bench" in OS.get_cmdline_user_args()
var capture:=""
var record_pass:="--record-pass" in OS.get_cmdline_user_args()
var crossed:=false
var pass_frame:=0

func record_strike():
	var index:=pass_frame
	pass_frame+=1
	await RenderingServer.frame_post_draw
	var dir:=ProjectSettings.globalize_path("res://../../../test-output/swift-pass/")
	DirAccess.make_dir_recursive_absolute(dir)
	g.get_viewport().get_texture().get_image().save_jpg(dir+"%03d.jpg"%index,.97)


func check(ok:bool,what:String):
	if not ok:
		push_error("Alpha check failed: "+what+" "+g.status+" "+g.hangar.notice)
		g.get_tree().quit(2)
	checks+=1

func shot(key:String):
	if headless or seen.has(key):return
	seen[key]=true
	await RenderingServer.frame_post_draw
	g.get_viewport().get_texture().get_image().save_png(ProjectSettings.globalize_path("res://../review/"+key+".png"))

func frames(n:int):
	for i in n:await g.get_tree().process_frame

func settle():
	var start:=Time.get_ticks_msec()
	while g.busy:
		if Time.get_ticks_msec()-start>40000:
			check(false,"transaction timeout")
			return
		if headless and g.active.is_empty():OS.delay_msec(2)
		await frames(1)
		if record_pass and not headless and capture=="red-blades":record_strike()
		if g.fighting and g.blend>.98 and g.fight.player.hits>0:
			shot("impact")
			if g.fight.plan.action in ["sword","flurry"]:
				shot(g.fight.plan.action+str(g.fight.player.hits))
			if g.fight.player.hits==2:shot("combo")
			if g.fight.furnace and g.fight.player.clock>1.:shot("furnace")
		if capture!="" and not g.active.is_empty() and g.progress>=g.director.contact-.0001:
			if capture=="red-blades":
				if not g.director.pass_through:continue
				if is_equal_approx(g.progress,g.director.contact):
					var blade:Vector3=g.rigs[g.active.event.id].contact_point()
					check(blade.distance_to(g.director.target+Vector3.UP*.74)<.02,"leading blade meets target")
				if not crossed and g.progress>=.62:
					var id:String=g.active.event.id
					var run:Vector3=g.director.target-g.yard.point(g.active.before.units[id])
					run.y=0.
					var past:Vector3=g.units[id].position-g.director.target
					check(past.dot(run.normalized())>1.2,"blades cross beyond the target")
					crossed=true
					shot("red-pass")
				if g.progress>=.80:shot("red-bank")
			shot(capture)
	await frames(3)

func click(pos:Vector2):
	var mouse:=InputEventMouseButton.new()
	mouse.button_index=MOUSE_BUTTON_LEFT
	mouse.position=pos
	mouse.pressed=true
	g._input(mouse)
	await settle()

func press(key:String):
	var hits:Dictionary=g.hangar.hits if g.hangar.visible else g.hud.hits
	check(hits.has(key),"button "+key)
	if hits.has(key):await click(hits[key].get_center())

func fire(x:int,y:int,e:String):
	await click(g.board_pos({"x":x,"y":y}))
	check(not g.aim.is_empty(),"aim "+e)
	if g.aim.is_empty():return
	var after=g.aim.changes.filter(func(c):return c.id==e)[0].after
	await shot("aim")
	await press("fire")
	if g.dialog=="friendly":await press("friendly")
	check(g.state.units[e].hp==after and not g.fighting,"preview "+e)

func benchmark():
	for i in [1,2]:
		g.choose_quality(i)
		await frames(24)
		var times:=[]
		var start:=Time.get_ticks_usec()
		var prev:=start
		for j in 100:
			await frames(1)
			var now:=Time.get_ticks_usec()
			times.append((now-prev)/1000.)
			prev=now
		times.sort()
		print("BENCH units=%d quality=%d fps=%.1f p95_ms=%.2f draw=%d"%[g.units.size(),i,100000000./(prev-start),times[94],Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)])
	g.choose_quality(0)

func red_company():
	await press("map/4")
	check(g.hangar.missions[g.hangar.selected].id=="red-company","red mission")
	await shot("red-map")
	await press("edit")
	await press("page/1")
	await shot("red-squad")
	# Give the shield the lead slot for a turn-one bash.
	await press("unit/"+str(g.hangar.roster.keys().find("crag")))
	await press("deploy")
	await press("replace")
	await click(g.board_pos({"x":5,"y":4}))
	capture="red-bash"
	await fire(6,4,"e1")
	capture=""
	check(g.state.units.e1.x==7,"single shield push")
	await press("reset")
	await press("lobby")
	await press("edit")
	await press("restore")
	await press("deploy")
	await press("replace")
	check(g.state.scenario=="red-company" and g.units.size()==8,"red deployment")
	await shot("red-field")
	capture="red-rifle"
	await fire(6,4,"e1")
	check(g.director.projectile_starts.size()==5,"rifle burst")
	capture="red-guard"
	await press("shield")
	check(g.state.units.a2.guarding,"single shield guard")
	capture=""
	await click(g.board_pos({"x":5,"y":4}))
	# Inspect a single strike at normal speed and the closest field zoom.
	for i in range((g.SPEED.size()-g.rate)%g.SPEED.size()):await press("speed")
	for i in 4:g.command("zoom_in")
	await frames(14)
	var scout:String=g.state.selected
	var start:Vector3=g.yard.point(g.unit())
	capture="red-blades"
	await fire(6,4,"e1")
	check(crossed and g.director.projectile_starts.size()==1,"single pass-through strike")
	check(g.state.selected==scout and g.unit().get("withdraw",false),"forearm blades withdraw")
	check(g.yard.point(g.unit())==start and g.units[scout].position.distance_to(start+Vector3.UP*.31)<.06,"pass returns to launch tile")
	capture=""
	await shot("red-recover")
	await press("camera")
	await frames(14)
	await press("wait")
	await press("beam")
	capture="red-beam"
	await fire(6,2,"e2")
	check(g.director.projectile_starts.size()==1 and g.state.units.e3.shieldHp==0,"beam stopped by shield")
	capture=""
	if g.dialog=="end":await press("close")
	await press("reset")
	await press("lobby")

func run(host):
	g=host
	await frames(5)
	await shot("title")
	await press("maps")
	await shot("maps")
	await press("edit")
	await press("unit/8")
	check(g.hangar.squads.factory[0]=="sniper","swap")
	await shot("squad")
	await press("restore")
	await press("deploy")
	check(g.state.selected=="a6" and g.units.size()==16,"factory")
	await shot("factory")
	await press("info")
	await shot("info")
	await press("close")
	if bench:await benchmark()
	await fire(5,7,"e4")
	await press("reset")
	await press("lobby")
	await press("back")
	await press("resume")
	check(g.state.units.a6.acted and g.state.units.e4.hp==2,"resume")
	await press("reset")
	await press("retry")
	await press("pick/a8")
	await click(g.board_pos({"x":5,"y":6}))
	await press("back")
	check(g.state.pending=="" and not g.unit().get("comboReady",false),"cancel combo")
	await press("fx")
	await click(g.board_pos({"x":5,"y":6}))
	capture="sword-tactical"
	await fire(5,7,"e4")
	capture=""
	check(g.state.units.a8.get("bladeGuard",false),"tactical guard")
	await press("fx")
	await press("reset")
	await press("retry")
	for ally in ["a7","a1","a8"]:
		await press("pick/"+ally)
		await click(g.board_pos({"x":5,"y":6}))
		check(g.state.pending==ally,"trial "+ally)
		await fire(5,7,"e4")
		check(g.yard.transform==Transform3D.IDENTITY,"field restored")
		if ally=="a8":
			check(g.fight.player.hits==3 and g.state.units.a8.get("bladeGuard",false),"blade combo")
			await shot("counter")
		await press("reset")
		await press("retry")
	await press("pick/a5")
	await press("salvo")
	capture="salvo"
	await fire(5,7,"e4")
	capture=""
	await press("pick/a4")
	await press("beam")
	await click(g.board_pos({"x":2,"y":5}))
	capture="beam"
	await press("fire")
	if g.dialog=="friendly":await press("friendly")
	capture=""
	for i in [1,2,3]:
		await press("reset")
		await press("lobby")
		await press("map/%d"%i)
		await press("deploy")
		await press("replace")
		check(g.yard.width==[16,12,20,24][i],"width")
		await shot("stage%d"%i)
		if i==1:
			await press("pick/a2")
			capture="shield"
			await press("shield")
			check(g.state.units.a2.guarding,"guard")
			await press("reset")
			await press("retry")
			capture="burst"
			await fire(6,5,"e1")
		if i==2:
			capture="sniper"
			await fire(9,3,"e1")
		capture=""
		if i==3:
			if bench:await benchmark()
			var step=g.packet.menu.moves[0]
			g.click_cell(Vector2i(step.x,step.y))
			await settle()
			check(g.state.pending!="","move")
			await press("back")
			check(g.state.pending=="","undo")
			await press("speed")
			await press("speed")
			await press("end")
			await press("confirm")
			check(g.state.turn==2,"enemy turn")
			await shot("turn")
	await press("reset")
	await press("lobby")
	await red_company()
	var map={"version":2,"name":"Alpha QA","tiles":[],"heights":[],"positions":{"a1":{"type":"scout","team":"ally","x":1,"y":2},"e1":{"type":"line","team":"enemy","x":2,"y":2}},"objective":{"x":1,"y":3}}
	for y in 8:
		map.tiles.append(["floor","floor","floor","floor","floor","floor","floor","floor"])
		map.heights.append([0,0,0,0,0,0,0,0])
	g.inspect_map(JSON.stringify(map))
	await settle()
	check(g.hangar.missions.back().id=="custom","import")
	check(not g.hangar.hits["map/5"].intersects(g.hangar.hits["import"]),"import button stays clear of custom mission")
	await press("deploy")
	await press("replace")
	check(g.yard.width==8,"custom")
	await click(g.board_pos(map.objective))
	await press("wait")
	check(g.state.pending=="","move committed")
	check(g.dialog=="result" and g.state.outcome=="victory","objective")
	await shot("victory")
	print("ALPHA REVIEW PASS ",checks)
	g.get_tree().quit()
