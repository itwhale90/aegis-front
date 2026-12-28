extends Node3D
const Yard=preload("res://yard.gd")
const Rig=preload("res://v5/rig.gd")
const Roller=preload("res://roller_rig.gd")
const Fight=preload("res://fight.gd")
const SPEED=[1.0,1.5,2.0,.5]
var yard:=Yard.new()
var fight:=Fight.new()
var sound:=preload("res://cinema_audio.gd").new()
var cam:=Camera3D.new()
var perf:=preload("res://performance_panel.gd").new()
var hud:=preload("res://overlay.gd").new()
var packet:Dictionary
var state:Dictionary
var units:={}
var rigs:={}
var mode:="move"
var aim:={}
var busy:=false
var skip:=false
var dialog:=""
var status:=""
var angle:=.48
var target_angle:=.48
const MIN_DISTANCE:=18.0
var max_distance:=64.
var default_distance:=55.
var distance:=55.0
var desired:=55.0
var focus:=Vector3.ZERO
var goal:=Vector3.ZERO
var clock:=0.0
var rate:=0
var cinematic:=true
var instant:=false
var fighting:=false
var blend:=0.0
var active:={}
var fades:={}
var third:=""
var prior_height:={}
var progress:=0.0
var drag:=0.0
var drag_distance:=0.
var dim:=StandardMaterial3D.new()
const SAVE="user://alpha-1.json"
var director:=preload("res://tactical.gd").new()
var hangar:=preload("res://hangar.gd").new()
var transport:=preload("res://transport.gd").new()
var saved:Dictionary={}
var custom:Dictionary={}
var deployment:Dictionary={}
var quality:=0
var low_seconds:=0.
var page:=0
var sample_start:=0
var samples:=0
var fps:=0
var profile:=false
var chooser:FileDialog
var move_key:=""
var hovered:=Vector2i(-1,-1)
var inspector
var story:=preload("res://story/story_director.gd").new()
var story_review:="--review-story" in OS.get_cmdline_user_args()
var roller_review:="--review-roller" in OS.get_cmdline_user_args()
var beam_review:="--review-beam" in OS.get_cmdline_user_args()
var first_skin:="--first-skin" in OS.get_cmdline_user_args()
var benchmark_original:="--baseline" in OS.get_cmdline_user_args()
var bench_issue:="--bench-issue" in OS.get_cmdline_user_args()
var score_review:="--review-furnace-score" in OS.get_cmdline_user_args()
var review:=bench_issue or story_review or roller_review or beam_review or score_review or "--review" in OS.get_cmdline_user_args()
var tick:=0
var distant_lod:={}
var web:=OS.has_feature("web")

func _ready():
	Input.emulate_mouse_from_touch=false
	get_viewport().size_changed.connect(clear_touch)
	get_window().focus_exited.connect(clear_touch)
	add_child(yard)
	add_child(sound)
	fight.sound=sound
	add_child(fight)
	fight.visible=false
	add_child(cam)
	cam.near=.05
	cam.fov=32
	cam.current=true
	packet=fight.catalog.initial
	dim.albedo_color=Color("526377")
	var stored:=""
	if not review:
		if web:stored=JavaScriptBridge.get_interface("window").readAlpha()
		elif FileAccess.file_exists(SAVE):stored=FileAccess.get_file_as_string(SAVE)
	if not stored.is_empty():
		var last=JSON.parse_string(stored)
		if last is Dictionary and last.get("schema")==1 and last.get("raw") is Dictionary and last.get("deploy") is Dictionary:
			saved=last
	state=packet.state
	hangar.load_roster(fight.catalog)
	hud.game=self
	add_child(hud)
	add_child(perf)
	perf.setup(self)
	add_child(hangar)
	story.setup(self)
	hangar.setup(self,fight.catalog.missions,not saved.is_empty())
	yard.hide()
	hud.hide()
	if web:choose_quality(0)
	if not web and not review:
		for arg in OS.get_cmdline_user_args():
			if arg.begins_with("--studio-scene="):
				story.studio_scene.call_deferred(arg.trim_prefix("--studio-scene="))
				break
	if review:
		if bench_issue:inspector=preload("res://benchmark_issue.gd").new()
		elif story_review:inspector=preload("res://story/run_review.gd").new()
		elif roller_review:inspector=preload("res://roller_review.gd").new()
		elif beam_review:inspector=preload("res://beam_review.gd").new()
		elif score_review:inspector=preload("res://furnace_review.gd").new()
		else:inspector=preload("res://review.gd").new()
		inspector.call_deferred("run",self)

func lobby():
	sound.furnace.clear()
	sound.stop_all()
	hud.settings=false
	var in_story:=story.running
	if in_story:story.leave()
	busy=false
	dialog=""
	clear_aim()
	hud.hide()
	yard.hide()
	hangar.open(not saved.is_empty() and not saved.raw.get("outcome"))
	if not in_story:hangar.show_screen("maps")

func deploy(id:String,squad:Array):
	var cmd:={"op":"deploy","mode":id,"squad":squad,"ai":hangar.enemy_options()}
	if id=="custom":cmd.design=custom
	submit(cmd)

func resume_game():
	if saved.is_empty():return
	submit({"op":"restore"})

func import_map():
	if web:
		JavaScriptBridge.get_interface("window").pickDesign()
		return
	if not chooser:
		chooser=FileDialog.new()
		add_child(chooser)
		chooser.access=FileDialog.ACCESS_FILESYSTEM
		chooser.file_mode=FileDialog.FILE_MODE_OPEN_FILE
		chooser.filters=PackedStringArray(["*.json ; Alpha map"])
		chooser.file_selected.connect(func(path):
			var file:=FileAccess.open(path,FileAccess.READ)
			if not file or file.get_length()>1048576:hangar.message("1MB 이하의 JSON 맵을 선택하세요.")
			else:inspect_map(file.get_as_text()))
	chooser.popup_centered_ratio(.78)

