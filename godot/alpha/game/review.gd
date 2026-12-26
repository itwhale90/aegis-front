extends RefCounted
# Deterministic input review, never reads or writes a player's save.
var g
var checks:=0
var headless:=DisplayServer.get_name()=="headless"
var seen:={}
var bench:="--bench" in OS.get_cmdline_user_args()
var capture:=""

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
		if g.fighting and g.blend>.98 and g.fight.player.hits>0:
			shot("impact")
			if g.fight.player.hits==2:shot("combo")
			if g.fight.furnace and g.fight.player.clock>1.:shot("furnace")
		if capture!="" and not g.active.is_empty() and g.progress>.45:shot(capture)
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
	check(g.state.selected=="a6" and g.units.size()==15,"factory")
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
	for ally in ["a7","a1"]:
		await press("pick/"+ally)
		await click(g.board_pos({"x":5,"y":6}))
		check(g.state.pending==ally,"trial "+ally)
		await fire(5,7,"e4")
		check(g.yard.transform==Transform3D.IDENTITY,"field restored")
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
	var map={"version":2,"name":"Alpha QA","tiles":[],"heights":[],"positions":{"a1":{"type":"scout","team":"ally","x":1,"y":2},"e1":{"type":"line","team":"enemy","x":2,"y":2}},"objective":{"x":1,"y":3}}
	for y in 8:
		map.tiles.append(["floor","floor","floor","floor","floor","floor","floor","floor"])
		map.heights.append([0,0,0,0,0,0,0,0])
	g.inspect_map(JSON.stringify(map))
	await settle()
	check(g.hangar.missions.back().id=="custom","import")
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
