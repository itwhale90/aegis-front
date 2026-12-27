extends RefCounted
# Visual clock only. Positions, targets and outcomes come from the JS command.
var g
var running:=false
var kind:=""
var age:=0.
var impacts:Array=[]
var start:Vector3
var dir:Vector3
var dash:=0.
var actor:Node3D
var marks:Array=[]
var sparks:Array=[]
var tint:=Color("81eaff")
var amber:=Color("ffba4b")
var main_camera:Transform3D
var hero_guard:=false
var brake_time:=0.

func handles(id:String)->bool:
	return id in ["charge","convoy","volley","wait","spawn"]

func play(frame:Dictionary):
	var e:Dictionary=frame.event
	kind=e.kind
	if kind=="wait":return
	running=true
	age=0.
	main_camera=g.cam.transform
	match kind:
		"charge":
			var victims:Array=[]
			for id in e.targets:victims.append(g.units[id])
			await lance(g.yard.point(e.to)+Vector3.UP*.31,victims,false)
		"convoy":await convoy(e)
		"volley":await volley(e)
		"spawn":await drop(e)
	end()

var lowered:={}

# Keep the near side of the shot clear without moving any gameplay tile.
func clear_lane(target:Vector3):
	var eye:Vector3=g.cam.position
	for block in g.yard.blocks:
		var base:Vector3=g.yard.blocks[block]
		var nearest:=Geometry3D.get_closest_point_to_segment(base+Vector3.UP*1.35,target,eye)
		if nearest.y<3.4 and Vector2(base.x-nearest.x,base.z-nearest.z).length()<1.65:
			if not lowered.has(block):lowered[block]=block.scale.y
			block.scale.y=.04

func end():
	for block in lowered:block.scale.y=lowered[block]
	lowered.clear()
	running=false
	if g.skip:g.story.talk.clear_radio()
	g.cam.transform=main_camera
	g.cam.h_offset=0.
	g.cam.v_offset=0.
	sparks.clear()
	marks.clear()
	impacts.clear()
	kind=""
	actor=null
	hero_guard=false

func entrance():
	running=true
	main_camera=g.cam.transform
	kind="entry"
	age=0.
	await preload("res://story/return_film.gd").new().play(self)
	end()
	g.sync_field()

func lance(goal:Vector3,victims:Array,entry:bool):
	actor=g.units.R
	start=actor.position
	dir=start.direction_to(goal)
	var length:=start.distance_to(goal)
	var axis:=dir.cross(Vector3.UP)
	var body=g.rigs.R
	var yaw:=atan2(dir.x,dir.z)
	var old:=actor.rotation.y
	var feature:bool=entry or (g.cinematic and g.story.hero_shot)
	var intro:=1.35 if entry else .51 if feature else .24
	var run:=.09*length/2.25
	var finish:=intro+run
	brake_time=finish
	var total:=finish+(2.6 if entry else .84 if feature else .48)
	var base:Transform3D=g.cam.transform
	var pause:=0.
	var braking:=false
	var fired:=false
	if feature and not entry and g.state.turn==1:g.story.talk.cutin("charge")
	for n in victims:
		var pos:Vector3=n.position
		marks.append({"node":n,"place":pos,"at":intro+maxf(.02,(pos.distance_to(start)-.83)/length)*run,"hit":false,"down":false})
	age=0.
	g.sound.extra("jet1",-9,1.2)
	while age<total and not g.skip:
		var dt:float=g.dt()
		if pause>0:pause-=dt
		else:age+=dt
		var coil:=smoothstep(0.,intro,age)
		dash=clampf((age-intro)/run,0,1)
		var brake:=smoothstep(finish,finish+.28,age)
		var relax:=smoothstep(finish+.09,total-.07,age)
		body.hover(g.clock)
		body.blend("coil",coil)
		body.blend("strike",smoothstep(.58,1.,coil))
		body.blend("follow",brake*.68)
		if relax>0:body.seek(body.action.clip,lerpf(.62,1.,relax))
		actor.rotation=Vector3(.13*coil-.28*brake,lerp_angle(old,yaw,coil),-.085*sin(PI*dash))
		actor.rotation.x*=1.-relax
		actor.position=start.lerp(goal,dash)-dir*.25*coil*(1.-dash)+Vector3.UP*.16*sin(PI*dash)
		if not fired and age>=intro:
			fired=true
			g.sound.extra("pass",-5,1.32)
		for m in marks:
			var t:float=age-m.at
			if t<0:continue
			if not m.hit:
				m.hit=true
				g.sound.extra("impact1",-9,1.22-.3*dash)
				if m==marks.back():pause=.06
			var n:Node3D=m.node
			n.rotation.x=-.52*smoothstep(0.,.4,t)
			n.position=m.place+dir*.2*sin(PI*minf(t/.38,1.))
			n.scale=Vector3.ONE*maxf(.001,1.-smoothstep(.21,.49,t))
			if t>.23 and not m.down:
				m.down=true
				g.sound.extra("crash",-13,1.21)
		if age>=finish and not braking:
			braking=true
			g.sound.extra("skid",-10,1.18)
			if entry:g.story.talk.radio("knight")
		if feature:
			var center:Vector3=start.lerp(goal,.54)+Vector3.UP*.78
			var pivot:Vector3=actor.position+Vector3.UP*.75
			var camera:=Transform3D.IDENTITY
			if age<intro*.84:
				camera.origin=start-dir*4.6+axis*2.0+Vector3.UP*2.6
				camera=camera.looking_at(start+dir*2.6+Vector3.UP*.63)
				g.cam.transform=base.interpolate_with(camera,smoothstep(0.,intro*.68,age))
			else:
				var close:=smoothstep(finish-.06,finish+.21,age)
				var distance:=maxf(8.,length*1.22)
				camera.origin=(center+axis*distance+Vector3.UP*3.3).lerp(pivot+axis*4.65+dir*3.4+Vector3.UP*1.52,close)
				camera=camera.looking_at(center.lerp(pivot,close))
				g.cam.transform=camera.interpolate_with(main_camera,smoothstep(finish+(.81 if entry else .28),total,age))
			clear_lane(pivot)
			g.cam.v_offset=sin(age*112)*.046*smoothstep(intro-.01,intro+.04,age)*(1.-smoothstep(finish,finish+.17,age))
		await g.get_tree().process_frame