func inspect_map(source:String):
	var design=JSON.parse_string(source)
	if not design is Dictionary:
		hangar.message("맵 에디터에서 내보낸 JSON을 선택하세요.")
		return
	submit({"op":"inspect","design":design})

func set_scale_3d(light:bool):
	var viewport:=get_viewport()
	viewport.scaling_3d_scale=.74 if light else 1.
	viewport.msaa_3d=Viewport.MSAA_DISABLED if web or light else Viewport.MSAA_2X
	yard.set_quality(light)
	director.set_eco(light)

func choose_quality(index:int):
	quality=index
	low_seconds=0
	set_scale_3d(quality==2 or (quality==0 and web and get_window().size.x>1800))

func measure():
	var now:=Time.get_ticks_msec()
	var frame_time:=(now-sample_start)*.001
	samples+=1
	if frame_time>=1.:
		fps=roundi(samples/frame_time)
		if quality==0 and not yard.economy and not fighting and (not perf.enabled or perf.target_fps>30):
			low_seconds=low_seconds+1. if fps<26 else 0.
			if low_seconds>=3.:set_scale_3d(true)
		if profile:print("ALPHA FPS ",fps," calls ",Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)," eco ",yard.economy)
		sample_start=now
		samples=0

func lift(id:String)->float:
	return Roller.CLEARANCE if rigs[id] is Roller else .31

func sync_field():
	yard.build(state)
	yard.sync_cars(state)
	for id in units.keys():
		if not state.units.has(id):
			units[id].free()
			units.erase(id)
			rigs.erase(id)
			fades.erase(id)
			distant_lod.erase(id)
	for id in state.units:
		var u:Dictionary=state.units[id]
		# Only the presentation snapshot changes. Saves and battle rules keep their IDs.
		u.model=hangar.issued(u.type,u.team=="enemy")
		if units.has(id) and units[id].get_meta("model")!=u.model:
			units[id].free()
			units.erase(id)
			rigs.erase(id)
		if not units.has(id):
			var actor:=Node3D.new()
			yard.add_child(actor)
			actor.set_meta("model",u.model)
			units[id]=actor
			rigs[id]=fight.spawn_standard(actor,u.model,1.,not review or "--unbatched" not in OS.get_cmdline_user_args())
			distant_lod.erase(id)
			fades[id]=actor.find_children("*","GeometryInstance3D",true,false)
		var node:Node3D=units[id]
		node.visible=u.hp>0
		for mesh in fades[id]:
			if not web:mesh.transparency=0.
			mesh.material_override=dim if not story.running and u.team=="ally" and u.acted else null
		node.position=yard.point(u)+Vector3.UP*lift(id)
		node.rotation=Vector3(0,{"E":PI/2,"W":-PI/2,"N":PI,"S":0.0}.get(u.facing,PI/2 if u.team=="ally" else -PI/2),0)
		node.scale=Vector3.ONE
		rigs[id].hover(clock)

func camera_lift(zoom:float)->float:
	if story.running and deployment.get("mode") == story.SORTIE:return .014*zoom
	return .051*zoom*clampf((zoom-20.)/21.,0.,1.)

func update_camera():
	cam.position=focus+Vector3(sin(angle)*.746,.666,cos(angle)*.746)*distance
	cam.look_at(focus)
	cam.position-=cam.basis.y*camera_lift(distance)
	cam.fov=32

# Follow only a mech approaching the edge of the unobscured play area.
# Project onto the same height plane so tall terrain does not pull the view sideways.
func ensure_visible(point:Vector3):
	var pixel:=cam.unproject_position(point)
	var safe:=Rect2(52,105,1336,573) if desired>=default_distance*.95 else Rect2(132,133,1176,490)
	if safe.has_point(pixel) and not cam.is_position_behind(point):return
	if cam.is_position_behind(point):
		goal=point*Vector3(1,0,1)
		return
	var resting:=pixel.clamp(Vector2(218,202),Vector2(1222,546))
	var ray:=cam.project_ray_normal(resting)
	if ray.y<-.01:
		var on_plane:=cam.position+ray*((point.y-cam.position.y)/ray.y)
		goal=(focus+point-on_plane)*Vector3(1,0,1)

func camera_controls(delta:float):
	if can_tap and touch_pan and Time.get_ticks_msec()-touch_started>=460:
		can_tap=false
		touch_pan=false
		inspect_cell(pick(tap_origin))
	if dialog=="" and not hud.settings:
		var axis:=Vector2(float(Input.is_key_pressed(KEY_D))-float(Input.is_key_pressed(KEY_A)),float(Input.is_key_pressed(KEY_S))-float(Input.is_key_pressed(KEY_W)))
		if axis.length_squared()>0:
			perf.interaction()
			reset_hover()
			goal+=Vector3(axis.x,0,axis.y).normalized().rotated(Vector3.UP,angle)*minf(delta,.05)*distance*.54
	var limit:=Vector3(yard.width,0,yard.height)*1.125
	goal=goal.clamp(-limit,limit)

