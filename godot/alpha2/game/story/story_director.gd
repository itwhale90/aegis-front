extends RefCounted
# The event player never deals damage. A durable checkpoint is written before
# playing a command's visual frames, including when the animation is skipped.
const FILE="user://story-1.json"
const GATE="ST-P00"
const LAST="ST-P02"
const SORTIE="ST-01-01"
var campaign:Dictionary=JSON.parse_string(FileAccess.get_file_as_string("res://story/campaign.json"))
var roster:Dictionary=JSON.parse_string(FileAccess.get_file_as_string("res://story/pilots.json"))
var pilots:Dictionary={}
var report:=preload("res://story/report.gd").new()
var preview:=false
var previous:Dictionary={}
var finale:=preload("res://story/finale.gd").new()
var gate:=preload("res://story/south.gd").new()
var hints:=true
const FIRST="ST-P01"
var g
var talk:=preload("res://story/dialogue.gd").new()
var fx:=preload("res://story/charge.gd").new()
var running:=false
var slot:Dictionary={}
var want_entrance:=false
var cues:Array=[]
var hero_shot:=false
var failed_save:=false
var feature_guard:=false

func setup(host):
	g=host
	fx.g=g
	finale.g=g
	g.add_child(talk)
	g.add_child(report)
	report.hide()
	report.g=g
	talk.setup(g)
	talk.finished.connect(_finished)
	talk.checkpoint.connect(_checkpoint)
	if g.review:return
	var source:=""
	if g.web:source=JavaScriptBridge.get_interface("window").readStory()
	elif FileAccess.file_exists(FILE):source=FileAccess.get_file_as_string(FILE)
	if source.is_empty():return
	var last=JSON.parse_string(source)
	if last is Dictionary and last.get("schema")==1 and (campaign.scenes.has(last.get("stage","")) or last.get("stage") in ["battle","report"]) and last.get("history") is Array and last.get("seen") is Dictionary:
		if last.stage=="battle" and (not last.get("raw") is Dictionary or not campaign.stages.has(last.raw.get("scenario","")) or not last.get("deploy") is Dictionary or last.deploy.get("mode")!=last.raw.scenario):return
		if last.stage=="ending" and not (last.has("tiles") and last.has("heights") and last.has("raw")):return
		if last.stage in ["rescue","report"]:
			var result=last.get("results",{}).get(SORTIE,{})
			if not (result.has("turn") and result.has("stats") and result.has("arrivals") and result.has("allies")):return
			for id in campaign.stages[SORTIE].crew:
				if not result.allies.has(id):return
		slot=last

func bind_crew(id:String):
	pilots.clear()
	var crew:Dictionary=campaign.stages[id].get("crew",{})
	for key in crew:
		var seat:Dictionary=crew[key]
		pilots[key]=roster[seat.pilot].merged(seat)

func guided()->bool:
	return running and g.state.scenario==SORTIE and g.state.phase in ["clear","intercept"]

func resume_title()->String:
	if slot.stage=="report":return "첫 출격 · 전투 결과"
	if slot.stage in ["workshop","rescue"] or slot.get("deploy",{}).get("mode")==SORTIE:return "1부 · 첫 출격 이어하기"
	return "프롤로그 이어하기"

func practice():
	if not preview:previous=slot
	preview=true
	report.hide()
	slot={"schema":1,"stage":"workshop","index":0,"seen":{},"history":[]}
	enter()

