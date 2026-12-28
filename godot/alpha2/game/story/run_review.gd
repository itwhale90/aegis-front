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
		if g.state.scenario=="ST-01-01" and g.state.phase=="clear" and g.move_key=="S" and g.progress>.25:shot("step")
		if g.story.fx.running:
			var f=g.story.fx
			if f.kind=="intercept":
				if f.age>.32:shot("wind")
				if f.age>.65:shot("instinct")
				if f.age>1.28:shot("dash")
				if f.age>1.53:shot("shot")
				if f.age>1.70:shot("impact")
			if f.kind=="entry":
				for t in [1.4,2.8,3.94,4.8,6.55,7.35,8.95,10.6,14.4]:
					if f.age>=t:shot("return-"+str(t))
			if f.kind=="invasion" and f.age>1.3:shot("fall")
			if f.kind=="charge":
				if f.age>=.32:shot("cutin")
				if f.age>=.73:shot("rush")
				if f.age>=1.15:shot("brake")
			if f.kind=="volley" and f.age>.48:shot("bruno" if g.state.scenario=="ST-01-01" else "guard")
		if not shots and g.active.is_empty():OS.delay_msec(1)
		await frames(1)
	await frames(3)

func press(key:String):
	var buttons:Dictionary=g.story.report.hits if g.story.report.visible else talk.buttons if talk.blocking else g.hangar.hits if g.hangar.visible else g.hud.hits
	check(buttons.has(key),"button "+key)
	if buttons.has(key):await tap(buttons[key].get_center())

func tap(pos:Vector2):
	var event:=InputEventMouseButton.new()
	event.position=pos
	event.button_index=MOUSE_BUTTON_LEFT
	event.pressed=true
	g._input(event)
	event.pressed=false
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

func check_voice(id:String):
	var sound=g.sound
	var words:String=talk.library.lines[id].text
	if id=="01_realm":
		check(not sound.speech.playing and AudioServer.get_bus_volume_db(sound.background_bus)==0.,"voice cleanup")
		return
	if id not in ["01_border","01_ruins","01_peace","01_lead","01_chorus"]:return
	check(sound.speech_clip(id,words+"!") == null,"edited transcript "+id)
	if sound.muted or sound.transcripts.get(id)!=words:
		check(talk.speech_clip==null and not sound.speech.playing,"silent fallback "+id)
		return
	check(talk.speech_clip!=null and talk.speech_clip.get_length()>0.,"speech "+id)
	if shots and sound.speech.playing:
		check(sound.speech.stream==talk.speech_clip and AudioServer.get_bus_volume_db(sound.background_bus)<0.,"speech mix "+id)
		var effects:=1 if id in ["01_lead","01_chorus"] else 2
		check(AudioServer.get_bus_effect_count(sound.speech_bus)==(effects if sound.voice_mix.space else 0),"space "+id)

func chapter():
	for i in 90:
		if not talk.blocking:break
		var id:String=talk.line_ids[talk.index]
		check_voice(id)
		if id=="01_lead" and talk.speech_clip and not captured.has("voice_pause"):
			captured.voice_pause=true
			var elapsed:float=talk.age
			talk.key(KEY_H)
			await frames(2)
			check(talk.concealed and talk.age==elapsed,"voice pause")
			talk.key(KEY_H)
			if not shots:
				var auto_before:bool=talk.automatic
				talk.automatic=true
				talk.age=talk.speech_clip.get_length()
				talk._process(.1)
				check(talk.line_ids[talk.index]==id,"hold after speech")
				talk._process(.3)
				check(talk.line_ids[talk.index]!=id,"advance after speech")
				talk.automatic=auto_before
				continue
		if shots and not g.sound.muted and id in ["01_ruins","01_watch","01_map","11_pin"]:
			var expected:="empire" if id=="01_ruins" else "" if id=="01_watch" else "roen"
			check(g.sound.theme==expected and g.sound.score.playing==(expected!=""),"score "+id)
		if id=="13_record":
			await frames(45)
			await shot(id)
			await frames(38)
			continue
		if id=="03_week":
			await frames(55)
			await shot("hailen")
			await frames(124)
			await shot("fleet")
			await frames(35)
			await settle()
			continue
		if id=="02_link":
			await frames(67)
			await shot("gauge")
		if not shots and id=="02_link":await frames(48)
		if not shots and id=="09_duel":await frames(329)
		if shots and id in ["01_border","01_ruins","01_lead","01_watch","01_chorus","01_map","01_realm","11_keep","02_link","03_stop","05_request","06_ask","06_what","06_promise","07_lock","08_walk","08_answer","09_duel","10_father","11_years","11_lib","12_lift","12_repair","13_glove"] and not captured.has(id):
			await frames({"02_link":45,"07_lock":96,"08_walk":104,"09_duel":76}.get(id,44))
			await shot(id)
			if id=="09_duel":
				await frames(131)
				await shot("strike")
				await frames(86)
				await shot("final")
		await advance()
		if shots and id=="06_promise" and talk.promise_hold>0.:
			await frames(28)
			await shot("06_pat")
			await frames(36)

