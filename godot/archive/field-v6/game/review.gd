extends RefCounted
var g
var captured:={}
var chapter:=""
var count:=0
var failed:=false
func shot(name:String):
	if captured.has(name) or "--showcase" in OS.get_cmdline_user_args():return
	captured[name]=1
	await RenderingServer.frame_post_draw
	g.get_viewport().get_texture().get_image().save_png(ProjectSettings.globalize_path("res://../review/"+name+".png"))

func frames(n:int):
	for i in n:await g.get_tree().process_frame

func settle():
	var limit:=0
	while g.busy:
		await frames(1)
		limit+=1
		if limit>850:push_error("Transaction timeout");g.get_tree().quit(2);return
		if g.fighting:
			var t:float=g.fight.player.clock
			if g.blend>.43 and g.blend<.75:shot(chapter+"-entry")
			if g.blend>.98:
				if t>.02:shot(chapter+"-ready")
				if g.fight.player.hits>0:shot(chapter+"-contact")
				if chapter=="collision" and t>1.34:shot("double")
				if t>1.78:shot(chapter+"-brake")
				if t>2.25:shot(chapter+"-chase")
				if t>2.99:shot(chapter+"-crash")
	await frames(3)

func check(ok:bool,message:String):
	if not ok:
		failed=true
		push_error(message)
		g.get_tree().quit(2)
	count+=1

func click(p:Vector2):
	var mouse:=InputEventMouseButton.new()
	mouse.button_index=MOUSE_BUTTON_LEFT
	mouse.position=p
	mouse.pressed=true
	g._input(mouse)

func cell(x:int,y:int):
	click(g.board_pos({"x":x,"y":y}))
	await settle()

func strike(x:int,y:int):
	await cell(x,y)
	check(not g.aim.is_empty(),"No aim "+chapter)
	await shot(chapter+"-preview")
	await cell(x,y)
	if g.dialog=="friendly":await button("friendly")

func button(key:String):
	check(g.hud.hits.has(key),"missing "+key)
	if g.hud.hits.has(key):click(g.hud.hits[key].get_center())
	await settle()

func reset(mode:String):
	await button("reset")
	await button("reset/"+mode)
	check(g.state.scenario==mode,"wrong scenario")

func run(game):
	g=game
	await frames(12)
	await shot("board")
	chapter="thrust"
	await strike(5,7)
	check(g.state.units.e4.hp==2,"thrust")
	await shot("return")
	g.command("reset/factory")
	await settle()
	chapter="air"
	await cell(5,5)
	await cell(5,6)
	await strike(5,7)
	check(g.state.units.e4.hp==3,"air")
	g.command("reset/factory")
	await settle()
	chapter="pit"
	await cell(4,6)
	await cell(5,6)
	await strike(5,7)
	check(g.state.units.e4.hp==0,"pit")
	g.command("reset/run")
	await settle()
	chapter="pass"
	await cell(6,7)
	await strike(7,7)
	check(g.state.units.e4.hp==1,"charge")
	await reset("run")
	chapter="skid"
	await button("pick/a1")
	await cell(6,7)
	await strike(7,7)
	check(g.state.units.e4.hp==3 and g.state.units.e4.x==8,"one tile")
	await reset("guard")
	chapter="guard"
	await button("pick/a7")
	await cell(5,6)
	await strike(5,7)
	check(g.state.units.e4.shieldHp==1 and not g.fight.aerial,"guard")
	await reset("factory")
	chapter="collision"
	await button("pick/a1")
	await cell(6,7)
	await strike(5,7)
	check(g.state.units.e4.hp==2 and g.state.units.a6.hp==4,"collision")
	print("END_REEL ",Engine.get_process_frames())
	if "--showcase" in OS.get_cmdline_user_args():
		await frames(18)
		g.get_tree().quit(2 if failed else 0)
		return
	await reset("factory")
	await button("right")
	await frames(20)
	await shot("rotate")
	check(absf(g.angle-.48-PI/4)<.03,"rotation")
	await button("camera")
	await frames(23)
	await button("pick/a7")
	await cell(5,6)
	await button("back")
	check(g.state.units.a7.y==5,"undo")
	await cell(5,6)
	await cell(5,7)
	click(g.board_pos({"x":5,"y":7}))
	while not g.fighting and g.busy:await frames(1)
	await frames(28)
	g.command("skip")
	await settle()
	check(g.state.units.e4.hp==3 and not g.fighting and g.state.selected=="a6","skip")
	await button("pick/a1")
	await button("shield")
	check(g.state.units.a1.guarding,"guard command")
	await button("end")
	await button("confirm")
	check(g.state.turn==2 and not g.busy,"enemy")
	await shot("turn2")
	check(g.restore({"schema":1,"raw":g.packet.raw}) and not g.restore({"schema":2}),"save version")
	await reset("factory")
	await button("pick/a5")
	await button("salvo")
	await strike(5,7)
	check(g.state.units.e4.hp==2,"missile")
	await button("pick/a4")
	await button("beam")
	check(g.mode=="beam","beam button")
	await button("back")
	await reset("factory")
	await button("pick/a2")
	var jump:Dictionary=g.packet.menu.moves.filter(func(m):return m.jump and m.x==3 and m.y==0)[0]
	await cell(jump.x,jump.y)
	check(g.state.units.a2.y==0,"jump")
	await button("back")
	check(g.state.units.a2.y==3,"jump undo")
	await reset("factory")
	await button("fx")
	await strike(5,7)
	check(g.state.units.e4.hp==2 and not g.cinematic,"tactical")
	g.fight.visible=true
	var sample:Dictionary=g.fight.plan.duplicate(true)
	sample.event.erase("collision")
	sample.before.team="enemy"
	sample.fatal=false
	sample.guard=false
	sample.cellAfter=sample.cellBefore
	sample.ground="floor"
	for key in ["line","scout","shield","cannon","tempest","regulus","fenrir","rampart"]:
		sample.defender=key
		for attack in ["rend","lance","bash"]:
			sample.action=attack
			sample.attacker={"rend":"fenrir","lance":"regulus","bash":"rampart"}[attack]
			g.fight.configure(sample)
			for h in g.fight.marks:
				g.fight.pose(h.time)
				check(g.fight.pre_error<.012,key+" "+attack+" contact")
			if attack=="bash":continue
			g.fight.pose(g.fight.landing if attack=="rend" else 1.68)
			var feet=g.fight.rigs[1]
			check(abs(feet.foot(0).y-.021)<.025 and abs(feet.foot(1).y-.021)<.025,key+" "+attack+" stance")
			if attack=="rend":
				g.fight.pose(g.fight.landing+.10)
				check(feet.foot(0).y>.09 and feet.foot(1).y>.09,key+" rebound")
	if failed:return
	print("V6 PASS checks=",count," captures=",captured.size())
	g.sound.stop_all()
	await frames(4)
	g.get_tree().quit()