# Studio enters the same dialogue and battle controllers as a normal run.
# The preview flag isolates this session from the player's checkpoint.
func studio_scene(id:String):
	var scenes:={"01":"intro","02":"intro","03":"intro","05":"after","06":"after",
		"07":"ending","08":"ending","09":"ending","10":"ending","11":"ending",
		"12":"workshop","13":"rescue"}
	if id!="04" and not scenes.has(id):return
	previous=slot
	preview=true
	running=true
	slot={"schema":1,"index":0,"seen":{},"history":[],"results":{}}
	g.get_window().title="AEGIS FRONT · Studio "+id+" · 검수용 (저장 안 함)"
	g.hangar.hide()
	talk.reset()
	print("STUDIO SCENE ",id)
	if id=="04":
		want_entrance=true
		g.deploy(FIRST,[])
		return
	var stage:String=scenes[id]
	if id in ["07","08","09"]:
		# Build the actual final battlefield for live 3D cuts.
		await g.submit({"op":"deploy","mode":LAST,"squad":[]})
		if not running:return
		g.hud.hide()
		talk.clear_radio()
		finale.setup()
	if stage=="rescue":bind_crew(SORTIE)
	var index:=0
	for shot in talk.cues.scenes[stage]:
		for key in shot.lines:
			if key.begins_with(id+"_"):
				talk.play_scene(stage,index)
				return
			index+=1
	g.lobby()

func can_resume()->bool:
	return not slot.is_empty() and slot.stage!="done"

func write():
	slot.history=talk.history.duplicate(true)
	if g.review or preview:return
	var data:=JSON.stringify(slot,"",false)
	if g.web:
		failed_save=not JavaScriptBridge.get_interface("window").writeStory(data)
	else:
		var file:=FileAccess.open(FILE+".tmp",FileAccess.WRITE)
		failed_save=not file
		if file:
			file.store_string(data)
			file.close()
			failed_save=DirAccess.rename_absolute(ProjectSettings.globalize_path(FILE+".tmp"),ProjectSettings.globalize_path(FILE))!=OK

func _checkpoint(scene:String,index:int):
	slot.stage=scene
	slot.index=index
	slot.line=talk.line_ids[index]
	write()

func begin():
	slot={"schema":1,"stage":campaign.start,"index":0,"seen":{},"history":[]}
	enter()

func enter():
	if not can_resume():
		begin()
		return
	running=true
	if not slot.has("results"):slot.results={}
	hints=slot.get("hints",true)
	g.clear_touch()
	talk.reset()
	talk.history.assign(slot.history.filter(func(id):return talk.library.lines.has(id)))
	if slot.stage in ["rescue","report"]:bind_crew(SORTIE)
	if slot.stage=="report":
		g.hangar.hide()
		report.show()
		report.queue_redraw()
	elif slot.stage=="battle":g.submit({"op":"restore"})
	else:
		g.hangar.hide()
		if slot.stage=="ending":
			g.state=slot.raw.duplicate(true)
			g.state.tiles=slot.tiles
			g.state.heights=slot.heights
			g.sync_field()
			g.yard.show()
			finale.setup()
		var order:Array=[]
		for shot in talk.cues.scenes[slot.stage]:order.append_array(shot.lines)
		var i:=order.find(slot.get("line",""))
		talk.play_scene(slot.stage,i if i>=0 else int(slot.index))

func leave():
	finale.close()
	if can_resume():write()
	report.hide()
	if preview:
		if not g.web:g.get_window().title=ProjectSettings.get_setting("application/config/name")
		slot=previous
		previous={}
		preview=false
	running=false
	want_entrance=false
	talk.reset()
	g.clear_touch()

func _finished(scene:String):
	g.clear_touch()
	var next:String=campaign.scenes[scene]
	if campaign.stages.has(next):
		want_entrance=not talk.skipped
		if scene=="after":slot.passengers_departed=true
		g.deploy(next,[])
		return
	finale.close()
	if scene=="ending" and talk.skipped and talk.line_ids.find("11_years")>talk.index:
		talk.play_scene("summary")
		return
	if scene in ["ending","summary"]:
		slot.epilogue={"evacuated":true,"commander":"fallen","years":10,"location":"workshop"}
	if next=="report":
		if preview and not slot.results.has(SORTIE):
			# Scene 13 can be previewed without inventing first-sortie results.
			g.lobby()
			return
		bind_crew(SORTIE)
		slot.stage=next
		write()
		report.show()
		report.queue_redraw()
	else:talk.play_scene(next)

