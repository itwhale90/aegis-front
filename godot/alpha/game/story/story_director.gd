extends RefCounted
# The event player never deals damage. A durable checkpoint is written before
# playing a command's visual frames, including when the animation is skipped.
const FILE="user://story-1.json"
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
	g.add_child(talk)
	talk.setup(g)
	talk.finished.connect(_finished)
	talk.checkpoint.connect(_checkpoint)
	if g.review:return
	var source:=""
	if g.web:source=JavaScriptBridge.get_interface("window").readStory()
	elif FileAccess.file_exists(FILE):source=FileAccess.get_file_as_string(FILE)
	if source.is_empty():return
	var last=JSON.parse_string(source)
	if last is Dictionary and last.get("schema")==1 and last.get("stage") in ["intro","after","battle","done"] and last.get("history") is Array and last.get("seen") is Dictionary:
		if last.stage!="battle" or (last.get("raw") is Dictionary and last.raw.get("scenario")==FIRST and last.get("deploy") is Dictionary):slot=last

func can_resume()->bool:
	return not slot.is_empty() and slot.stage!="done"

func write():
	slot.history=talk.history.duplicate(true)
	if g.review:return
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
	slot={"schema":1,"stage":"intro","index":0,"seen":{},"history":[]}
	enter()

func enter():
	if not can_resume():
		begin()
		return
	running=true
	g.clear_touch()
	talk.reset()
	talk.history.assign(slot.history.filter(func(id):return talk.library.lines.has(id)))
	if slot.stage=="battle":g.submit({"op":"restore"})
	else:
		var order:Array=[]
		for shot in talk.cues.scenes[slot.stage]:order.append_array(shot.lines)
		var i:=order.find(slot.get("line",""))
		talk.play_scene(slot.stage,i if i>=0 else int(slot.index))

func leave():
	if can_resume():write()
	running=false
	want_entrance=false
	talk.reset()
	g.clear_touch()

func _finished(scene:String):
	g.clear_touch()
	if scene=="intro":
		want_entrance=not talk.skipped
		g.deploy(FIRST,[])
	else:
		slot.stage="done"
		write()
		g.lobby()

func command(key:String)->bool:
	if g.busy:return false
	if key=="stay" and g.dialog=="pending":
		g.submit({"op":"act","cmd":{"type":"wait"}})
		return true
	if key=="log":
		talk.open_log()
		return true
	if key=="continue":
		g.hud.hide()
		talk.clear_radio()
		g.dialog=""
		talk.play_scene("after")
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
		slot.seen={}
		slot.intro_log=talk.history.duplicate(true)
	if cmd.op=="restore" and not slot.get("cues",[]).is_empty():cues=slot.cues
	var arrivals:Array=[]
	var blocked:=""
	var jam:=""
	var hurt:=false
	for frame in result.frames:
		var e:Dictionary=frame.event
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
				if shot.protectedId!="":blocked="block_"+shot.targetId
				if s.cars.has(shot.targetId):hurt=true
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
			if hurt:once("hit")
			elif blocked!="":once(blocked)
			if jam!="":once(jam)
	if s.outcome=="win":
		slot.result={"turn":s.turn,"arrivals":s.cars.keys(),"intact":s.cars.values().all(func(c):return c.hp==c.max),"enemies":s.units.values().filter(func(u):return u.team=="enemy" and u.hp>0).size()}
	slot.cues=cues
	write()

func present(result:Dictionary,cmd:Dictionary):
	if cmd.op=="deploy":talk.clear_radio()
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
	if g.state.outcome=="win":g.sound.extra("weapon2",-16,1.38)