func _process(delta):
	if story.report.visible:return
	if hangar.visible:
		if web and not busy:
			var browser=JavaScriptBridge.get_interface("window")
			var source=browser.mapResult
			if source is String and not source.is_empty():
				browser.mapResult=""
				inspect_map(source)
		return
	measure()
	clock+=delta
	tick+=1
	if story.talk.blocking:
		if story.talk.scene=="ending":story.finale.update()
		return
	if story.fx.running:
		hud.queue_redraw()
		return
	if not fighting:
		var w:=1-exp(-delta*10)
		angle=lerpf(angle,target_angle,w)
		distance=lerpf(distance,desired,w)
		if not busy:camera_controls(delta)
		focus=focus.lerp(goal,1.-exp(-delta*32.) if mouse_dragged or (touch_pan and not can_tap) else w)
		update_camera()
		director.camera(cam)
		var projected:=PackedVector2Array()
		for id in units:
			if not units[id].visible:continue
			var location:=cam.unproject_position(units[id].global_position)
			projected.append(location)
			# Use imported mesh LOD only for distant, unselected idle armor.
			# Leave separate luminous blade surfaces at their authored bias.
			if not benchmark_original and not rigs[id].profile.get("passThrough",false):
				var far_idle:bool=distance>68 and id!=state.selected and id!=move_key and not director.hits.has(id) and active.is_empty()
				var bias:=.75 if far_idle else 1.
				if not first_skin and id!=state.selected and id!=move_key and not director.hits.has(id) and active.is_empty():
					var height_px:=location.distance_to(cam.unproject_position(units[id].global_position+Vector3.UP*2.0))
					if height_px<45:bias=.48
					elif height_px<75:bias=.72
				if distant_lod.get(id,-1.0)!=bias:
					for mesh in fades[id]:
						if mesh is MeshInstance3D:mesh.lod_bias=bias
					distant_lod[id]=bias
			if id==move_key or director.hits.has(id) or director.assists.has(id):continue
			if not Rect2(-100,-100,1640,1010).has_point(location):continue
			var u:Dictionary=state.units[id]
			# Only idle units are staggered. Attacks and travel use the full timeline.
			var stride:=4 if yard.economy or distance>75 else 2
			if not benchmark_original and id!=state.selected:
				if distance>75:stride=6
				elif distance>48:stride=4 if yard.economy else 3
			if (tick+int(id.hash()%5))%stride!=0:continue
			rigs[id].hover(clock+float(id.hash()%100)*.13)
			if (u.guarding or u.get("bladeGuard",false)) and rigs[id] is Rig and rigs[id].profile.has("guard"):
				var guard:Dictionary=rigs[id].profile.guard
				rigs[id].seek(guard.clip,guard.peak)
			if not rigs[id] is Roller:
				units[id].position.y=yard.point(u).y+.31+.046*sin(clock*3+float(id.hash()%100))
		if preview_tile.x>=0:projected.append(board_pos({"x":preview_tile.x,"y":preview_tile.y}))
		for car in yard.cars.values():
			if car.visible:projected.append(cam.unproject_position(car.position+Vector3.UP*.6))
		for n in yard.blocks:
			var top:=cam.unproject_position(n.global_position+Vector3.UP*2.2)
			var low:=cam.unproject_position(n.global_position)
			var blocked:=false
			for xy in projected:
				if absf(xy.x-low.x)<1700/distance and xy.y>top.y-500/distance and xy.y<low.y:
					blocked=true
					break
			n.scale.y=lerpf(n.scale.y,.19 if blocked else 1.,w)
	hud.queue_redraw()

func pace()->float:return SPEED[rate]
func dt()->float:
	var speed:=pace()
	if not cinematic and not story.running and not active.is_empty() and state.units.get(active.event.get("id",""),{}).get("team")=="enemy":
		speed=minf(2.5,speed*1.45)
	return (1./30 if review else minf(.10,get_process_delta_time()))*speed
func unit()->Dictionary:return state.units[state.selected]
func board_pos(p)->Vector2:return cam.unproject_position(yard.to_global(yard.point(p)))
func reset_view():
	goal=Vector3.ZERO
	desired=default_distance
	target_angle=angle+wrapf((.10 if story.running else .48)-angle,-PI,PI)

func poly(x:int,y:int)->PackedVector2Array:
	var v:=PackedVector2Array()
	var p:=yard.cell(x,y)
	for d in [Vector3(-1,0,-1),Vector3(1,0,-1),Vector3(1,0,1),Vector3(-1,0,1)]:
		v.append(cam.unproject_position(p+d*1.125))
	return v

func pick(cursor:Vector2)->Vector2i:
	# On a steep street the mech in the next row covers the braking tile.
	# Prefer the highlighted destination and the centre of navigable cells.
	if story.running or (mode=="move" and not packet.menu.is_empty()):
		if mode=="move":
			for option in packet.menu.get("attack",[]):
				if option.has("cmd") and Geometry2D.is_point_in_polygon(cursor,poly(option.x,option.y)):
					return Vector2i(option.x,option.y)
		for option in packet.menu.get("moves" if mode=="move" else mode,[]) if mode!="shield" else []:
			if mode=="move" and board_pos(option).distance_to(cursor)>850./distance:continue
			if Geometry2D.is_point_in_polygon(cursor,poly(option.x,option.y)):
				return Vector2i(option.x,option.y)
	var closest:=INF
	var result:=Vector2i(-1,-1)
	for id in units:
		if not units[id].visible:continue
		var body:Vector3=units[id].global_position+Vector3.UP*.72
		var d:=cam.unproject_position(body).distance_to(cursor)
		if d<minf(closest,1060./distance):
			closest=d
			result=Vector2i(state.units[id].x,state.units[id].y)
	if result.x>=0:return result
	for y in yard.height:
		for x in yard.width:
			if Geometry2D.is_point_in_polygon(cursor,poly(x,y)):return Vector2i(x,y)
	return result

# A tentative move previews the primary weapon without locking out other
# destinations. Explicit aiming takes priority on shared ground targets.
var relocating:=false

