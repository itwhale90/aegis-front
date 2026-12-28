extends Node3D
# A presentation scene receives an immutable before/after pair. It never rolls damage.
const Rig=preload("res://v5/rig.gd")
const FX=preload("res://v5/combat_fx.gd")
var catalog:Dictionary=JSON.parse_string(FileAccess.get_file_as_string("res://catalog.json"))
var cam:=Camera3D.new()
var lamp:=OmniLight3D.new()
var actors:Array[Node3D]=[]
var rigs:Array=[]
var models:Dictionary={}
var fx:=FX.new()
var debris:=preload("res://v5/impact.gd").new()
var aerial:bool
var passing:bool
var braking:bool
var landing:=0.0
var push:=0.0
var mass:=1.0
var planted:=0.0
var landing_point:=Vector3.ZERO
var strike_color:Color

var plan:Dictionary
var move:Dictionary
var marks:Array
var motion:Dictionary={}
var anchors:Array[Vector3]=[]
var origin:=Vector3(-3.25,.31,0)
var home:=Vector3(1.55,.31,0)
var shock:=0.0
var wide:=false
var effects:=true
var drift:=0.0
var target_now:Vector3
var pre_error:=0.0
var show_sockets:bool="--sockets" in OS.get_cmdline_user_args()
var guides:ImmediateMesh
var trails:Dictionary={}

func _ready():
	add_child(preload("res://v5/deck.gd").new())
	add_child(cam)
	cam.current=true
	cam.near=.05
	cam.fov=34
	add_child(lamp)
	lamp.omni_range=2.3
	lamp.light_energy=0
	fx.cam=cam
	add_child(fx)
	add_child(debris)
	for key in catalog.models:
		models[key]=load(catalog.models[key].file)

# All durations and contact times belong to the shared action. The pause
# after each contact is a local playback preference, never a change to damage.
func select_action(data:Dictionary):
	plan=data
	motion=catalog.models[plan.attacker].get("motion",{})
	move=catalog.actions[plan.action]
	var stop:float=motion.get("hitStop",1.)
	if stop!=1.:
		move=move.duplicate(true)
		for hit in move.hits:hit.stop*=stop
	marks=move.hits

func configure(data:Dictionary):
	clear_effects()
	for n in actors:
		remove_child(n)
		n.queue_free()
	actors.clear()
	rigs.clear()
	anchors.clear()
	select_action(data)
	aerial=move.motion=="air" and not plan.guard
	passing=move.motion=="pass" and not plan.guard
	braking=not plan.guard and not plan.event.has("anchored") and move.motion in ["pass","skid"]
	push=1.4*(plan.cellAfter[0]-plan.cellBefore[0])
	mass=catalog.models[plan.defender].weight
	landing=move.hits.back().time+move.get("landing",0.0)
	for key in [plan.attacker,plan.defender]:
		var profile:Dictionary=catalog.models[key]
		var root:=Node3D.new()
		var model:Node3D=models[key].instantiate()
		root.add_child(model)
		add_child(root)
		model.scale=Vector3.ONE*profile.scale
		var player:AnimationPlayer=model.find_children("*","AnimationPlayer",true,false)[0]
		player.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
		actors.append(root)
		rigs.append(Rig.new(root,player,profile,catalog.actions[profile.action]))
	rigs[1].guarding=plan.guard
	fx.gold=Color(rigs[0].profile.color)
	fx.blue=Color(rigs[0].profile.jet)
	if plan.guard:fx.gold=Color("4dbdda")
	strike_color=fx.gold
	# Compute at the exact pose, including recoil from earlier beats. Interpolate
	# between these root positions instead of snapping the root to each claw.
	for h in marks:
		base_pose(h.time)
		var reach:=centroid(rigs[0].tips(h))-actors[0].position
		anchors.append(rigs[1].target(h)-reach)
	pose(0)

func centroid(points:Array[Vector3])->Vector3:
	var v:=Vector3.ZERO
	for p in points:v+=p
	return v/points.size()

func clear_effects():
	fx.clear()
	trails.clear()
	if guides:guides.clear_surfaces()
	debris.visible=false
	shock=0
	fx.gold=strike_color
	lamp.light_energy=0

func pulse(t:float,a:float,b:float,c:float,d:float)->float:
	return smoothstep(a,b,t)*(1-smoothstep(c,d,t))

