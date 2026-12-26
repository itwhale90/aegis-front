extends Node3D
const Yard=preload("res://yard.gd")
const Standard=preload("res://standard.gd")
const Rig=preload("res://v5/rig.gd")
const Fight=preload("res://fight.gd")
const SPEED=[1.0,1.5,2.0,.5]
var yard:=Yard.new()
var fight:=Fight.new()
var sound:=preload("res://v5/audio.gd").new()
var cam:=Camera3D.new()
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
const MAX_DISTANCE:=64.0
var distance:=55.0
var desired:=55.0
var focus:=Vector3.ZERO
var goal:=Vector3.ZERO
var clock:=0.0
var rate:=0
var cinematic:=true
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
const SAVE="user://yard-v6-1.json"
var move_key:=""
var hovered:=Vector2i(-1,-1)
var inspector
var review:="--review" in OS.get_cmdline_user_args()
var tick:=0
var web:=OS.has_feature("web")
var directory:="" if web else OS.get_user_data_dir()+"/command-"+str(OS.get_process_id())
var background:Thread=null if web else Thread.new()

func _ready():
	if web:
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
	if not review and FileAccess.file_exists(SAVE):
		var last=JSON.parse_string(FileAccess.get_file_as_string(SAVE))
		if restore(last):
			packet.raw=last.raw
			call_deferred("submit",{"op":"restore"})
		else:status="저장 데이터 호환성을 확인하세요"
	state=packet.state
	sync_field()
	hud.game=self
	add_child(hud)
	update_camera()
	if review:
		inspector=preload("res://review.gd").new()
		inspector.call_deferred("run",self)

func sync_field():
	yard.build(state)
	for id in state.units:
		var u:Dictionary=state.units[id]
		if units.has(id) and units[id].get_meta("model")!=u.model:
			units[id].free()
			units.erase(id)
			rigs.erase(id)
		if not units.has(id):
			var actor:=Node3D.new()
			yard.add_child(actor)
			actor.set_meta("model",u.model)
			units[id]=actor
			if fight.models.has(u.model):
				var profile:Dictionary=fight.catalog.models[u.model]
				var model:Node3D=fight.models[u.model].instantiate()
				actor.add_child(model)
				model.scale=Vector3.ONE*profile.scale
				var mixer:AnimationPlayer=model.find_children("*","AnimationPlayer",true,false)[0]
				mixer.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
				rigs[id]=Rig.new(actor,mixer,profile,fight.catalog.actions[profile.action])
			else:
				rigs[id]=Standard.new(actor,u.model,u.team=="enemy")
			fades[id]=actor.find_children("*","GeometryInstance3D",true,false)
		var node:Node3D=units[id]
		node.visible=u.hp>0
		for mesh in fades[id]:
			if not web:mesh.transparency=0.
			mesh.material_override=dim if u.team=="ally" and u.acted else null
		node.position=yard.point(u)+Vector3.UP*.31
		node.rotation=Vector3(0,{"E":PI/2,"W":-PI/2,"N":PI,"S":0.0}.get(u.facing,PI/2 if u.team=="ally" else -PI/2),0)
		node.scale=Vector3.ONE
		rigs[id].hover(clock)

func camera_lift(zoom:float)->float:
	return 2.95*clampf((zoom-27.)/24.,0.,1.)

func update_camera():
	cam.position=focus+Vector3(sin(angle)*.746,.666,cos(angle)*.746)*distance
	cam.look_at(focus)
	cam.position-=cam.basis.y*camera_lift(distance)
	cam.fov=32