func after_move()->bool:
	return state.get("pending","")!="" and not relocating and (not story.running or (not story.guided() and not packet.menu.get("attack",[]).is_empty()))

func show_fire_range()->bool:
	return mode!="move" or not aim.is_empty() or (after_move() and not preview_locked)

func primary_weapon()->String:
	if packet.menu.has("beam"):return "beam"
	return "salvo" if packet.menu.has("salvo") else "attack"

func target_mode()->String:
	if mode!="move":return mode
	if after_move():return primary_weapon()
	return "salvo" if packet.menu.has("salvo") else "attack"

func action_at(tile:Vector2i)->Dictionary:
	if mode=="shield":return {}
	# Red ground aims win shared cells. Reposition mode always gives the
	# movement path first refusal, even under a valid splash or beam.
	if relocating and navigation.moves.has(tile):return {}
	if mode=="move" and target_mode() in ["salvo","beam"]:
		var occupied_by:=""
		for u in state.units.values():
			if u.hp>0 and tile==Vector2i(u.x,u.y):
				occupied_by=u.team
				break
		if occupied_by=="ally" or (not after_move() and occupied_by!="enemy"):return {}
	for p in packet.menu.get(target_mode(),[]):
		if p.x==tile.x and p.y==tile.y and p.has("cmd"):return p
	return {}

var navigation:=preload("res://navigation.gd").new()
var preview_tile:=Vector2i(-1,-1)
var preview_locked:=false
var plan:={}
var threats:=false
var threat_source:=""
var inspected:=""

func draw_navigation(h):
	navigation.draw(self,h)

func reset_preview():
	preview_tile=Vector2i(-1,-1)
	preview_locked=false
	plan={}
	navigation.hide()

func preview_hover(tile:Vector2i):
	if preview_locked or not aim.is_empty() or busy or dialog!="" or mode!="move":return
	if tile==preview_tile:return
	navigation.sync(self)
	if (after_move() and not action_at(tile).is_empty()) or not navigation.moves.has(tile) or (story.guided() and tile!=Vector2i(state.objective.x,state.objective.y)):
		reset_preview()
		return
	preview_tile=tile
	navigation.show_at(self,navigation.moves[tile])

func inspect_cell(tile:Vector2i):
	if busy or dialog!="" or story.guided():return
	for u in state.units.values():
		if u.hp>0 and tile==Vector2i(u.x,u.y):
			inspected=u.id
			dialog="info"
			return

func choose_plan(id:String,option:Dictionary):
	reset_preview()
	plan=option.duplicate()
	plan.enemy=id
	aim=option.aim
	preview_locked=false
	preview_tile=Vector2i(option.x,option.y)
	navigation.show_at(self,option)

func click_cell(tile:Vector2i,touch:=false):
	if story.talk.blocking or busy or dialog!="" or state.outcome or tile.x<0:return
	if story.guided() and tile!=Vector2i(state.objective.x,state.objective.y):return
	navigation.sync(self)
	var menu:Dictionary=packet.menu
	if not plan.is_empty():
		var enemy:Dictionary=state.units[plan.enemy]
		if tile==Vector2i(enemy.x,enemy.y) or tile==Vector2i(aim.x,aim.y):
			confirm_aim()
			return
		for option in menu.plans[plan.enemy]:
			if tile==Vector2i(option.x,option.y):
				choose_plan(plan.enemy,option)
				return
		clear_aim()
		return
	var target:=action_at(tile)
	if not target.is_empty():
		if aim.get("cmd",{})==target.cmd:confirm_aim()
		else:
			reset_preview()
			aim=target
		return
	for u in state.units.values():
		if u.hp<=0 or tile!=Vector2i(u.x,u.y):continue
		if u.team=="enemy":
			var options:Array=menu.get("plans",{}).get(u.id,[])
			if mode=="move" and not options.is_empty() and not story.guided():
				choose_plan(u.id,options[0])
			elif not aim.is_empty():clear_aim()
			else:inspect_cell(tile)
			return
		if u.id!=state.selected and not u.acted:submit({"op":"select","id":u.id})
		else:clear_aim()
		return
	if not aim.is_empty():
		clear_aim()
		return
	if mode=="move" and navigation.moves.has(tile):
		if touch and not story.guided() and (not preview_locked or preview_tile!=tile):
			reset_preview()
			preview_hover(tile)
			preview_locked=true
		else:submit({"op":"move","steps":navigation.moves[tile].steps})
	elif preview_locked:reset_preview()

func clear_aim():
	relocating=false
	reset_preview()
	mode="move"
	aim={}
	status=""

func commit_attack():
	if aim.is_empty() or busy:return
	var expected:Dictionary=aim
	if not plan.is_empty():
		var order:=plan
		var actor:String=state.selected
		await submit({"op":"move","steps":order.steps})
		if busy or dialog!="" or state.selected!=actor or state.outcome or story.talk.blocking:return
		if unit().x!=order.x or unit().y!=order.y:return
		# Never execute a stale prediction after a move, save or story interrupt.
		for option in packet.menu.get(expected.cmd.type,[]):
			if option.get("cmd",{})==expected.cmd and option.get("changes",[])==expected.changes and option.event.get("landing")==expected.event.get("landing") and option.event.get("support")==expected.event.get("support"):
				submit({"op":"act","cmd":option.cmd})
				return
		status="조준을 다시 확인하세요"
		return
	submit({"op":"act","cmd":expected.cmd})