func base_pose(t:float):
	for i in 2:
		var n:=actors[i]
		n.position=origin if i==0 else home
		n.rotation=Vector3(0,PI*.5 if i==0 else -PI*.5,0)
		rigs[i].hover(t+i*.7)
	rigs[0].attack(t)
	rigs[1].defend(t,marks)
	if marks.back().limb=="both":
		var distance:=absf(rigs[1].target({"limb":"L"}).z-rigs[1].target({"limb":"R"}).z)*.5 if plan.guard else float(rigs[1].profile.span)
		var offset:=Vector3.ZERO
		if plan.guard:
			offset=(rigs[1].target({"limb":"L"})-rigs[1].target({"limb":"R"}))*.5
			offset.z=0
		rigs[0].close_claws(marks.back(),distance,t-marks.back().time,offset)
	var victim:=actors[1]
	var age:float=t-marks.back().time
	var force:=1.0/sqrt(mass)
	for h in marks:
		var u:float=t-h.time
		var kick:float=pulse(u,0,.13,.16,.53)*h.power
		if plan.guard:
			victim.rotation.z-=.08*kick
			victim.position.x+=.085*kick
		else:
			victim.rotation.z-=.19*kick*force
			victim.rotation.y+=.16*kick*force
			if not braking and not aerial:
				victim.position+=Vector3(.24,.105,-.055)*kick*force
	planted=0
	if aerial:
		var rise:float=t-marks[1].time
		var lift:=clampf(rise/(marks[2].time-marks[1].time),0,1)
		var fall:=clampf(age/move.landing,0,1)
		var height:=2.52*(1-(1-lift)*(1-lift)-fall*fall)
		victim.position.y+=height
		victim.position.x+=(.26*smoothstep(0,.35,t-marks[0].time)+.57*smoothstep(0,.8,rise)+.26*fall)*(1-smoothstep(.85,1.76,age))
		victim.rotation.z-=.55*pulse(rise,0,.39,.62,1.05)
		victim.rotation.z+=.49*pulse(age,0,.17,.21,.46)
		planted=pulse(age,.16,move.landing,.59,1.18)
	elif braking:
		var travel:=clampf(age/(1.18+.18*mass),0,1)
		# Only a real push changes the final cell. Other recoil returns to home.
		victim.position.x+=push*(1-pow(1-travel,2.3))
		victim.position.x+=(.6 if push else 1.36)*force*(1-pow(1-travel,2.6))*(1-smoothstep(1.02,2.0,age))
		victim.position.y+=.21*force*pulse(age,0,.10,.115,.34)
		planted=pulse(age,.13,.315,.89,1.27)
	if planted>0:
		rigs[1].brace(planted,aerial)
		var left:Vector3=rigs[1].foot(0)
		var right:Vector3=rigs[1].foot(1)
		var base:=minf(left.y,right.y)
		victim.position.y+=(.021-base)*planted
		for i in 2:
			var hip:Node3D=rigs[1].joints["hipL" if i==0 else "hipR"]
			hip.global_position.y-=(left.y-base if i==0 else right.y-base)*planted
		if aerial:
			victim.position.y+=.11*pulse(t-landing,0,.075,.081,.2)
			landing_point=Vector3(home.x+1.09,.045,home.z)
		rigs[1].lift_weapon()

func nearest(t:float)->int:
	var k:=0
	for i in range(1,marks.size()):
		if t>(marks[i].time+marks[i-1].time)*.5:k=i
	return k