func _process(delta):
	clock+=delta
	tick+=1
	if not fighting:
		var w:=1-exp(-delta*10)
		angle=lerpf(angle,target_angle,w)
		distance=lerpf(distance,desired,w)
		if not busy:
			var axis:=Vector2(float(Input.is_key_pressed(KEY_D))-float(Input.is_key_pressed(KEY_A)),float(Input.is_key_pressed(KEY_S))-float(Input.is_key_pressed(KEY_W)))
			goal+=Vector3(axis.x,0,axis.y).rotated(Vector3.UP,angle)*delta*16
			goal=goal.clamp(Vector3(-17,0,-13),Vector3(17,0,13))
		focus=focus.lerp(goal,w)
		update_camera()
		for id in units:
			if not units[id].visible or id==move_key:continue
			var u:Dictionary=state.units[id]
			if tick%2==0:rigs[id].hover(clock+float(id.hash()%100)*.13)
			if u.guarding and rigs[id] is Rig and u.model=="rampart":rigs[id].seek("block",.49)
			units[id].position.y=yard.point(u).y+.31+.046*sin(clock*3+float(id.hash()%100))
		for n in yard.blocks:
			var top:=cam.unproject_position(n.global_position+Vector3.UP*2.2)
			var low:=cam.unproject_position(n.global_position)
			var blocked:=false
			for id in units:
				if not units[id].visible:continue
				var xy:=cam.unproject_position(units[id].global_position)
				if absf(xy.x-low.x)<1700/distance and xy.y>top.y-500/distance and xy.y<low.y:
					blocked=true
					break
			n.scale.y=lerpf(n.scale.y,.19 if blocked else 1.,w)
	hud.queue_redraw()

func pace()->float:return SPEED[rate]
func dt()->float:return (1./30 if review else minf(.05,get_process_delta_time()))*pace()
func unit()->Dictionary:return state.units[state.selected]
func board_pos(p)->Vector2:return cam.unproject_position(yard.to_global(yard.point(p)))
func reset_view():
	goal=Vector3.ZERO
	desired=55
	target_angle=angle+wrapf(.48-angle,-PI,PI)

func poly(x:int,y:int)->PackedVector2Array:
	var v:=PackedVector2Array()
	var p:=yard.cell(x,y)
	for d in [Vector3(-1,0,-1),Vector3(1,0,-1),Vector3(1,0,1),Vector3(-1,0,1)]:
		v.append(cam.unproject_position(p+d*1.125))
	return v

func pick(cursor:Vector2)->Vector2i:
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
	for y in 12:
		for x in 16:
			if Geometry2D.is_point_in_polygon(cursor,poly(x,y)):return Vector2i(x,y)
	return result

func action_at(tile:Vector2i)->Dictionary:
	for p in packet.menu.get("attack" if mode=="move" else mode,[]):
		if p.x==tile.x and p.y==tile.y and p.has("cmd"):return p
	return {}

func click_cell(tile:Vector2i):
	if busy or dialog!="" or state.outcome or tile.x<0:return
	var target:=action_at(tile)
	if not target.is_empty():
		if aim.get("cmd",{})==target.cmd:confirm_aim()
		else:aim=target
		return
	for u in state.units.values():
		if u.hp<=0 or tile!=Vector2i(u.x,u.y) or u.team!="ally":continue
		if u.id!=state.selected and not u.acted:submit({"op":"select","id":u.id})
		elif u.id==state.selected and state.pending==u.id and aim.is_empty() and mode=="move":submit({"op":"act","cmd":{"type":"wait"}})
		else:clear_aim()
		return
	if mode=="move":
		for p in packet.menu.get("moves",[]):
			if tile==Vector2i(p.x,p.y):
				submit({"op":"move","steps":p.steps})
				return
	if not aim.is_empty():clear_aim()

func clear_aim():
	mode="move"
	aim={}
	status=""