func command(key:String):
	if key not in ["settings","quality","mute","fx","vfx","sfx"]:hud.settings=false
	if not busy and dialog=="" and key in ["attack","beam","salvo","focus","charge","shield"]:reset_preview()
	if story.running and story.command(key):return
	if key=="isolate" and dialog=="info" and not busy and not story.running:
		clear_aim()
		threat_source=inspected
		threats=true
		dialog=""
		return
	if dialog!="" and key not in ["back","close","confirm","friendly","retry","lobby"]:return
	if key=="speed":rate=(rate+1)%SPEED.size();sound.speed=pace();return
	if key=="skip":skip=true;sound.stop_all();return
	if busy:return
	if key=="settings":hud.settings=not hud.settings;return
	if key=="threats":
		threats=not threats or threat_source!=""
		threat_source=""
		return
	if key=="relocate" and state.pending!="":
		var toggle:=not relocating
		clear_aim()
		relocating=toggle
		return
	if key=="move_confirm" and preview_locked and plan.is_empty():click_cell(preview_tile);return
	if key=="info":inspected="";dialog="info";return
	if key=="quality":choose_quality((quality+1)%3);return
	if key=="sfx":
		for voice in sound.voices:
			voice.stop()
			voice.stream=null
		sound.combat.select((sound.combat.slot+1)%4)
		return
	if key=="vfx":director.choose_fx((director.fx_index+1)%director.FX_MODES.size());return
	if key=="lobby":lobby();return
	if key=="retry":submit(deployment);return
	if key=="prev":page=maxi(0,page-1);return
	if key=="next":page+=1;return
	if key=="close":dialog="";return
	if key=="end" or key=="reset":dialog=key;return
	if key=="friendly":dialog="";commit_attack();return
	if key=="confirm":submit({"op":"end"});return
	if key=="back":
		if dialog!="":
			if dialog!="result":dialog=""
		elif preview_locked or not aim.is_empty() or mode!="move":clear_aim()
		elif state.pending!="":submit({"op":"undo"})
		return
	if dialog!="":return
	if key=="camera":reset_view()
	if key=="zoom_in" or key=="zoom_out":
		desired=clampf(desired*(.8 if key=="zoom_in" else 1.25),MIN_DISTANCE,max_distance)
		return
	if key=="left":target_angle-=PI/4
	if key=="right":target_angle+=PI/4
	if key=="fx":
		if cinematic:cinematic=false
		elif not instant:instant=true
		else:
			instant=false
			cinematic=true
	if key=="mute":
		sound.muted=not sound.muted
		sound.stop_all()
		if not sound.muted:sound.furnace.update_battle(state)
		return
	if key.begins_with("pick/"):
		var id:=key.get_slice("/",1)
		if state.units[id].acted or state.units[id].hp<=0:return
		if id!=state.selected:submit({"op":"select","id":id})
		else:goal=yard.point(unit())*Vector3(1,0,1)
	if packet.menu.is_empty():return
	if key=="attack" and packet.menu.has("salvo"):key="salvo"
	if key in ["attack","beam","salvo","focus","charge"]:
		relocating=false
		mode="move" if mode==key or (after_move() and key==primary_weapon()) else key
		aim={}
	if key in ["wait","shield"]:submit({"op":"act","cmd":{"type":key}})
	if key=="fire" and aim.has("cmd"):confirm_aim()

# A drag consumes the gesture even when the pointer returns to its origin.
var contacts:Dictionary={}
var tap_origin:=Vector2.ZERO
var can_tap:=false
var touch_pan:=false
var touch_started:=0
var pinch_span:=0.0
var pinch_distance:=0.0
var pinch_anchor:=Vector3.ZERO
var pinch_heading:=0.0
var pinch_turn:=0.0
var pan_anchor:=Vector3.ZERO
var mouse_origin:=Vector2.ZERO
var mouse_held:=false
var mouse_pan:=false
var mouse_dragged:=false
var right_held:=false
var mouse_busy:=false
var touch_busy:=false

func clear_touch():
	contacts.clear()
	can_tap=false
	touch_pan=false
	pinch_span=0.
	mouse_held=false
	mouse_dragged=false
	right_held=false
	reset_hover()

func reset_hover():
	if hovered.x>=0:
		hovered=Vector2i(-1,-1)
		preview_hover(hovered)

func pointer_delta(from:Vector2,to:Vector2)->float:
	return ((to-from)*get_viewport().get_screen_transform().get_scale()).length()

func over_field(pos:Vector2)->bool:
	if dialog!="" or hud.settings or busy or story.report.visible or story.talk.blocking or hangar.visible:return false
	if not Rect2(0,0,1440,810).has_point(pos):return false
	for key in hud.hits:
		if hud.hits[key].has_point(pos):return false
	return story.running or pos.y<711

func ground_offset(cursor:Vector2,zoom:float)->Vector3:
	var eye:=cam.basis.z*zoom-cam.basis.y*camera_lift(zoom)
	var ray:=cam.project_ray_normal(cursor)
	return (eye-ray*eye.y/minf(-.01,ray.y))*Vector3(1,0,1)

func pan_to(anchor:Vector3,cursor:Vector2):
	perf.interaction()
	reset_hover()
	goal=anchor-ground_offset(cursor,desired).rotated(Vector3.UP,target_angle-angle)