func path_point(t:float)->Vector3:
	var enter:float=t-marks[0].time
	var leave:float=t-marks.back().time
	var goal:=anchors[0]
	var p:=origin+Vector3(-.34,-.10,.06)*pulse(enter,-1.03,-.77,-.69,-.21)
	var u:=clampf((enter+.69)/.69,0,1)
	# Redistribute speed within the approach, keeping both endpoints fixed.
	u+=(float(motion.get("approach",1.))-1.)*u*(1.-u)
	var approach:=u*u*(2.1-1.1*u)
	p=p.lerp(goal,approach)
	p.y+=.23*sin(PI*approach)
	p.z+=.15*sin(PI*approach)
	if marks.size()>1:
		var second:float=t-marks[1].time
		p=p.lerp(anchors[1],smoothstep(.035,.52,enter))
		var pursuit:=smoothstep(.14,.97,second)
		p=p.lerp(anchors[2],pursuit)
		p.y+=(.59 if aerial else .36)*pulse(leave,-.79,-.3,-.25,0)
	if leave<=0:return p
	if passing:
		# Arc behind the target on both legs, keeping clear while crossing X.
		var far:=home+Vector3(2.97,.34,-.65)
		p=p.lerp(far,1-pow(1-clampf(leave/.91,0,1),1.76))
		p.z-=1.61*pulse(leave,0,.21,.52,.93)
		p.y+=.71*pulse(leave,0,.19,.41,.88)
		var back:=smoothstep(.91,2.03,leave)
		p=p.lerp(origin,back)
		p.z-=1.62*pulse(leave,.78,1.13,1.58,1.97)
		p.y+=.25*sin(PI*back)
	else:
		var retreat:=smoothstep(.46 if aerial else .22,1.68 if aerial else 1.48,leave)
		if aerial:
			p.y=lerpf(p.y,.48,smoothstep(.07,.79,leave))
			p.x-=.54*smoothstep(.03,.69,leave)
		if braking:p.x+=.55*smoothstep(0,.37,leave)
		if plan.guard:p.x-=.36*smoothstep(0,.23,leave)
		p=p.lerp(origin,retreat)
		p.y+=.31*sin(PI*retreat)
		p.z-=.23*sin(PI*retreat)
	return p

func pose(t:float):
	base_pose(t)
	var h:Dictionary=marks[nearest(t)]
	var u:float=t-h.time
	var a:=actors[0]
	var last:float=t-marks.back().time
	var idle:=1-smoothstep(.0,.45,t)+smoothstep(move.duration-.66,move.duration-.15,t)
	a.rotate_y(-.46*idle)
	actors[1].rotate_y(.41*idle)
	a.position=path_point(t)
	if passing:
		a.rotate_y(-PI*smoothstep(.53,1.05,last)-PI*smoothstep(1.55,2.1,last))
		# Keep the boots aligned while sliding. Track the fly-by with the torso.
		var turn:=pulse(last,.32,.81,1.02,1.64)
		rigs[1].bend("neck",0,-.47*turn)
		rigs[1].bend("waist",0,-.26*turn)
	target_now=rigs[1].target(h)
	var diff:=target_now-centroid(rigs[0].tips(h))
	pre_error=diff.length()
	var w:=1-smoothstep(.002,.054,absf(u))
	a.position+=diff.limit_length(.075)*w
	drift=diff.limit_length(.075).length()*w
	compose(t)
	if show_sockets:draw_sockets(t)

func guide(a:Vector3,b:Vector3,color:Color):
	guides.surface_set_color(color)
	guides.surface_add_vertex(a)
	guides.surface_add_vertex(b)

func cross_at(p:Vector3,color:Color,r:=.035):
	for axis in [Vector3.RIGHT,Vector3.UP,Vector3.BACK]:
		guide(p-axis*r,p+axis*r,color)

# Enabled by --sockets in both the studio and the battlefield close-up.
func draw_sockets(t:float):
	if not guides:
		guides=ImmediateMesh.new()
		var lines:=MeshInstance3D.new()
		var material:=StandardMaterial3D.new()
		material.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
		material.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
		material.vertex_color_use_as_albedo=true
		material.no_depth_test=true
		material.render_priority=100
		lines.mesh=guides
		lines.material_override=material
		lines.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(lines)
	guides.clear_surfaces()
	guides.surface_begin(Mesh.PRIMITIVE_LINES)
	for body in rigs:
		if not body.has_method("socket_snapshot"):continue
		var points:Dictionary=body.socket_snapshot()
		var width:Vector3=body.torso.global_basis.x.normalized()*float(body.profile.span)
		guide(points.chest-width,points.chest+width,Color.ORANGE)
		cross_at(points.chest,Color.ORANGE,.055)
		for p in points.feet:cross_at(p,Color.GREEN)
		for jet in points.jets:
			cross_at(jet.point,Color.CYAN)
			guide(jet.point,jet.point+jet.axis*.22,Color.CYAN)
		for shield in points.planes:
			var a:Vector3=shield.half_width
			var b:Vector3=shield.half_height
			for d in [-1,1]:
				guide(shield.center+d*a-b,shield.center+d*a+b,Color.CYAN)
				guide(shield.center+d*b-a,shield.center+d*b+a,Color.CYAN)
			guide(shield.center,shield.center+shield.normal*.2,Color.CYAN)
		for point in points.tips:
			cross_at(point.point,Color.YELLOW)
			guide(point.root,point.point,Color.YELLOW)
			if body!=rigs[0]:continue
			var trail:Array=trails.get_or_add(point.node,[])
			if trail.size() and t<trail.back()[0]:trail.clear()
			if trail.is_empty() or t>trail.back()[0]:trail.append([t,point.point])
			while t-trail.front()[0]>.25:trail.pop_front()
			for i in range(1,trail.size()):guide(trail[i-1][1],trail[i][1],Color.YELLOW)
	guides.surface_end()

