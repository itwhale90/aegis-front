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
	mouse.pressed=false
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
	await shot("role-"+g.state.selected)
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
	capture="red-blades"
	await fire(6,4,"e1")
	check(crossed and g.director.projectile_starts.size()==1,"single pass-through strike")
	check(g.state.units[scout].acted and g.state.units[scout].x==7,"automatic blade landing")
	check(g.units[scout].position.distance_to(g.yard.point(g.state.units[scout])+Vector3.UP*.31)<.1,"pass settles on exit")
	capture=""
	await shot("red-recover")
	await press("camera")
	await frames(14)
	await press("beam")
	capture="red-beam"
	await fire(6,2,"e2")
	check(g.director.projectile_starts.size()==1 and g.state.units.e3.shieldHp==2,"uncharged beam stops at seven")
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
	var sniper=g.hangar.issued("sniper")
	await press("unit/%d"%g.hangar.cards.find(sniper))
	check(g.hangar.squads.factory[0]==sniper,"swap")
	await shot("squad")
	await press("restore")
	await press("deploy")
	check(g.state.selected=="a1" and g.units.size()==12,"factory")
	await shot("factory")
	var initial_mix:int=g.sound.combat.slot
	for i in 4:
		g.command("sfx")
		check(g.sound.combat.slot==(initial_mix+i+1)%4,"bank switch")
		if g.sound.combat.slot:
			check(g.sound.combat.bank.size()==17,"complete combat bank")
			g.sound.combat.fire(g.sound,"block")
			g.command("mute")
			g.sound.combat.fire(g.sound,"blast")
			check(g.sound.voices.all(func(v):return not v.playing),"muted combat")
			g.command("mute")
			g.sound.combat.fire(g.sound,"blast")
			g.command("skip")
			check(g.sound.voices.all(func(v):return not v.playing),"skip clears tails")
			g.skip=false
	await press("info")
	await shot("info")
	await press("close")
	if bench:await benchmark()
	await press("threats")
	check(g.threats and not g.packet.menu.threats.is_empty(),"enemy envelope")
	await shot("danger")
	await press("threats")
	var pos:Vector2=g.board_pos(g.packet.menu.moves[0])
	var down:=InputEventMouseButton.new()
	down.button_index=MOUSE_BUTTON_LEFT
	down.pressed=true
	down.position=pos
	g._input(down)
	var pan:=InputEventMouseMotion.new()
	pan.button_mask=MOUSE_BUTTON_MASK_LEFT
	pan.relative=Vector2(92,23)
	pan.position=pos+pan.relative
	var old:Vector3=g.goal
	g._input(pan)
	down.position=pan.position
	down.pressed=false
	g._input(down)
	check(g.goal.distance_to(old)>1. and g.state.pending=="" and not g.busy,"left drag only pans")
	g.goal=old
	var hover:=InputEventMouseMotion.new()
	hover.position=pos
	g._input(hover)
	await frames(4)
	check(g.preview_tile.x>=0 and g.navigation.ghost.visible,"preview")
	await shot("path")
	await click(pos)
	check(g.state.pending=="a1" and g.show_fire_range(),"move opens weapon")
	await shot("auto-shield")
	await press("relocate")
	check(not g.show_fire_range() and g.relocating,"reopen movement")
	await click(g.board_pos({"x":5,"y":6}))
	check(g.unit().x==5 and g.unit().y==6 and g.show_fire_range(),"reposition resets weapon")
	await shot("shield-reposition")
	await click(g.board_pos(g.state.units.e4))
	check(not g.aim.is_empty(),"direct attack after move")
	await press("back")
	check(g.state.pending=="a1" and g.show_fire_range(),"cancel aim only")
	await click(g.board_pos(g.unit()))
	check(g.state.pending=="a1" and not g.unit().acted,"no accidental wait")
	await press("back")
	check(g.state.pending=="","undo")
	await click(g.board_pos(g.state.units.e4))
	check(not g.plan.is_empty(),"enemy-first plan")
	await shot("plan")
	var alternate=g.packet.menu.plans.e4.back()
	await click(g.board_pos(alternate))
	check(g.preview_tile==Vector2i(alternate.x,alternate.y),"change staging tile")
	await press("back")
	for index in 6:
		var id="a%d"%(index+1)
		if index>0:
			await press("reset")
			await press("retry")
			await press("pick/"+id)
		if index==1:await shot("jump-range")
		if index>=1:
			var step:Dictionary=g.packet.menu.moves[0]
			if index in [3,4]:step={"x":2 if index==3 else 3,"y":7}
			await click(g.board_pos(step))
			var expected:String="beam" if index==3 else "salvo" if index==4 else "attack"
			check(g.state.pending==id and g.show_fire_range() and g.target_mode()==expected,"default weapon "+id)
			await shot("auto-"+id)
			if index in [3,4]:
				var shared:={"x":2,"y":6} if index==3 else {"x":3,"y":9}
				await click(g.board_pos(shared))
				check(g.aim.get("action","")==expected,"shared tile auto aim "+id)
				await press("back")
				await press("relocate")
				await click(g.board_pos(shared))
				check(g.aim.is_empty() and g.unit().x==shared.x and g.unit().y==shared.y,"shared tile reassign "+id)
			if g.state.pending!="":await press("back")
			check(g.state.pending=="" and not g.unit().acted,"undo "+id)
		var plans:Dictionary=g.packet.menu.plans
		var enemy=plans.keys()[0]
		var target=g.state.units[enemy]
		await fire(target.x,target.y,enemy)
		check(g.state.units[id].acted or g.state.units[id].get("withdraw",false),"attack "+id)
	await press("reset")
	await press("retry")
	await press("pick/a5")
	await press("focus")
	await click(g.board_pos({"x":6,"y":8}))
	check(g.aim.get("action","")=="focus" and g.aim.changes.is_empty(),"reserve only")
	await shot("focus-aim")
	await press("fire")
	check(g.state.barrages.size()==1 and g.state.units.e3.hp==5,"delay damage")
	await shot("focus-reserved")
	await press("end")
	await press("confirm")
	check(g.state.turn==2 and g.state.barrages.all(func(o):return o.team!="ally"),"resolve on ally turn")
	await shot("focus-impact")
	for i in [1,2,3]:
		await press("reset")
		await press("lobby")
		await press("map/%d"%i)
		await press("deploy")
		await press("replace")
		await shot("stage%d"%i)
		if i==1:
			g.command("fx")
			check(not g.cinematic and not g.instant,"short mode")
			g.command("fx")
			check(g.instant,"instant mode")
			g.command("fx")
			check(g.cinematic and not g.instant,"cinema mode")
		if i==3:
			await press("speed")
			await press("speed")
			await press("end")
			await press("confirm")
			await shot("turn")
	await press("reset")
	await press("lobby")
	var map={"version":2,"name":"Alpha QA","tiles":[],"heights":[],"positions":{"a1":{"type":"scout","team":"ally","x":1,"y":2},"e1":{"type":"line","team":"enemy","x":2,"y":2}},"objective":{"x":1,"y":3}}
	for y in 8:
		map.tiles.append(["floor","floor","floor","floor","floor","floor","floor","floor"])
		map.heights.append([0,0,0,0,0,0,0,0])
	map.positions["e2"]={"type":"shield","team":"enemy","x":2,"y":1}
	g.inspect_map(JSON.stringify(map))
	await settle()
	check(g.hangar.missions.back().id=="custom","import")
	check(not g.hangar.hits["map/%d"%(g.hangar.missions.size()-1)].intersects(g.hangar.hits["import"]),"import button stays clear of custom mission")
	await press("deploy")
	await press("replace")
	check(g.yard.width==8,"custom")
	await click(g.board_pos(map.positions.e1))
	check(g.aim.event.get("protectedId","")=="e1" and g.aim.event.targetId=="e2","flank escort")
	check(g.aim.event.landing.x==3 and g.aim.event.landing.y==2,"landing beyond intended target")
	await shot("escort-landing")
	await press("fire")
	check(g.state.units.e1.hp==6 and g.state.units.e2.hp==5 and g.state.units.e2.shieldHp==0,"escort absorbs strike")
	check(g.state.units.a1.x==3 and g.state.units.a1.y==2 and g.state.units.a1.acted,"pass lands and ends action")
	if g.dialog=="end":await press("close")
	await shot("escort-result")
	await press("reset")
	await press("retry")
	await click(g.board_pos(map.objective))
	await press("wait")
	check(g.state.pending=="","move committed")
	check(g.dialog=="result" and g.state.outcome=="victory","objective")
	await shot("victory")
	await release_audio()
	print("ALPHA REVIEW PASS ",checks)
	g.get_tree().quit()

func release_audio():
	# Flush the audio mixer before test shutdown, even at uncapped review FPS.
	g.sound.stop_all()
	await g.get_tree().create_timer(.16).timeout