func touch_input(e):
	if e is InputEventScreenTouch:
		if e.canceled:
			clear_touch()
			return
		if not e.pressed:
			if not contacts.has(e.index):return
			contacts.erase(e.index)
			var commit:bool=can_tap and contacts.is_empty() and pointer_delta(tap_origin,e.position)<12 and touch_busy==busy
			can_tap=false
			touch_pan=false
			pinch_span=0.
			if commit:activate_at(e.position,true)
			return
		reset_hover()
		contacts[e.index]=e.position
		can_tap=contacts.size()==1
		tap_origin=e.position
		if can_tap:
			touch_busy=busy
			touch_started=Time.get_ticks_msec()
			touch_pan=over_field(e.position)
			if touch_pan:pan_anchor=focus+ground_offset(e.position,distance)
		pinch_span=0.
	elif contacts.has(e.index):
		contacts[e.index]=e.position
		if pointer_delta(tap_origin,e.position)>=12:can_tap=false
	else:return
	if not touch_pan or busy or dialog!="":return
	if contacts.size()==1:
		if not can_tap:pan_to(pan_anchor,e.position)
		return
	if contacts.size()!=2:return
	var points:=contacts.values()
	var a:Vector2=points[0]
	var b:Vector2=points[1]
	var center:=(a+b)*.5
	var span:=maxf(20.,a.distance_to(b))
	var heading:=(b-a).angle()
	if pinch_span==0.:
		pinch_span=span
		pinch_distance=distance
		pinch_anchor=focus+ground_offset(center,distance)
		pinch_turn=0.
	else:
		pinch_turn+=wrapf(heading-pinch_heading,-PI,PI)
		if absf(pinch_turn)>deg_to_rad(31):
			target_angle+=signf(pinch_turn)*PI/4
			pinch_turn-=signf(pinch_turn)*PI/4
		desired=clampf(pinch_distance*pinch_span/span,MIN_DISTANCE,max_distance)
		pan_to(pinch_anchor,center)
	pinch_heading=heading

func activate_at(pos:Vector2,touch:=false):
	if perf.tap(pos):return
	if story.report.visible:
		story.report.tap(pos)
		return
	if story.talk.blocking:
		story.talk.tap(pos)
		return
	if hangar.visible:
		if not busy:hangar.tap(pos)
		return
	for key in hud.hits:
		if hud.hits[key].has_point(pos):command(key);return
	if hud.settings:
		hud.settings=false
		return
	if not busy and dialog=="" and (story.running or pos.y<711):click_cell(pick(pos),touch)

func _input(e):
	if e is InputEventScreenTouch or e is InputEventScreenDrag or e is InputEventMouseButton or e is InputEventKey:perf.interaction()
	if chooser and chooser.visible:return
	if e is InputEventKey and e.pressed and not e.echo and e.keycode==KEY_F3:
		profile=not profile
		return
	if e is InputEventScreenTouch or e is InputEventScreenDrag:
		touch_input(e)
		return
	if story.report.visible:
		if e is InputEventMouseButton and e.pressed and e.button_index==MOUSE_BUTTON_LEFT:story.report.tap(e.position)
		if e is InputEventKey and e.pressed and not e.echo and e.keycode in [KEY_ESCAPE,KEY_ENTER]:lobby()
		return
	if story.talk.blocking:
		if e is InputEventMouseButton and e.pressed and e.button_index==MOUSE_BUTTON_LEFT:story.talk.tap(e.position)
		if e is InputEventKey and e.pressed and not e.echo:story.talk.key(e.keycode)
		return
	if hangar.visible:
		if busy:return
		if e is InputEventMouseButton and e.pressed:
			if e.button_index==MOUSE_BUTTON_LEFT:activate_at(e.position)
			if e.button_index==MOUSE_BUTTON_RIGHT:hangar.back()
		if e is InputEventKey and e.pressed and not e.echo and e.keycode==KEY_ESCAPE:hangar.back()
		return
	if e is InputEventKey and e.pressed and not e.echo:
		if e.keycode==KEY_ENTER and preview_locked:
			command("move_confirm")
			return
		if e.keycode==KEY_SPACE:
			if busy:command("skip")
			elif dialog=="" and state.units.has(state.selected):goal=yard.point(unit())*Vector3(1,0,1)
			return
		var keys={KEY_Q:"left",KEY_E:"right",KEY_ESCAPE:"back",KEY_R:"reset",KEY_C:"camera",KEY_M:"mute",KEY_TAB:"speed",KEY_V:"fx",KEY_ENTER:"fire",KEY_X:"wait"}
		if e.keycode==KEY_F:
			DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN if DisplayServer.window_get_mode()==DisplayServer.WINDOW_MODE_WINDOWED else DisplayServer.WINDOW_MODE_WINDOWED)
		if keys.has(e.keycode):command(keys[e.keycode])
	if e is InputEventMouseMotion and not busy:
		if right_held and e.button_mask&MOUSE_BUTTON_MASK_RIGHT:
			reset_hover()
			drag_distance+=e.relative.length()
			drag+=e.relative.x
			if absf(drag)>49 and dialog=="":target_angle+=signf(drag)*PI/4;drag=0
		elif e.button_mask&MOUSE_BUTTON_MASK_MIDDLE and dialog=="":
			reset_hover()
			perf.interaction()
			goal+=ground_offset(e.position-e.relative,desired)-ground_offset(e.position,desired)
		elif mouse_held and e.button_mask&MOUSE_BUTTON_MASK_LEFT:
			if pointer_delta(mouse_origin,e.position)>=6:mouse_dragged=true
			if mouse_pan and mouse_dragged and dialog=="":pan_to(pan_anchor,e.position)
		elif over_field(e.position):
			var tile:=pick(e.position)
			if tile!=hovered:
				hovered=tile
				preview_hover(hovered)
		else:reset_hover()
	if e is InputEventMouseButton:
		if e.button_index==MOUSE_BUTTON_LEFT:
			if e.pressed:
				mouse_origin=e.position
				mouse_held=true
				mouse_busy=busy
				mouse_dragged=false
				mouse_pan=over_field(e.position)
				if mouse_pan:pan_anchor=focus+ground_offset(e.position,distance)
			else:
				var commit:bool=mouse_held and mouse_busy==busy and not mouse_dragged and pointer_delta(mouse_origin,e.position)<6
				mouse_held=false
				mouse_dragged=false
				if commit and e.shift_pressed and mouse_pan and not story.running:inspect_cell(pick(e.position))
				elif commit:activate_at(e.position)
			return
		if busy:return
		if e.button_index==MOUSE_BUTTON_RIGHT:
			if e.pressed:
				mouse_held=false
				drag=0
				drag_distance=0
				right_held=true
			else:
				if right_held and drag_distance<5:command("back")
				right_held=false
		if e.pressed and e.button_index in [MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN] and dialog=="":
			reset_hover()
			var before:=desired
			desired=clampf(desired*(.86 if e.button_index==MOUSE_BUTTON_WHEEL_UP else 1.163),MIN_DISTANCE,max_distance)
			goal+=ground_offset(e.position,before)-ground_offset(e.position,desired)