func compose(t:float):
	var last:float=t-marks.back().time
	var zoom:=pulse(t,marks[0].time-.79,marks[0].time-.035,marks.back().time+.22,move.duration-.23)
	var a:=actors[0].position
	var b:=actors[1].position
	var focus:Vector3=(a+b)*.5+Vector3.UP*.8
	var span:=absf(a.x-b.x)
	var yaw:float=(move.guardAngle if plan.guard else move.angle)*zoom+.12*sin(t*2.38)
	var height:=lerpf(2.72,1.06,zoom)
	var dist:float=move.camera*1.158+maxf(0,span-1.91)*1.04+absf(a.y-b.y)*1.37
	if aerial:
		dist+=.99*pulse(last,-.91,-.42,.49,.88)
		height-=.78*pulse(last,-.88,-.31,.05,.47)
		yaw-=.39*pulse(last,-.93,-.33,.19,.82)
	if passing:
		height+=2.78*pulse(last,-.04,.26,.49,1.18)
		yaw-=.52*pulse(last,-.05,.23,.46,.93)
		dist+=absf(a.z-b.z)*.74
	if braking:
		# Hold the camera closer to the braking unit as its feet plant.
		var brake:=pulse(last,.17,.51,.78,1.31)
		focus.x+=.29*brake
		height-=.45*brake
	if wide:
		focus=Vector3(.48,2.04 if aerial else 1.17,0)
		yaw=0
		height=3.2
		dist=13.3 if aerial else 11.9
	cam.position=focus+Vector3(sin(yaw)*dist,height,cos(yaw)*dist)
	cam.look_at(focus)
	if not wide:
		var shake:float=shock*float(motion.get("cameraShake",1.))
		cam.rotate_object_local(Vector3.BACK,.024*zoom+.01*shake*sin(fx.time*110))
		cam.position+=cam.basis.x*.059*shake+Vector3.UP*.034*shake*cos(114*fx.time)

func impact(h:Dictionary):
	if not effects:return
	shock=h.power*(.72 if plan.guard else 1.0)
	var p:Array[Vector3]=rigs[0].tips(h)
	for pt in p:
		fx.burst(pt,Vector3(1,.63 if h.pose=="rise" else (-.88 if h.pose=="slam" else .09),.17).normalized(),h.power/sqrt(p.size()))
	lamp.position=centroid(p)+Vector3.BACK*.23
	lamp.light_color=fx.gold

func crash():
	if not effects:return
	shock=1.32
	fx.gold=Color("ff9d46")
	fx.burst(landing_point,Vector3.UP,1.12)
	lamp.position=landing_point+Vector3.UP*.32
	lamp.light_color=fx.gold

func update_fx(t:float,dt:float):
	shock*=exp(-dt*13)
	lamp.light_energy=shock*1.61
	if not effects:return
	var first:float=t-marks[0].time
	var last:float=t-marks.back().time
	var exhaust:=pulse(first,-.72,-.41,-.08,.16)
	if not passing:exhaust=maxf(exhaust,.58*pulse(last,.48,.68,1.18,1.51))
	if aerial:
		exhaust=maxf(exhaust,pulse(last,-.92,-.61,-.29,-.06))
		debris.position=landing_point
		debris.show_at(t-landing)
	if passing:exhaust=maxf(exhaust,maxf(pulse(last,.0,.12,.51,.84),pulse(last,.87,1.17,1.61,1.88)))
	fx.exhaust(rigs[0].ports,exhaust*float(motion.get("jetPower",1.)))
	if braking and planted>.99 and last<.91:
		for k in 2:fx.grind(k,rigs[1].foot(k),1-last/.99,dt)
	var h:Dictionary=marks[nearest(t)]
	var u:float=t-h.time
	if u>-.18 and u<.12 and h.pose!="bash":
		var points:Array[Vector3]=rigs[0].tips(h,true)
		for i in points.size():fx.trace(i+fx.jet_slots,points[i])
	fx.draw_frame(dt)
