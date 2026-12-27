extends RefCounted
# Play the authored reference path through field input without reading player saves.
var g
var talk
var captured:={}
var path:=""
var shots:=DisplayServer.get_name()!="headless"
var checks:=0

func check(ok:bool,msg:String):
	checks+=1
	if ok:return
	printerr("PROLOGUE FAIL ",msg," ",g.status," ",g.hangar.notice," ",g.mode," ",g.dialog," ",g.state.scenario)
	g.get_tree().quit(2)
	await g.get_tree().process_frame

func shot(key:String):
	if not shots or captured.has(key):return
	captured[key]=true
	await RenderingServer.frame_post_draw
	g.get_viewport().get_texture().get_image().save_png(path+key+".png")

func frames(n:int):
	for i in n:await g.get_tree().process_frame

func settle():
	var count:=0
	while g.busy:
		count+=1
		if count>1000:
			check(false,"timeout")
			return
		if g.story.fx.running:
			var f=g.story.fx
			if f.kind=="entry" and f.age>1.5:shot("entry")
			if f.kind=="charge":
				if f.age>=.32:shot("cutin")
				if f.age>=.73:shot("rush")
				if f.age>=1.15:shot("brake")
			if f.kind=="volley" and f.age>.48:shot("guard")
		if not shots and g.active.is_empty():OS.delay_msec(1)
		await frames(1)
	await frames(3)

func press(key:String):
	var buttons:Dictionary=talk.buttons if talk.blocking else g.hangar.hits if g.hangar.visible else g.hud.hits
	check(buttons.has(key),"button "+key)
	if buttons.has(key):await tap(buttons[key].get_center())

func tap(pos:Vector2):
	var event:=InputEventMouseButton.new()
	event.position=pos
	event.button_index=MOUSE_BUTTON_LEFT
	event.pressed=true
	g._input(event)
	await settle()

func tile(col:String,row:int):
	var p:Vector2=g.board_pos({"x":col.unicode_at(0)-65,"y":row-1})
	await tap(p)

func advance():
	var event:=InputEventKey.new()
	event.keycode=KEY_SPACE
	event.pressed=true
	g._input(event)
	await settle()

func run(host):
	g=host
	talk=g.story.talk
	path=ProjectSettings.globalize_path("res://../../../test-output/story-play/")
	DirAccess.make_dir_recursive_absolute(path)
	await frames(5)
	await shot("title")
	await press("story")
	await frames(24)
	await shot("cg")
	await advance()
	await press("log")
	check(talk.modal=="log","history")
	await press("close")
	for i in 30:
		if not talk.blocking:break
		await advance()
	check(g.state.scenario=="ST-P01" and g.mode=="charge","entry")
	await shot("start")
	await tile("F",4)
	check(g.aim.get("changes",[]).size()==3 and g.state.units.e1.hp==1,"preview 3")
	await shot("aim")
	await press("back")
	check(g.aim.is_empty() and g.state.units.R.y==8,"cancel")
	await press("charge")
	await tile("F",4)
	await tile("F",4)
	check(g.state.units.R.y==3 and g.state.selected=="L","stop and auto select")
	await shot("defend")
	await tile("D",7)
	check(g.state.pending=="L","L pending")
	await press("shield")
	await shot("shield")
	await press("fire")
	await press("confirm")
	check(g.state.cars.B.hp==3 and g.state.units.L.hp==6,"block")
	await shot("turn2")
	await press("reset")
	await press("lobby")
	await press("story")
	check(g.state.turn==2 and g.story.running and not g.hangar.visible,"restore")
	await tile("G",3)
	await tile("H",3)
	await tile("H",3)
	await tile("G",7)
	await press("shield")
	await press("fire")
	await press("close")
	await press("end")
	await press("confirm")
	check(g.state.turn==3,"turn 3")
	await tile("C",3)
	await tile("A",3)
	await tile("A",3)
	await tile("H",7)
	await press("shield")
	await press("fire")
	await press("confirm")
	check(g.state.turn==4,"turn 4")
	await tile("E",2)
	await tile("F",2)
	await tile("F",2)
	await press("wait")
	await press("confirm")
	check(g.state.outcome=="win" and g.story.slot.result.intact,"all safe")
	await shot("win")
	await press("continue")
	check(talk.scene=="after","handoff")
	await frames(40)
	await shot("after")
	for i in 26:
		if not talk.blocking:break
		if talk.line_ids[talk.index]=="05_request":
			await frames(45)
			await shot("request")
		await advance()
	check(g.hangar.visible and not g.story.can_resume(),"finish")
	await press("story")
	await press("skip")
	await press("confirm")
	check(g.state.turn==1 and g.state.units.e1.hp==1,"skip preserves opening")
	await press("end")
	await press("confirm")
	check(g.state.outcome=="lose","failure")
	await press("restart_story")
	check(not g.state.outcome and g.state.cars.B.hp==3,"retry")
	g.deploy("ST-P02",[])
	await settle()
	await shot("p02")
	check(g.state.cars.size()==3,"second map")
	g.lobby()
	g.deploy("factory",g.hangar.squads.factory)
	await settle()
	check(g.state.scenario=="factory" and g.yard.cars.is_empty(),"free battle")
	await shot("free")
	print("STORY PASS ",checks)
	g.get_tree().quit()