func submit(cmd:Dictionary):
	if busy:return
	busy=true
	skip=false
	dialog=""
	clear_aim()
	var slot:Dictionary=story.slot if story.running else saved
	var raw:Dictionary=slot.raw if cmd.op=="restore" else packet.raw
	var payload:=JSON.stringify({"raw":raw,"command":cmd,"compact":true},"",false)
	var result:=await transport.send(get_tree(),fight.catalog.get("node",""),payload)
	if result.is_empty() or result.has("error"):
		status=result.get("error","전투 엔진 연결 실패")
		if story.running and not hud.visible:lobby()
		if hangar.visible:hangar.message(status)
		busy=false
		return
	if cmd.op=="inspect":
		custom=cmd.design
		hangar.imported(result.mission)
		busy=false
		return
	if result.has("timeline"):
		for snap in result.timeline:
			snap.heights=result.state.heights
			if not snap.has("tiles"):snap.tiles=result.state.tiles
		for frame in result.frames:
			frame.before=result.timeline[int(frame.before)]
			frame.after=result.timeline[int(frame.after)]
		result.erase("timeline")
	var previous:String=state.selected
	var launching:bool=cmd.op in ["deploy","restore","reset"]
	if launching:
		threats=false
		threat_source=""
		deployment=slot.deploy if cmd.op=="restore" else cmd.duplicate(true)
		if deployment.has("design"):custom=deployment.design
		if cmd.op=="restore":
			if result.has("mission"):hangar.imported(result.mission)
			for i in hangar.missions.size():
				if hangar.missions[i].id==deployment.mode:
					hangar.selected=i
					# Old saves may contain reserve slots or retired kit IDs. Preserve
					# the running match, but rebuild retry and picker slots by role.
					var roster:Array=hangar.missions[i].allies.duplicate()
					var slot_index:=0
					for u in result.state.units.values():
						if u.team!="ally" or slot_index>=roster.size():continue
						roster[slot_index]=hangar.issued(u.type)
						slot_index+=1
					deployment.squad=roster
					hangar.squads[deployment.mode]=roster.duplicate()
					hangar.slot=0
		page=0
		hovered=Vector2i(-1,-1)
		# Keep the nearest corner above the action strip at the default azimuth.
		var extent:=Vector2(result.state.tiles[0].size(),result.state.tiles.size())*1.125
		var depth:=extent.dot(Vector2(sin(.48),cos(.48)))
		default_distance=maxf(25.,maxf(3.11*depth,2.65*extent.x))
		if story.running:default_distance=story.campaign.stages[deployment.mode].distance
		max_distance=default_distance*1.2
		reset_view()
		focus=goal
		distance=desired
		angle=target_angle
		update_camera()
		hangar.hide()
		hud.show()
		yard.show()
		low_seconds=0.
		fps=0
		samples=0
	if story.running:story.commit(result,cmd)
	else:saved={"schema":1,"raw":result.raw,"deploy":deployment}
	if not review and not story.running and web:
		if not JavaScriptBridge.get_interface("window").writeAlpha(JSON.stringify(saved,"",false)):status="저장 공간을 확인하세요"
	elif not review and not story.running:
		var save:=FileAccess.open(SAVE+".tmp",FileAccess.WRITE)
		if save:
			save.store_string(JSON.stringify(saved,"",false))
			save.close()
			if DirAccess.rename_absolute(ProjectSettings.globalize_path(SAVE+".tmp"),ProjectSettings.globalize_path(SAVE))!=OK:status="저장 실패"
		else:status="저장 실패"
	for frame in result.frames:
		if skip:break
		state=frame.before
		sync_field()
		active=frame
		if story.running and frame.event.get("rescue",false):
			if frame.event.kind=="move":await story.fx.intercept(frame)
		elif story.running and story.fx.handles(frame.event.kind):await story.fx.play(frame)
		elif instant or frame.event.kind=="focus":
			active={}
			continue
		elif frame.has("fight") and cinematic:await closeup(frame)
		else:await director.play(self,frame)
		active={}
	packet=result
	state=result.state
	if state.get("units",{}).get(threat_source,{}).get("hp",0)<=0:threat_source=""
	sync_field()
	if story.running:await story.present(result,cmd)
	if launching:sample_start=Time.get_ticks_msec()
	if skip or story.running or launching or sound.combat.slot==0:sound.stop_all()
	else:sound.finish_action()
	if not sound.muted and not story.running and (launching or cmd.op in ["act","end"]):
		sound.furnace.update_battle(state,launching,cmd.op=="deploy")
	if story.running and state.outcome=="win" and cmd.op in ["end","act"]:sound.extra("weapon2",-16,1.38)
	busy=false
	if (launching or state.selected!=previous) and state.units.has(state.selected):
		page=floori(float(state.units.values().filter(func(u):return u.team=="ally").find(unit()))/hud.PAGE)
		if not launching and not state.outcome:
			ensure_visible(yard.point(unit())+Vector3.UP*.75)
	if packet.menu.is_empty() and not state.outcome:dialog="end"
	if state.outcome:dialog="result"
	print("ALPHA ",cmd.op," map=",state.scenario," turn=",int(state.turn)," selected=",state.selected," frames=",result.frames.size()," skip=",skip)