func command(key:String):
	if key=="speed":rate=(rate+1)%SPEED.size();sound.speed=pace();return
	if key=="skip":skip=true;return
	if busy:return
	if key=="close":dialog="";return
	if key=="end" or key=="reset":dialog=key;return
	if key.begins_with("reset/"):
		reset_view()
		submit({"op":"reset","mode":key.get_slice("/",1)})
		return
	if key=="friendly":submit({"op":"act","cmd":aim.cmd});return
	if key=="confirm":submit({"op":"end"});return
	if key=="back":
		if dialog!="":dialog=""
		elif not aim.is_empty() or mode!="move":clear_aim()
		elif state.pending!="":submit({"op":"undo"})
		return
	if dialog!="":return
	if key=="camera":reset_view()
	if key=="zoom_in" or key=="zoom_out":
		desired=clampf(desired*(.8 if key=="zoom_in" else 1.25),MIN_DISTANCE,MAX_DISTANCE)
		return
	if key=="left":target_angle-=PI/4
	if key=="right":target_angle+=PI/4
	if key=="fx":cinematic=not cinematic
	if key=="mute":sound.muted=not sound.muted;sound.stop_all()
	if key.begins_with("pick/"):
		var id:=key.get_slice("/",1)
		if state.units[id].acted or state.units[id].hp<=0:return
		if id!=state.selected:submit({"op":"select","id":id})
		else:goal=yard.point(unit())*Vector3(1,0,1);desired=27
	if packet.menu.is_empty():return
	if key in ["attack","beam","salvo"]:
		mode="move" if mode==key else key
		aim={}
	if key in ["wait","shield"]:submit({"op":"act","cmd":{"type":key}})
	if key=="fire" and aim.has("cmd"):confirm_aim()

# Touch commits on release only. A second contact cancels the whole tap.
var contacts:Dictionary={}
var tap_origin:=Vector2.ZERO
var can_tap:=false
var pinch_span:=0.0
var pinch_distance:=0.0
var pinch_anchor:=Vector3.ZERO

func clear_touch():
	contacts.clear()
	can_tap=false
	pinch_span=0.

func ground_offset(cursor:Vector2,zoom:float)->Vector3:
	# Offset from the camera focus to the point below the fingers on the ground.
	var eye:=cam.basis.z*zoom-cam.basis.y*camera_lift(zoom)
	var ray:=cam.project_ray_normal(cursor)
	return (eye-ray*eye.y/minf(-.01,ray.y))*Vector3(1,0,1)

func touch_input(e):
	if e is InputEventScreenTouch:
		if e.canceled:
			clear_touch()
			return
		if not e.pressed:
			if not contacts.has(e.index):return
			contacts.erase(e.index)
			var commit:bool=can_tap and contacts.is_empty() and e.position.distance_to(tap_origin)<22
			can_tap=false
			pinch_span=0.
			if commit:activate_at(e.position)
			return
		contacts[e.index]=e.position
		can_tap=contacts.size()==1
		tap_origin=e.position
		pinch_span=0.
	elif contacts.has(e.index):
		contacts[e.index]=e.position
		if e.position.distance_to(tap_origin)>=22:can_tap=false
	if contacts.size()!=2 or busy or dialog!="":return
	var points:=contacts.values()
	var a:Vector2=points[0]
	var b:Vector2=points[1]
	var center:=(a+b)*.5
	var span:=maxf(20.,a.distance_to(b))
	if pinch_span==0.:
		pinch_span=span
		pinch_distance=distance
		pinch_anchor=focus+ground_offset(center,distance)
	else:
		desired=clampf(pinch_distance*pinch_span/span,MIN_DISTANCE,MAX_DISTANCE)
		goal=pinch_anchor-ground_offset(center,desired)

func activate_at(pos:Vector2):
	for key in hud.hits:
		if hud.hits[key].has_point(pos):command(key);return
	if not busy:click_cell(pick(pos))