func drop(e:Dictionary):
	var homes:={}
	for foe in e.wave:homes[foe.id]=g.yard.point(foe)+Vector3.UP*.31
	g.state=g.active.after
	g.sync_field()
	g.sound.extra("jet0",-10,.8)
	var landed:=false
	while age<1.04 and not g.skip:
		age+=g.dt()
		for i in e.wave.size():
			var unit:Node3D=g.units[e.wave[i].id]
			var t:float=age-i*.12
			unit.position=homes[e.wave[i].id]+Vector3.UP*(5.3*(1.-smoothstep(.0,.48,t))-.19*sin(PI*smoothstep(.48,.77,t)))
			unit.rotation.x=.28*sin(PI*smoothstep(.32,.76,t))
		if age>.48 and not landed:
			landed=true
			g.sound.extra("impact0",-12,.82)
		await g.get_tree().process_frame

func convoy(e:Dictionary):
	var count:=0
	for path in e.paths.values():count=maxi(count,path.size()-1)
	if not count:return
	g.sound.extra("jet0",-22,.61)
	var duration:=.31*count+.13
	while age<duration and not g.skip:
		age+=g.dt()
		var f:=smoothstep(0,duration,age)*count
		for id in e.paths:
			var path:Array=e.paths[id]
			if path.size()<2:continue
			var n:Node3D=g.yard.cars[id]
			var step:=mini(floori(f),path.size()-2)
			var p:Vector3=g.yard.point(path[step])
			var q:Vector3=g.yard.point(path[step+1])
			n.rotation.y=lerp_angle(n.rotation.y,atan2(p.x-q.x,p.z-q.z),.55)
			n.position=p.lerp(q,minf(1.,f-step))
		await g.get_tree().process_frame
	if g.skip or e.arrivals.is_empty():return
	var t:=0.
	var sound:=false
	while t<.57 and not g.skip:
		t+=g.dt()
		var f:=smoothstep(0.,.57,t)
		for id in e.arrivals:
			var node:Node3D=g.yard.cars[id]
			node.position=g.yard.point(g.state.cars[id].exit)-node.basis.z*f*1.35
			node.scale=Vector3.ONE*maxf(.001,1.-smoothstep(.54,1.,f))
			if g.state.cars[id].hp==3 and (t<.08 or absf(t-.23)<.05):
				sparks.append(node.position+Vector3.UP*.6-node.basis.z*.69)
		if not sound:
			g.sound.extra("weapon2",-18,1.5)
			sound=true
		await g.get_tree().process_frame
		sparks.clear()
	for id in e.arrivals:g.yard.cars[id].scale=Vector3.ONE