func run(host):
	g=host
	talk=g.story.talk
	path=ProjectSettings.globalize_path("res://../../../test-output/alpha2-play/")
	DirAccess.make_dir_recursive_absolute(path)
	await frames(5)
	await shot("title")
	if "--sortie-review" in OS.get_cmdline_user_args():
		await press("practice")
		await chapter()
		await sortie(true)
		print("SORTIE PASS ",checks)
		g.get_tree().quit()
		return
	await press("story")
	await frames(24)
	await shot("cg")
	await advance()
	await press("log")
	check(talk.modal=="log","history")
	await press("close")
	await chapter()
	check(g.state.scenario=="ST-P00","gate")
	await shot("gate")
	await press("tips")
	await press("tips")
	await tile("E",3)
	check(not g.plan.is_empty() and g.hud.hits.has("fire"),"gate move attack plan")
	await shot("gate-plan")
	await press("back")
	await tile("E",5)
	await tile("E",3)
	await shot("rifle")
	check(g.aim.changes[0].after==2,"rifle")
	await tile("E",3)
	await tile("D",3)
	await tile("E",3)
	await shot("push")
	check(g.aim.event.has("collision"),"wreck")
	await tile("E",3)
	await press("confirm")
	await shot("crossings")
	for i in 2:
		if not i:await tile("G",3)
		await tile("G",1)
		await tile("G",1)
		if not i:await tile("C",2)
		await tile("C",1)
		await tile("C",1)
		if not i:
			await press("confirm")
			check(g.state.units.S.hp==3 and g.state.units.K.shieldHp==0,"crossfire")
	check(g.state.outcome=="win","gate saved")
	await press("continue")
	await chapter()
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
	await chapter()
	check(g.state.scenario=="ST-P02","last")
	await shot("p02")
	for turn in [["","D",1],["F","F",8],["G","K",4],["J","J",9]]:
		if turn[0]!="":
			await tile(turn[0],4)
			await press("charge")
		await tile(turn[1],turn[2])
		check(g.aim.has("cmd"),"last aim "+str(turn))
		if turn[2]==8:await shot("lastAim")
		await tile(turn[1],turn[2])
		await press("confirm")
	check(g.state.outcome=="win" and g.story.slot.results.size()==3,"evacuated")
	await shot("evacuated")
	await press("continue")
	g.lobby()
	await frames(3)
	await press("story")
	check(talk.scene=="ending" and g.story.finale.root!=null,"ending restored")
	await chapter()
	await sortie(false)
	await press("story")
	check(g.story.report.visible,"report restored")
	await press("title")
	await press("practice")
	await press("skip")
	await press("confirm")
	await tile("D",5)
	await tile("G",4)
	for i in 2:
		await press("end")
		await press("confirm")
	check(g.state.outcome=="lose","sortie loss")
	await press("restart_story")
	check(g.state.phase=="clear" and not g.state.stats.rescued,"sortie retry")
	g.lobby()
	await frames(3)
	check(g.story.slot.stage=="report","practice preserves campaign")
	await press("restart")
	await press("story_new")
	await press("skip")
	await press("confirm")
	check(g.state.turn==1 and g.state.units.e1.hp==4,"skip preserves opening")
	for i in 2:
		await press("end")
		await press("confirm")
	check(g.state.outcome=="lose","failure")
	await press("restart_story")
	check(not g.state.outcome and g.state.units.S.hp==5,"retry")
	g.lobby()
	g.deploy("factory",g.hangar.squads.factory)
	await settle()
	check(g.state.scenario=="factory" and g.yard.cars.is_empty(),"free battle")
	await shot("free")
	print("STORY PASS ",checks)
	g.get_tree().quit()

func sortie(practice:bool):
	check(g.state.scenario=="ST-01-01" and g.state.phase=="clear","sortie deployed")
	await shot("garage")
	await press("info")
	await shot("traits")
	await press("close")
	await tile("D",5)
	check(g.state.phase=="intercept","door open")
	await frames(24)
	await shot("danger")
	if not practice:
		await press("reset")
		await press("lobby")
		await press("story")
		check(g.state.phase=="intercept","resume before rescue")
	await tile("G",4)
	check(g.state.phase=="escape" and g.state.stats.rescued,"intercept")
	await shot("escape")
	await tile("E",4)
	await press("wait")
	await tile("H",7)
	await tile("I",7)
	await shot("cut")
	check(g.aim.has("changes") and g.aim.changes[0].after==0,"lethal preview")
	await tile("I",7)
	if practice:
		await tile("D",4)
		await press("wait")
		await press("confirm")
		await tile("C",4)
		await press("wait")
		await tile("D",7)
		await press("wait")
		await press("shield")
		await shot("west-cover")
		await press("fire")
		await press("confirm")
		check(g.state.stats.blocks==1,"Bruno covered Liber")
		for cell in [["A",4],["A",5],["B",4]]:
			await tile(cell[0],cell[1])
			await press("wait")
		await press("confirm")
		await press("pick/K")
		await tile("A",6)
		await press("wait")
	else:
		await tile("E",8)
		await press("wait")
		await press("confirm")
		await shot("south")
		await tile("E",6)
		await press("wait")
		await tile("D",8)
		await press("wait")
		await tile("C",8)
		await press("shield")
		await shot("cover")
		await press("fire")
		await press("confirm")
		await tile("E",8)
		await press("wait")
	check(g.state.outcome=="win" and g.state.stats.clean and g.state.stats.defeated==1,"rally")
	await shot("rally")
	await press("continue")
	check(talk.scene=="rescue","recovery")
	await chapter()
	check(g.story.report.visible and g.story.slot.result.turn==(4 if practice else 3),"result")
	if not practice:check(g.story.slot.results.size()==4,"four results")
	await shot("report-practice" if practice else "report")
	await press("title")
	check(g.hangar.visible and g.story.can_resume()!=practice,"title after report")
	await shot("returned")