func _input(e):
	if web and (e is InputEventScreenTouch or e is InputEventScreenDrag):
		touch_input(e)
		return
	if e is InputEventKey and e.pressed and not e.echo:
		var keys={KEY_Q:"left",KEY_E:"right",KEY_ESCAPE:"back",KEY_R:"reset",KEY_C:"camera",KEY_M:"mute",KEY_TAB:"speed",KEY_V:"fx",KEY_ENTER:"fire",KEY_SPACE:"skip" if busy else "wait"}
		if e.keycode==KEY_F:
			DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN if DisplayServer.window_get_mode()==DisplayServer.WINDOW_MODE_WINDOWED else DisplayServer.WINDOW_MODE_WINDOWED)
		if keys.has(e.keycode):command(keys[e.keycode])
	if e is InputEventMouseMotion and not busy and dialog=="":
		if e.button_mask&MOUSE_BUTTON_MASK_RIGHT:
			drag_distance+=e.relative.length()
			drag+=e.relative.x
			if absf(drag)>49:target_angle+=sign(drag)*PI/4;drag=0
		elif e.button_mask&MOUSE_BUTTON_MASK_MIDDLE:
			goal-=Vector3(e.relative.x,0,e.relative.y*1.5).rotated(Vector3.UP,angle)*distance*.00072
		else:hovered=pick(e.position)
	if e is InputEventMouseButton and not e.pressed and e.button_index==MOUSE_BUTTON_RIGHT and drag_distance<5:command("back")
	if e is InputEventMouseButton and e.pressed:
		if e.button_index==MOUSE_BUTTON_LEFT:
			activate_at(e.position)
			return
		if busy:return
		if e.button_index==MOUSE_BUTTON_RIGHT:drag=0;drag_distance=0
		if e.button_index in [MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN]:
			var before:=desired
			desired=clampf(desired*(.86 if e.button_index==MOUSE_BUTTON_WHEEL_UP else 1.163),MIN_DISTANCE,MAX_DISTANCE)
			var tile:=pick(e.position)
			if tile.x>=0:goal=goal.lerp(yard.cell(tile.x,tile.y)*Vector3(1,0,1),1-desired/before)

# Local Node worker receives a copy of the state, never the live save slot.
func request(exe:String,source:String,base:String):
	var output:=[]
	var code:=OS.execute(exe,[source,base+".in",base+".out"],output,true,false)
	if code!=0:push_error(str(output));return {}
	var data=JSON.parse_string(FileAccess.get_file_as_string(base+".out"))
	return data if data is Dictionary else {}

func submit(cmd:Dictionary):
	if busy:return
	busy=true
	skip=false
	dialog=""
	clear_aim()
	var payload:=JSON.stringify({"raw":packet.raw,"command":cmd},"",false)
	var result:Dictionary={}
	if web:
		var browser=JavaScriptBridge.get_interface("window")
		if browser and browser.aegisDispatch!=null:
			var response=JSON.parse_string(browser.aegisDispatch(payload))
			if response is Dictionary:result=response
	else:
		var file:=FileAccess.open(directory+".in",FileAccess.WRITE)
		file.store_string(payload)
		file.close()
		background.start(request.bind(fight.catalog.node,ProjectSettings.globalize_path("res://").trim_suffix("/").get_base_dir()+"/engine.mjs",directory))
		while background.is_alive():await get_tree().process_frame
		result=background.wait_to_finish()
		for ext in [".in",".out"]:
			if FileAccess.file_exists(directory+ext):DirAccess.remove_absolute(directory+ext)
	if result.is_empty():
		status="판정 오류  ·  페이지를 새로고침하세요" if web else "판정 오류  ·  Node.js 실행 환경을 확인하세요"
		busy=false
		return
	var previous:String=state.selected
	if not review:
		var save:=FileAccess.open(SAVE+".tmp",FileAccess.WRITE)
		if save:
			save.store_string(JSON.stringify({"schema":1,"raw":result.raw},"",false))
			save.close()
			if DirAccess.rename_absolute(ProjectSettings.globalize_path(SAVE+".tmp"),ProjectSettings.globalize_path(SAVE))!=OK:status="저장 실패"
		else:status="저장 실패"
	for frame in result.frames:
		if skip:break
		state=frame.before
		sync_field()
		active=frame
		if frame.has("fight") and cinematic:await closeup(frame)
		else:await tactical(frame)
		active={}
		state=frame.after
		sync_field()
	packet=result
	state=result.state
	sync_field()
	sound.stop_all()
	busy=false
	if state.selected!=previous and not state.outcome and desired<44:
		goal=yard.point(unit())*Vector3(1,0,1)
	if packet.menu.is_empty() and not state.outcome:dialog="end"
	if state.outcome:dialog="result"
	print("V6 ",cmd.op," turn=",int(state.turn)," selected=",state.selected," frames=",result.frames.size()," skip=",skip)

func _exit_tree():
	if background and background.is_started():background.wait_to_finish()
	sound.stop_all()
	for voice in sound.voices:voice.stream=null