func volley(e:Dictionary):
	for shot in e.shots:
		var id:String=shot.targetId
		var victim:Node3D=g.units[id] if g.units.has(id) else g.yard.cars.get(id)
		var origin:Vector3=g.units[shot.id].position
		impacts.append({"shot":shot,"node":victim,"origin":origin,"pos":victim.position if victim else g.yard.point(shot.to)})
	var hit:=false
	var guard_camera:=main_camera
	hero_guard=g.cinematic and g.story.feature_guard and impacts.size()==1
	if hero_guard:
		var pos:Vector3=impacts[0].pos
		var front:Vector3=(impacts[0].origin-pos).normalized()
		guard_camera.origin=pos+front*3.35-front.cross(Vector3.UP)*6.4+Vector3.UP*2.18
		guard_camera=guard_camera.looking_at(pos+Vector3.UP*.74+front*.8)
		age=-.32
	var duration:=1.29 if hero_guard else .94
	var shot_sound:=false
	while age<duration and not g.skip:
		age+=g.dt()
		if not shot_sound and age>=0:
			g.sound.extra("weapon0",-7,1.15)
			shot_sound=true
		if hero_guard:
			g.cam.transform=main_camera.interpolate_with(guard_camera,smoothstep(-.32,.11,age)*(1.-smoothstep(.75,1.28,age)))
			clear_lane(impacts[0].pos+Vector3.UP*.7)
			g.cam.h_offset=.065*sin(age*101)*sin(PI*smoothstep(.34,.61,age))
		if age>.34 and not hit:
			hit=true
			g.sound.extra("impact2",-5,.87)
		for m in impacts:
			var s:Dictionary=m.shot
			var rig=g.rigs[s.id]
			rig.seek(rig.profile.clips.attack,clampf(age/.82,0.,1.))
			var n:Node3D=m.node
			if not n:continue
			var recoil:=sin(PI*smoothstep(.34,.86,age))
			var ray:Vector3=m.pos-m.origin
			n.position=m.pos+ray.normalized()*recoil*(.09 if not s.damage else .23)
			if s.targetId=="L" and not s.damage:
				n.rotation.y=lerp_angle(n.rotation.y,atan2(-ray.x,-ray.z),.45)
				var body=g.rigs.L
				body.seek(body.profile.guard.clip,body.profile.guard.peak+.09*recoil)
		await g.get_tree().process_frame

func draw(h):
	var cam:Camera3D=g.cam
	if kind in ["entry","charge"] and actor:
		var a:=cam.unproject_position(actor.position+Vector3.UP*.66)
		if dash>0:
			g.director.draw_jets(h,cam,actor,g.rigs.R,dash)
			if dash<1.:
				var b:=cam.unproject_position(actor.position-dir*minf(4.,actor.position.distance_to(start))+Vector3.UP*.66)
				h.draw_line(a,b,Color(tint,.35),19.,true)
				h.draw_line(a,b,tint,5.,true)
		var braking:=age-brake_time
		if braking>=0 and braking<.38:
			var ring:=PackedVector2Array()
			for i in 33:
				var q:Vector3=actor.position-Vector3.UP*.24+Vector3.RIGHT.rotated(Vector3.UP,i*TAU/32)*(.46+braking*5.1)
				ring.append(cam.unproject_position(q))
			h.draw_polyline(ring,Color(tint,.8-2.*braking),3.,true)
		for m in marks:
			var t:float=age-m.at
			if t<0 or t>.7:continue
			var p:=cam.unproject_position(m.place+Vector3.UP*.66)
			g.director.spark(h,p,tint,t/.32,64.)
			g.director.spark(h,p,amber,(t-.21)/.43,86.)
			var flare:=sin(PI*smoothstep(0.,.21,t))
			if flare>0:
				h.draw_line(p-Vector2(44,64)*flare,p+Vector2(44,64)*flare,tint,3.5,true)
				h.draw_line(p-Vector2(-74,27)*flare,p+Vector2(-74,27)*flare,Color.WHITE,2.5,true)
			if t>.19 and t<.53:
				var v:float=(t-.19)/.34
				for j in 9:
					var side:=Vector2.from_angle(j*TAU/9.+.2)
					var base:=p+side*v*70.-Vector2.UP*(v*v*42.-v*34.)
					h.draw_line(base,base+side*(1.-v)*31.,Color(amber,1.-v),5.,true)
	if kind=="spawn":
		for i in g.active.event.wave.size():
			var at:Vector2=g.board_pos(g.active.event.wave[i])
			g.director.spark(h,at,amber,(age-.48-i*.12)*3.,42.)
	if kind=="convoy":
		for point in sparks:h.draw_circle(cam.unproject_position(point),6.,Color.WHITE)
	if kind=="volley":
		for m in impacts:
			var s:Dictionary=m.shot
			var a:=cam.unproject_position(m.origin+Vector3.UP*.73)
			var point:Vector3=m.pos+Vector3.UP*.64
			if hero_guard:point+=point.direction_to(m.origin)*.95
			var b:=cam.unproject_position(point)
			for i in 3:
				var f:=(age-.17-.085*i)/.18
				if f>=0 and f<1:h.draw_line(a.lerp(b,maxf(f-.36,0)),a.lerp(b,f),amber,4.,true)
			var t:=(age-.34)/.60
			if t<0 or t>1:continue
			var c:=tint if not s.damage else amber
			g.director.spark(h,b,c,t,97. if hero_guard else 49.)
			if not s.damage:
				var radius:float=(86. if hero_guard else 37.)+t*10.
				h.draw_arc(b,radius,0,TAU,7,Color(tint,1.-t),4.,true)
				h.draw_arc(b,radius*.71,0,TAU,7,Color(tint,.6*(1.-t)),2.,true)
				if hero_guard:b.y-=70.
			h.panel(b.x-36,b.y-61-t*12,72,29,c)
			h.center(b.x-36,b.y-40-t*12,72,"실드 −2" if s.get("shieldLoss",0) else "차단" if not s.damage else "−2",c,18)