func command(key:String)->bool:
	if g.busy:return false
	if guided() and g.dialog=="":
		if key=="fire":
			var cell:Dictionary=g.packet.menu.moves[0]
			g.click_cell(Vector2i(cell.x,cell.y))
			return true
		if key in ["end","wait","shield","attack","back"] or key.begins_with("pick/"):return true
	if key=="stay" and g.dialog=="pending":
		g.submit({"op":"act","cmd":{"type":"wait"}})
		return true
	if key=="log":
		talk.open_log()
		return true
	if key=="tips":
		hints=not hints
		slot.hints=hints
		write()
		return true
	if key=="continue" and g.state.outcome=="win":
		g.hud.hide()
		talk.clear_radio()
		g.dialog=""
		if g.state.scenario==LAST:finale.setup()
		else:g.yard.hide()
		talk.play_scene(campaign.stages[g.state.scenario].next)
		return true
	if key=="restart_story":
		talk.reset()
		talk.history.assign(slot.get("intro_log",[]).filter(func(id):return talk.library.lines.has(id)))
		slot.seen={}
		g.submit(g.deployment)
		return true
	if g.dialog!="":return key in ["friendly","retry"]
	if key=="end" and g.state.pending!="":
		g.dialog="pending"
		return true
	if key=="charge":
		g.mode="move" if g.mode=="charge" else "charge"
		g.aim={}
		return true
	if key=="shield" and g.packet.menu.has("shield"):
		if g.mode=="shield":g.confirm_aim()
		else:
			g.mode="shield"
			g.aim=g.packet.menu.shield
		return true
	return false

func once(key:String):
	if slot.seen.has(key):return
	slot.seen[key]=true
	cues.append(key)

func commit(result:Dictionary,cmd:Dictionary):
	var s:Dictionary=result.state
	hero_shot=false
	feature_guard=false
	cues=[]
	slot.stage="battle"
	slot.deploy=g.deployment
	slot.raw=result.raw
	if cmd.op=="deploy":
		slot.results.erase(s.scenario)
		slot.seen={}
		slot.stats={"charges":0,"blocks":[]}
		slot.intro_log=talk.history.duplicate(true)
	if cmd.op=="restore" and not slot.get("cues",[]).is_empty():cues=slot.cues
	if not slot.has("stats"):slot.stats={"charges":0,"blocks":[]}
	if cmd.op in ["deploy","restore"]:bind_crew(s.scenario)
	if s.scenario==SORTIE:
		commit_sortie(s,cmd)
		return
	var arrivals:Array=[]
	var blocked:=""
	var jam:=""
	var hurt:=""
	for frame in result.frames:
		var e:Dictionary=frame.event
		if e.kind=="charge":
			slot.stats.charges+=1
			if s.scenario==LAST and s.turn==3 and e.targets.size()==3:
				hero_shot=true
				once("last_dash" if e.to.x>frame.before.units.R.x else "last_reverse")
		if e.kind=="charge" and e.targets.size()>=3 and not slot.seen.has("cutin"):
			hero_shot=true
			slot.seen.cutin=true
		if e.kind in ["charge","bash","melee"] and s.scenario==FIRST:
			if ["e1","e2","e3"].all(func(id):return s.units[id].hp==0) and not slot.seen.has("road"):
				slot.seen.road=true
				if e.targets.has("e1") and e.targets.has("e2") and e.targets.has("e3"):
					once("triple_blocked" if s.stops.values().any(func(p):return p.blockedBy!="") else "triple")
				else:once("clear")
		if e.kind=="volley":
			for shot in e.shots:
				if shot.targetId=="L" and not shot.damage and not slot.seen.has("guard_camera"):
					feature_guard=true
					slot.seen.guard_camera=true
				if shot.get("protectedId","")!="":
					blocked="block_"+shot.targetId
					slot.stats.blocks.append(shot.targetId)
				if s.cars.has(shot.targetId):hurt=shot.targetId
		if e.kind=="convoy":
			arrivals.append_array(e.arrivals)
			for id in e.paths:
				var blocker:String=e.stops[id].blockedBy
				if e.paths[id].size()==1 and s.units.has(blocker):
					jam="jam_ally" if s.units[blocker].team=="ally" else "jam_enemy"
	if s.scenario==FIRST and cmd.op=="end":
		if s.outcome=="win":
			for id in arrivals:once("finish_"+id)
		elif not s.outcome:
			if arrivals.size()==1:once("arrive_"+str(arrivals[0]))
			if hurt!="":once("hit")
			elif blocked!="":once(blocked)
			if jam!="":once(jam)
	if s.scenario==GATE and s.turn==2 and cmd.op=="end":once("sides")
	if s.scenario==LAST and cmd.op=="end":
		if s.outcome=="win":
			once("last_clear")
			if s.cars.values().all(func(c):return c.hp==c.max):once("last_intact")
			once("last_thanks")
		elif arrivals.any(func(id):return s.cars[id].hp==1):once("last_damaged")
		elif hurt!="":once("last_front_hit" if hurt=="1" else "last_hit")
		elif blocked!="":once("last_guard")
		elif s.turn==2:once("last_across")
		elif s.turn==3:once("last_row" if s.cars["1"].x>=6 else "last_next")
		elif s.turn==4 and not s.shots.is_empty():once("last_come")
	if s.outcome=="win":
		slot.result={"turn":s.turn,"arrivals":s.cars.keys(),"intact":s.cars.values().all(func(c):return c.hp==c.max),"enemies":s.units.values().filter(func(u):return u.team=="enemy" and u.hp>0).size()}
		var survivors:={}
		for u in s.units.values():
			if u.team=="ally":survivors[u.id]={"hp":u.hp,"shield":u.shieldHp,"x":u.x,"y":u.y}
		slot.result.allies=survivors
		slot.result.stats=slot.stats.duplicate(true)
		slot.result.damage={}
		for car in s.cars.values():slot.result.damage[car.id]=car.max-car.hp
		slot.results[s.scenario]=slot.result
		if s.scenario==GATE:slot.result.crossings_safe=true
		if s.scenario==FIRST:slot.result.lucas_departed=true
		if s.scenario==LAST:
			slot.tiles=s.tiles
			slot.heights=s.heights
	slot.cues=cues
	write()