func tactical(frame:Dictionary):
	var e:Dictionary=frame.event
	var actor:Node3D=units[e.id]
	var body=rigs[e.id]
	var moving:bool=e.kind in ["move","jump"]
	var duration:float=.59 if e.kind!="shield" else .44
	if moving:duration=.19+.14*(e.path.size()-1)+(.16 if e.kind=="jump" else 0.)
	elif e.kind in ["beam","salvo"]:duration=1.02
	elif e.kind in ["bash","melee"]:duration=.82
	move_key=e.id
	var start:=actor.position
	var goal_pos:=yard.point(e.get("to",state.units[e.id]))+Vector3.UP*.31
	if e.kind=="beam" and not e.cells.is_empty():goal_pos=yard.point(e.cells.back())+Vector3.UP*.31
	var elapsed:=0.
	var struck:=false
	progress=0
	sound.extra("jet0" if moving else "weapon1",-10)
	if desired<40:goal=(start+goal_pos)*Vector3(.5,0,.5)
	while elapsed<duration and not skip:
		elapsed+=dt()
		progress=minf(elapsed/duration,1.)
		var t:=progress
		body.hover(clock)
		if moving:
			var q:float=smoothstep(0.,1.,t)*(e.path.size()-1)
			var i:=mini(int(q),e.path.size()-2)
			var a:=yard.point(e.path[i])
			var b:=yard.point(e.path[i+1])
			var arc:=sin(t*PI)
			actor.position=a.lerp(b,q-i)+Vector3.UP*(.31+arc*(1.8 if e.kind=="jump" else .38))
			actor.rotation.y=lerp_angle(actor.rotation.y,atan2(b.x-a.x,b.z-a.z),minf(1.,dt()*21))
			if body is Rig:body.seek("boost",t)
			else:body.flight(arc)
			actor.rotation.x=.24*arc-.14*sin(2*PI*t)*arc
		else:
			var delta:=goal_pos-start
			if delta.length()>.1:actor.rotation.y=atan2(delta.x,delta.z)
			if e.kind in ["melee","bash"]:
				actor.position=start+delta*.49*sin(PI*t)
				actor.rotation.x=.34*sin(PI*t)
			if e.kind=="shield" and body is Rig:body.seek("block",.49*smoothstep(0,.51,t))
			if body is Standard:body.fire(e.kind,t)
			if t>.45 and not struck:
				struck=true
				sound.extra("impact0",-6)
			if struck:
				for change in frame.changes:
					var u:Dictionary=state.units[change.id]
					var v:Dictionary=frame.after.units[change.id]
					var p:=clampf((t-.45)/.55,0,1)
					var hit:Node3D=units[u.id]
					hit.position=yard.point(u).lerp(yard.point(v),smoothstep(0,1,p))+Vector3.UP*.31
					hit.position+=(hit.position-start).normalized()*.23*sin(PI*p)
					hit.rotation.x=-.32*sin(PI*p)
					rigs[u.id].defend(p*.65,[{"time":0.,"pose":"thrust","power":.84}])
					if v.hp<=0:hit.scale=Vector3.ONE*maxf(.001,1.-smoothstep(.61,1.,p))
		await get_tree().process_frame
	move_key=""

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
	fight.home=Vector3(1.125,.31,0)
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
			hit.position=yard.point(state.units[third])+Vector3.UP*.31+(q-p).normalized()*(.35*recoil-.52)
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
	if back:dest[1].origin=yard.to_global(yard.point(plan.after)+Vector3.UP*.31)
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
				node.position=yard.point(state.units[id])+Vector3.UP*.31-yard.basis.inverse()*Vector3.RIGHT*(.52*k)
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
	if aim.changes.any(func(c):return state.units[c.id].team=="ally" and c.id!=state.selected):
		dialog="friendly"
	else:submit({"op":"act","cmd":aim.cmd})

func restore(last)->bool:
	if not last is Dictionary or last.get("schema")!=1 or not last.get("raw") is Dictionary:return false
	var data:Dictionary=last.raw
	return data.get("version")==packet.raw.version and data.get("mapId")=="factory" and data.get("units") is Dictionary and data.units.keys().size()==packet.raw.units.size() and data.units.has(data.get("selected"))