func _exit_tree():
	transport.stop()
	sound.furnace.clear()
	sound.stop_all()
	for voice in sound.voices:voice.stream=null

func closeup(frame:Dictionary):
	var plan:Dictionary=frame.fight
	var a:String=plan.event.id
	var b:String=plan.event.targetId
	var p:=yard.point(state.units[a])
	var q:=yard.point(state.units[b])
	var rot:=atan2(q.z-p.z,q.x-p.x)
	var basis_map:=Basis(Vector3.UP,rot)
	var anchor:=Vector3(1.125,0,0)-basis_map*q
	yard.transform=Transform3D(basis_map,anchor)
	var entry:Transform3D=yard.transform*cam.transform
	var pivot:Vector3=entry.origin-entry.basis.z*distance
	fighting=true
	fight.origin=Vector3(-3.675,.31,0)
	fight.home=Vector3(1.125,lift(b),0)
	plan.defender=state.units[b].model
	fight.configure(plan)
	third=plan.event.get("collision",{}).get("targetId","")
	prior_height.clear()
	for n in yard.blocks.keys()+yard.props.keys():
		prior_height[n]=n.scale.y
	fight.visible=true
	units[a].visible=false
	units[b].visible=false
	progress=0
	await transit(entry,pivot,plan,false)
	while not fight.player.done and not skip:
		fight.tick(dt())
		if third!="":
			var age:float=fight.player.clock-fight.marks.back().time-.19
			var hit:Node3D=units[third]
			var recoil:=sin(PI*clampf(age/.63,0.,1.))
			rigs[third].hover(clock)
			rigs[third].defend(age,[{"time":0.,"pose":"thrust","power":1.}])
			hit.position=yard.point(state.units[third])+Vector3.UP*lift(third)+(q-p).normalized()*(.35*recoil-.52)
			if frame.after.units[third].hp==0:hit.visible=age<.41
		cam.transform=fight.cam.transform
		progress=fight.player.clock/fight.move.duration
		await get_tree().process_frame
	await transit(entry,pivot,plan,true)
	fight.clear_effects()
	fight.visible=false
	yard.transform=Transform3D.IDENTITY
	for n in prior_height:n.scale.y=prior_height[n]
	yard.factory.scale.y=1.
	yard.factory.position.y=0.
	third=""
	blend=0
	fighting=false
	update_camera()

func transit(entry:Transform3D,pivot:Vector3,plan:Dictionary,back:bool):
	var exit_cam:Transform3D=fight.cam.transform
	var center:=exit_cam.origin-exit_cam.basis.z*(exit_cam.origin-Vector3(0,1,0)).length()
	var original:=entry.origin-pivot
	var offset:=exit_cam.origin-center
	var yaw:=atan2(original.x,original.z)
	var target:=atan2(offset.x,offset.z)
	var span:=absf(wrapf(target-yaw,-PI,PI))
	var duration:=.47+.15*span
	var elapsed:=0.
	var init:=[fight.actors[0].transform,fight.actors[1].transform]
	var dest:=[units[plan.event.id].global_transform,units[plan.event.targetId].global_transform]
	if back:dest[1].origin=yard.to_global(yard.point(plan.after)+Vector3.UP*lift(plan.event.targetId))
	while elapsed<duration and not skip:
		elapsed+=dt()
		var t:=minf(elapsed/duration,1)
		var k:=smoothstep(0.,1.,1.-t if back else t)
		blend=k
		var az:=lerp_angle(yaw,target,k)
		var elevation:=lerpf(asin(original.normalized().y),asin(offset.normalized().y),k)+.21*sin(k*PI)*span
		var radius:=exp(lerpf(log(original.length()),log(offset.length()),k))
		var aim_at:=pivot.lerp(center,smoothstep(0.,.89,k))
		cam.position=aim_at+Vector3(sin(az)*cos(elevation),sin(elevation),cos(az)*cos(elevation))*radius
		cam.look_at(aim_at)
		cam.fov=32.+k*2
		for i in 2:fight.actors[i].transform=dest[i].interpolate_with(init[i],k)
		for id in units:
			var node:Node3D=units[id]
			if id==third:
				node.position=yard.point(state.units[id])+Vector3.UP*lift(id)-yard.basis.inverse()*Vector3.RIGHT*(.52*k)
				continue
			var fade:=smoothstep(.18,.64,k)
			if id!=plan.event.id and id!=plan.event.targetId and fade<1:
				if web:
					node.scale=Vector3.ONE*maxf(.001,1.-fade)
				else:
					for mesh in fades[id]:mesh.transparency=fade
			node.visible=fade<.999 and id!=plan.event.id and id!=plan.event.targetId and state.units[id].hp>0
		yard.factory.scale.y=lerpf(1.,.015,k)
		yard.factory.position.y=(1.-yard.factory.scale.y)*yard.point(plan.before).y
		for n in prior_height:
			var pos:Vector3=n.global_position
			var in_front:=absf(pos.x)<8.5 and pos.z>-.85 and pos.z<12.
			var on_route:=absf(pos.x)<5.7 and absf(pos.z)<2.1
			if in_front or on_route:n.scale.y=lerpf(prior_height[n],.002,k)
		await get_tree().process_frame

func confirm_aim():
	if aim.get("forecast",aim.changes).any(func(c):return state.units[c.id].team=="ally" and c.id!=state.selected):
		dialog="friendly"
	else:commit_attack()