func commit_sortie(s:Dictionary,cmd:Dictionary):
	if cmd.op!="restore":
		for event in campaign.stages[s.scenario].events:
			var trigger:String=event.when
			if (trigger=="deploy" and cmd.op=="deploy") or trigger==s.phase or trigger==s.outcome or (trigger=="turn" and s.turn==event.turn and not s.outcome):
				once(event.radio)
	if s.outcome=="win":
		var allies:Dictionary={}
		for id in pilots:
			var u:Dictionary=s.units[id]
			allies[id]={"hp":u.hp,"max":u.max,"shield":u.shieldHp}
		slot.result={"turn":s.turn,"allies":allies,"stats":s.stats.duplicate(true),"arrivals":s.arrived.duplicate()}
		slot.results[s.scenario]=slot.result
	slot.cues=cues
	write()

func present(result:Dictionary,cmd:Dictionary):
	if cmd.op=="deploy" or (cmd.op=="act" and g.state.scenario==GATE and g.state.turn==1):talk.clear_radio()
	if cmd.op=="deploy" and g.state.scenario==GATE:
		if want_entrance:await gate.invasion(g,fx)
		want_entrance=false
		talk.clear_radio()
		talk.radio("gate")
	if cmd.op=="deploy" and g.state.scenario==LAST:
		talk.radio("last_start")
		talk.radio("last_north")
	if cmd.op=="deploy" and g.state.scenario==FIRST:
		if want_entrance:await fx.entrance()
		want_entrance=false
		talk.clear_radio()
		talk.radio("arrival")
		talk.radio("start")
	if cmd.op in ["deploy","restore"] and g.state.turn==1 and g.state.selected=="R" and g.state.pending=="" and not g.packet.menu.get("charge",[]).is_empty():g.mode="charge"
	if g.state.outcome or not cues.is_empty() or cmd.op=="end":talk.clear_radio()
	if g.state.outcome!="lose":
		for key in cues:talk.radio(key)
	slot.cues=[]
	write()
