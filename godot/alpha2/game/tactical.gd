extends RefCounted
# Event player for tactical attacks. The combat engine owns every change in HP and tile.
const Standard=preload("res://standard.gd")
const Rig=preload("res://v5/rig.gd")
const SwordRig=preload("res://sword_rig.gd")
const TacticalRig=preload("res://tactical_rig.gd")
const Roller=preload("res://roller_rig.gd")
const AirRoute=preload("res://air_route.gd")
var air:AirRoute
const BladeSound=preload("res://blade_sound.gd")
const BeamFx=preload("res://beam_fx.gd")
const GOLD=Color("ffbd54")
const ICE=Color("59ecff")
const VIOLET=Color("ad87ff")
const WHITE=Color("fff9e8")
const SHOTS=[.19,.28,.37,.46,.55]
const TIMING={
	"burst":[.84,.25], "sniper":[1.14,.55], "shot":[.68,.36],
	"melee":[.86,.44], "bash":[.94,.43], "shield":[.65,.32],
	"beam":[1.12,.37], "salvo":[1.25,.56]
}
var hits:Dictionary={}
var style:=""
var target:=Vector3.ZERO
var contact:=.45
var push_in:=0.
var shake:=Vector2.ZERO
var projectile_starts:Array[Vector3]=[]
const FX_MODES=["legacy","original","pixel","hybrid","plus"]
const FX_LIFE={"cannon":.4,"shield":.5,"rifle":.105,"blades":.235}
var fx_index:=0
var sheets:Dictionary={}
var clip_seconds:=1.

var compact_fx:=OS.has_feature("web") or OS.has_feature("mobile")

func set_eco(light:bool):
	var compact:bool=light or OS.has_feature("web") or OS.has_feature("mobile")
	if compact==compact_fx:return
	compact_fx=compact
	if enhanced():choose_fx(fx_index)

func _init():
	var mode:="plus"
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--vfx="):mode=arg.trim_prefix("--vfx=")
	choose_fx(FX_MODES.find(mode))

const PLUS_LIFE={"cannon":.33,"shield":.43,"rifle":.105,"blades":.21,"beam":.28,"sniper":.19,"missile":.28,"impact":.19,"smoke":.42,"blast":.58,"dust":.26,"jet":.22}
func enhanced()->bool:
	return fx_index==4

func choose_fx(index:int):
	sheets.clear()
	fx_index=0
	if index<=0:return
	for key in (PLUS_LIFE if index==4 else FX_LIFE):
		var compact:bool=index==4 and compact_fx and key in ["cannon","shield","blades","beam","sniper","missile","blast"]
		var path:="res://art/vfx-%s-%s.png"%[key,"compact" if compact else FX_MODES[index]]
		if not ResourceLoader.exists(path):
			sheets.clear()
			push_warning("Missing VFX atlas "+path)
			if index==4:choose_fx(2)
			return
		sheets[key]=load(path)
	fx_index=index

func overlay_fx(hud,key:String,point:Vector2,age:float,distance:float,angle:=0.,scale:=1.,tint:=Color.WHITE):
	var lifetime:float=PLUS_LIFE[key] if enhanced() else FX_LIFE[key]
	var seconds:=age*clip_seconds
	if fx_index==0 or seconds<0 or seconds>=lifetime:return
	var cell:=floori(seconds/lifetime*16.)
	var texture:Texture2D=sheets[key]
	var size:=texture.get_size()/4.
	var radius:=clampf(2300./distance,38.,107.)
	if enhanced():
		radius*=scale
		if key=="shield":tint=ICE
	var target_size:=Vector2.ONE*radius*(.44 if key=="rifle" else .95 if key=="blades" else 1.)
	if enhanced() and not hud.get_viewport_rect().grow(target_size.x*1.42).has_point(point):return
	if angle!=0.:
		hud.draw_set_transform(point,angle)
		point=Vector2.ZERO
	hud.draw_texture_rect_region(texture,Rect2(point-target_size,2.*target_size),
		Rect2(Vector2(cell%4,floori(cell/4.))*size,size),tint*Color(1.,1.,1.,.74 if key=="shield" else 1.))
	if angle!=0.:hud.draw_set_transform(Vector2.ZERO,0.)

var beats:Array=[]
var damage_clock:Dictionary={}
var pass_through:=false
var rolling_shot:=false
var edge_traces:Array=[]
var assists:Dictionary={}

func prepare_assists(g,e:Dictionary):
	assists.clear()
	for helper in e.get("support",[]):
		var gunner:Node3D=g.units[helper.id]
		var rig=g.rigs[helper.id]
		if not rig is TacticalRig:continue
		var lane:Vector3=g.yard.point(e.get("pushTo",e.to))-gunner.position
		var fire_at:=contact+.05+assists.size()*.065
		assists[helper.id]={"start":gunner.rotation.y,"aim":atan2(lane.x,lane.z),"fire":fire_at}

func animate_assists(g,t:float):
	for id in assists:
		var actor:Node3D=g.units[id]
		var rig:TacticalRig=g.rigs[id]
		var a:Dictionary=assists[id]
		var age:float=t-a.fire
		var turn:=smoothstep(-.25,-.035,age)*(1.-smoothstep(.12,1.-a.fire,age))
		actor.rotation.y=lerp_angle(a.start,a.aim,turn)
		var beat:float=rig.profile.beats.attack[0]
		var phase:=beat*smoothstep(-.25,0.,age)+(1.-beat)*smoothstep(.0,1.-a.fire,age)
		rig.seek(rig.profile.clips.attack,phase)
		if age>=0. and not a.has("muzzle"):a.muzzle=rig.contact_point()

func draw_assists(hud,g,t:float,id:String):
	var point:Vector2=g.cam.unproject_position(g.units[id].position+Vector3.UP*.76)
	for key in assists:
		var a:Dictionary=assists[key]
		if not a.has("muzzle"):continue
		var age:float=t-a.fire
		var origin:Vector2=g.cam.unproject_position(a.muzzle)
		var tone:=ICE if g.state.units[key].team=="ally" else GOLD
		overlay_fx(hud,"rifle",origin,age,g.distance,(point-origin).angle())
		if age<.115:hud.edge(origin.lerp(point,smoothstep(.04,.115,age)),origin.lerp(point,minf(1.,age/.08)),tone,2.4)
		if age>.08:spark(hud,point,tone,(age-.08)/.13,14.)

func camera(cam:Camera3D):
	if style.is_empty():return
	cam.h_offset=shake.x
	cam.v_offset=shake.y
	cam.fov=32.-push_in

func wave(t:float,peak:float,span:float)->float:
	return smoothstep(peak-.025,peak,t)*(1.-smoothstep(peak,peak+span,t))

# Fit the path once to the leading blade at contact. Continuously snapping
# to the moving blade would cancel the slash and pull the pilot backwards.
func flyby(actor:Node3D,origin:Vector3,forward:Vector3,strike:Vector3,t:float,landing:Vector3):
	var side:=Vector3.UP.cross(forward)
	var lane:=side*clampf((strike-target).dot(side),-.9,.9)
	var pull:=origin-forward*.22+lane*.26+Vector3.UP*.14
	var exit:=target+forward*1.68+lane+Vector3.UP*.49
	var age:=t-contact
	if age<-.15:
		actor.position=origin.lerp(pull,smoothstep(0.,contact-.15,t))
	elif age<=.15:
		var u:=smoothstep(-.15,.15,age)
		# Quadratic through the measured strike at u=.5, easing at both ends.
		actor.position=pull.lerp(exit,u)+(strike-pull.lerp(exit,.5))*(4.*u*(1.-u))
	else:
		# Only loop back if the far tile is blocked.
		var back:=smoothstep(contact+.15,1.,t)
		var bank:=sin(PI*back)
		if landing.is_finite():actor.position=exit.lerp(landing,back)+Vector3.UP*.16*bank
		else:actor.position=exit.lerp(origin,back)+(lane+Vector3.UP*1.18)*bank
		actor.rotation.z=-.48*signf(lane.dot(side))*bank

func play(g,frame:Dictionary):
	var e:Dictionary=frame.event
	var actor:Node3D=g.units[e.id]
	var body=g.rigs[e.id]
	var role:String=frame.before.units[e.id].type
	var moving:bool=e.kind in ["move","jump"]
	var rolling:bool=e.kind=="move" and body is Roller
	var first_steps:bool=moving and body is Standard and frame.before.scenario=="ST-01-01" and frame.before.phase=="clear"
	var steps_done:=0
	style=e.kind
	if style=="shot":
		if frame.before.units[e.id].type=="line":style="burst"
		if role=="sniper":style="sniper"
		if role=="tempest":style="salvo"
	var timing:Array=TIMING.get(style,[.5,.6])
	var duration:float=timing[0]
	contact=timing[1]
	var sword:=style=="melee" and body is SwordRig
	pass_through=style=="melee" and body is TacticalRig and body.profile.get("passThrough",false)
	var blades:=pass_through and body is Roller
	edge_traces.clear()
	var combo:bool=sword and bool(e.get("bonus",0))
	if sword:
		duration=1.6 if combo else .98
		contact=.70 if combo else .50
	beats=SHOTS if style=="burst" else [.15,.195,.24,.285,.33,.375] if style=="salvo" else [.45 if style=="sniper" else .30]
	if sword:beats=[.13,.34,.61] if combo else [.39]
	var attack:=not moving and style!="shield"
	var clip:=""
	# Use the actual order state, not the previous animation. Cancelling a
	# route restores the stationary shot, including after a save/restore.
	rolling_shot=style=="burst" and body is TacticalRig and body.profile.clips.has("rollingShot") and frame.before.units[e.id].get("moved",false)
	if body is TacticalRig and attack:
		var key:="beam" if style=="beam" else "attack"
		clip=body.profile.clips.rollingShot if rolling_shot else body.profile.clips[key]
		if rolling_shot and body is Roller:body.start_burst()
		duration=body.duration(clip)
		beats=body.profile.beats[key]
		# A burst has several visual contacts but applies its single result once.
		contact=beats[0]+(.07 if style=="beam" else .06 if style in ["shot","burst"] else 0.)
		# The blade crosses on the attack key. The target reacts later,
		# once the roller has cleared it, without a second swing.
		if blades:contact=body.profile.release
		if style=="sniper":contact=beats[0]+.10
		if style=="salvo":contact=beats[0]+.215
	if rolling:duration=body.start_run(g,actor,e.path,frame.after.units[e.id].facing)
	elif moving and not first_steps:
		air=AirRoute.new()
		duration=air.start(g,actor,body,e,frame.after.units[e.id].facing)
	var origin:=actor.position
	target=g.yard.point(e.get("to",frame.before.units[e.id]))+Vector3.UP*.31
	if style=="beam" and not e.cells.is_empty():target=g.yard.point(e.cells.back())+Vector3.UP*.31
	var delta:=target-origin
	if body is Roller:delta.y=0.
	var heading:=actor.rotation.y
	var yaw:=atan2(delta.x,delta.z) if delta.length()>.1 else heading
	var rest_yaw:=yaw
	var ground_fire:=body is Roller and style in ["burst","shot","beam","sniper","salvo"]
	var cannon:=ground_fire and style in ["shot","beam"]
	if cannon:
		body.reset_wheels()
		body.strength=.82 if style=="beam" else .65
	if ground_fire or blades:
		# Diagonal aim has to rejoin the cardinal field facing before sync_field.
		rest_yaw={"E":PI/2,"W":-PI/2,"N":PI,"S":0.0}.get(frame.after.units[e.id].facing,heading)
	var forward:=Vector3.BACK.rotated(Vector3.UP,yaw)
	var ram:bool=style=="bash" and body is Roller
	var reach:float=body.bash_distance(actor,target,yaw,contact) if ram else 0.
	var strike:=target
	var other_edge:=Vector3.ZERO
	var landing:=Vector3.INF
	if e.has("landing"):landing=g.yard.point(e.landing)+Vector3.UP*g.lift(e.id)
	if blades:
		body.start_cuts(actor,g.yard.point(e.to)+Vector3.UP*Roller.CLEARANCE,yaw,rest_yaw,landing)
	elif pass_through:
		actor.rotation.y=yaw
		body.seek(clip,contact)
		strike=target+Vector3.UP*.74-(body.contact_point()-origin)
		other_edge=strike+(body.contact_point(true)-origin)
		actor.rotation.y=heading
	var home:Vector3=g.goal
	var zoom:float=g.desired
	var midpoint:=(origin+target)*Vector3(.5,0,.5)
	var heavy:=style in ["salvo","beam","sniper","bash"] or (ground_fire and style=="shot")
	var track:bool=g.cinematic and attack
	g.move_key=e.id
	g.progress=0.
	var follow_move:bool=moving and frame.before.units[e.id].team=="ally"
	if not follow_move and (g.desired<40 or track) and (not g.story.running or g.desired<g.default_distance*.86):
		g.goal=midpoint if g.desired<40 else home.lerp(midpoint,.48)
		if track:g.desired=maxf(zoom,delta.length()*2.25)
	if first_steps:
		duration=1.48
		g.sound.extra("weapon2",-16,.69)
	elif not g.sound.combat.slot:
		if rolling:g.sound.extra("pass",-10,1.12)
		elif moving:g.sound.extra("jet0",-10)
		elif ram:g.sound.extra("weapon2",-15,.88)
		elif style=="shield":g.sound.extra("weapon2",-11,.84)
		elif style=="sniper" or style=="beam":g.sound.extra("jet1",-13,1.35)
	projectile_starts.clear()
	for change in frame.changes:
		var victim:String=change.id
		hits[victim]=true
		var p:Vector3=g.yard.point(frame.before.units[victim])
		var delay:=0.
		if style=="salvo":
			for i in mini(beats.size(),e.get("cells",[]).size()):
				if p.distance_squared_to(g.yard.point(e.cells[i]))<.01:
					delay=beats[i]-beats[0]
					break
		if style=="beam":delay=-.07*(1.-clampf((p-origin).length()/maxf(.1,delta.length()),0.,1.))
		if e.has("collision") and victim!=e.get("targetId",""):delay=.14
		damage_clock[victim]=.82 if victim==e.id and e.has("landing") else contact+delay
	prepare_assists(g,e)
	clip_seconds=duration
	var beam_fx:Node3D=null
	if style=="beam":
		beam_fx=BeamFx.new()
		# The ray can continue past the final hit into an empty cell.
		var contacts:Array=e.get("structures",[]).duplicate()
		for hit in e.get("hits",[]):contacts.append(frame.before.units[hit.id])
		if e.get("stop")!=null:contacts.append(e.stop)
		beam_fx.has_contact=not contacts.is_empty()
		for cell in contacts:
			var offset:Vector3=g.yard.point(cell)-origin
			beam_fx.contact_fraction=maxf(beam_fx.contact_fraction,clampf(Vector2(offset.x,offset.z).length()/maxf(.01,Vector2(delta.x,delta.z).length()),0.,1.))
		beam_fx.charged=frame.before.units[e.id].get("charged",false)
		beam_fx.economy=g.yard.economy
		g.add_child(beam_fx)
	var elapsed:=0.
	# Freeze a shield at contact and a cannon at ignition, before rollback.
	var lock:=.075 if ram else .044 if cannon else 0.
	var lock_at:float=beats[0] if cannon else contact
	var turn_back:=.88 if cannon else .76
	var released:=0
	var struck:=false
	var ignited:=false
	var custom:bool=g.sound.combat.slot!=0 and not first_steps
	if custom:g.sound.combat.plan(self,frame,moving)
	var blade_voice:AudioStreamPlayer=BladeSound.play(g.sound) if blades and not custom else null
	while elapsed<duration+lock and not g.skip:
		if blade_voice:blade_voice.pitch_scale=g.sound.speed
		var step:float=g.dt()
		elapsed+=step
		var held:=clampf(elapsed-duration*lock_at,0.,lock)
		var t:=minf((elapsed-held)/duration,1.)
		if held>0. and held<lock:t=lock_at
		g.progress=t
		if custom:g.sound.combat.advance(g.sound,t)
		if air:air.restore_waist(body)
		if not body is Roller and not (air and air.native_clip):body.hover(g.clock)
		if rolling:
			body.roll(g,actor,t)
		elif first_steps:
			# An uncertain first pair of steps contrasts with the following boost.
			var step_time:=clampf((t-.1)*2.45,0.,2.)
			var phase:=fmod(step_time,1.)
			var stride:=sin(PI*phase)
			var q:float=floor(step_time)+smoothstep(0.,1.,phase)
			var side:=int(step_time)%2
			actor.position=origin.lerp(target,q*.5)+Vector3.UP*(.115*stride-.14*sin(PI*t))
			actor.rotation.z=.079*stride*(1 if side else -1)
			body.joints["hip"+str(side)].rotation.x-=.58*stride
			body.joints["knee"+str(side)].rotation.x+=.81*stride
			body.joints["hip"+str(1-side)].rotation.x+=.29*stride
			body.joints.chest.rotation.x+=.16*sin(PI*t)
			if int(step_time)>steps_done:
				steps_done+=1
				g.sound.extra("impact1",-13,.71+.07*steps_done)
		elif air:
			air.fly(actor,body,t,g.lift(e.id))
		else:
			actor.rotation.y=lerp_angle(heading,yaw,smoothstep(0.,.18,t))
			if t>turn_back and ground_fire:
				actor.rotation.y=lerp_angle(yaw,rest_yaw,smoothstep(turn_back,1.,t))
			var kick:=0.
			for beat in beats:kick=maxf(kick,wave(t,beat,.09 if beats.size()>1 else .22))
			if pass_through and not blades:
				flyby(actor,origin,forward,strike,t,landing)
				if not custom and not ignited and t>=contact-.19:
					g.sound.extra("jet1",-10,1.48)
					ignited=true
			elif ram:
				# Only bridge the distance left by the baked wheel travel.
				var run:=clampf((t-.235)/(contact-.235),0.,1.)
				var charge:=run*run*(1.-smoothstep(contact+.14,1.,t))
				actor.position=origin+forward*reach*charge
				if not custom and not ignited and t>=.23:
					g.sound.extra("pass",-13,1.32)
					ignited=true
			elif style in ["melee","bash"] and not blades:
				var drive:=smoothstep(.0 if combo else .19,.2 if combo else contact,t)*(1.-smoothstep(contact+.065,.98 if combo else .93,t))
				var coil:=sin(PI*clampf(t/.32,0.,1.))
				actor.position=origin+delta*(drive*(.57 if style=="bash" else .62)-.095*coil)
				if combo:
					actor.position+=Vector3.UP*.74*sin(PI*clampf((t-.425)/.29,0.,1.))
				if not sword and clip.is_empty():actor.rotation.x=.32*drive-.16*coil
			elif attack and not body is Roller:
				actor.position=origin-delta.normalized()*kick*(.18 if heavy else .06)
			if blades:body.blade_pass(g,actor,t,edge_traces)
			elif body is Standard:body.fire(e.kind,t,kick)
			elif style=="shield" and body.profile.has("guard"):
				body.seek(body.profile.guard.clip,body.profile.guard.peak*smoothstep(0,.51,t))
			elif not clip.is_empty():
				body.seek(clip,t)
				if pass_through:
					# Also sample the exact beat when a slow frame straddles it.
					if not struck and t>=contact:
						edge_traces.append([contact,target+Vector3.UP*.74,other_edge])
					if t>=contact-.18 and t<=contact+.15 and not is_equal_approx(t,contact):
						edge_traces.append([t,body.contact_point(),body.contact_point(true)])
					while not edge_traces.is_empty() and t-edge_traces.front()[0]>.18:
						edge_traces.pop_front()
				elif ram:
					body.bash(g,actor,t,contact)
				elif rolling_shot and body is Roller:
					body.burst_trail(g,actor,t)
				elif cannon and t>lock_at+.018:
					# The GLB already drives both axles and the hull along the bore.
					body.sample_trail(g,clampf((t-lock_at-.018)/.215,0.,1.))
				elif style in ["melee","bash"]:
					var correction:Vector3=target+Vector3.UP*.74-body.contact_point()
					actor.position+=correction*(1.-smoothstep(.01,.18,absf(t-contact)))
			elif combo:body.seek(body.profile.clips.combo,t)
			elif style in ["melee","bash"]:body.seek(body.action.clip,t)
			while attack and released<beats.size() and t>=beats[released]:
				var port:=origin+Vector3.UP*.76
				if body is Standard:port=body.muzzle(released if style=="salvo" else -1)
				elif blades:port=body.cut_point
				elif ram:port=body.contact_point()
				elif pass_through:port=target+Vector3.UP*.74
				elif body is TacticalRig:
					if style=="salvo":
						var tube:Dictionary=body.profile.sockets.tips[released]
						port=body.tip_nodes[tube.node].to_global(body.vector(tube.offset))
					else:port=body.contact_point(style=="beam")
				projectile_starts.append(port)
				if not custom and not ram and not blades:g.sound.extra("eteru_sonic_boom_1" if style=="beam" else "weapon0" if style=="burst" else "weapon1",-14. if style=="beam" else -13. if beats.size()>1 else -6.,1.34 if style=="salvo" else .81 if heavy else 1.)
				if not custom and g.sound.furnace.active:
					var report:String={"burst":"rifle","shot":"cannon","salvo":"missile","melee":"blades"}.get(style,style)
					g.sound.furnace.duck(report)
				released+=1
		if not custom and t>=contact and not struck and not blades:
			struck=true
			if style=="beam" and beam_fx.has_contact:
				g.sound.extra("eteru_impact_lightning_1",-9.)
				g.sound.extra("eteru_impact_seismic_1",-16.)
			elif attack and style!="beam":g.sound.extra("impact2" if heavy else "impact0",-5)
			elif not frame.changes.is_empty():g.sound.extra("impact1",-7)
		if beam_fx:
			var bore:Vector3=body.contact_point(true) if body is TacticalRig else projectile_starts[0] if not projectile_starts.is_empty() else origin+Vector3.UP*.76
			beam_fx.sample(t,float(beats[0]),contact,bore,target+Vector3.UP*.52)
		if enhanced() and attack and g.yard.foundry and not projectile_starts.is_empty():
			var port0:=projectile_starts[0]
			var flash:=wave(t,contact,.16)
			var end_point:=target
			if style=="salvo" and not e.get("cells",[]).is_empty():
				# Follow the latest landing without stacking one light per rocket.
				var landed:=0
				for j in projectile_starts.size():
					if t<contact+beats[j]-beats[0]:break
					landed=j
				end_point=g.yard.point(e.cells[landed%e.cells.size()])
				port0=end_point
				flash=wave(t,contact+beats[landed]-beats[0],.14)
			elif style!="beam":
				port0=target.lerp(port0,1.-smoothstep(contact-.06,contact,t))
				end_point=port0
				flash=maxf(flash,wave(t,float(beats[0]),.08))
			elif beam_fx.charged:flash*=1.45
			light_yard(g.yard,port0,end_point,ICE if style in ["beam","sniper"] else GOLD,flash)
		if track:
			push_in=(3.0 if heavy else 1.65)*smoothstep(0.,contact,t)*(1.-smoothstep(contact+.09,1.,t))
			var kick_cam:=wave(t,contact+.04,.15)*(.14 if heavy else .075)
			shake=Vector2(sin(112*t),cos(89*t))*kick_cam
			if blades:
				# Lead with the target. Keep the flank and the delayed fracture
				# together in frame until the wheels start the return arc.
				var follow:=smoothstep(.05,.35,t)*(1.-smoothstep(.65,1.,t))
				push_in+=2.9*follow
				if zoom<40:g.goal=midpoint.lerp(target*Vector3(1,0,1),follow)
				shake.x-=.084*wave(t,contact,.09)
			if ram and t>=contact:
				var pulse:=clampf((t-contact)/.132,0.,1.)
				var axis:Vector2=g.cam.unproject_position(target)-g.cam.unproject_position(origin)
				shake+=axis.normalized()*Vector2(.14,-.14)*cos(PI*pulse*2.)*(1.-pulse)
			if cannon and t>=lock_at:
				# A short upward bump on discharge, followed by the target impact.
				var pulse:=clampf((t-lock_at)/.095,0.,1.)
				shake.y+=.105*sin(TAU*pulse)*(1.-pulse)
		if not assists.is_empty():animate_assists(g,t)
		if follow_move:g.ensure_visible(actor.position+Vector3.UP*.75)
		for victim in hits:
			if victim==e.id and e.has("landing"):continue
			if t>=damage_clock[victim]:recoil(g,frame,victim,t,origin)
		await g.get_tree().process_frame
	if blade_voice and g.skip:blade_voice.stop()
	if g.yard.foundry:light_yard(g.yard,Vector3.ZERO,Vector3.ZERO,WHITE,0.)
	if beam_fx:beam_fx.queue_free()
	hits.clear()
	assists.clear()
	if pass_through:
		actor.rotation.z=0.0
	edge_traces.clear()
	pass_through=false
	damage_clock.clear()
	g.move_key=""
	if air:air.restore_waist(body)
	air=null
	if not follow_move:g.goal=home
	g.desired=zoom
	shake=Vector2.ZERO
	push_in=0.
	camera(g.cam)
	style=""

func light_yard(yard,a:Vector3,b:Vector3,c:Color,power:float):
	if not yard.deck.surface:return
	var ends:=Vector4(a.x,a.z,b.x,b.z)
	var light:=Vector3(c.r,c.g,c.b)*power*.72
	for mat in [yard.deck.surface.surface_get_material(0),yard.metal]:
		mat.set_shader_parameter("shot_path",ends)
		mat.set_shader_parameter("radiance",light)

func recoil(g,frame:Dictionary,id:String,t:float,origin:Vector3):
	var u:Dictionary=frame.before.units[id]
	var v:Dictionary=frame.after.units[id]
	var age:float=t-damage_clock[id]
	var p:=clampf(age/(1.-float(damage_clock[id])),0.,1.)
	var hit:Node3D=g.units[id]
	var rig=g.rigs[id]
	var k:=sin(PI*pow(p,.61))
	var before:Vector3=g.yard.point(u)
	var after:Vector3=g.yard.point(v)
	var direction:=(before-origin)*Vector3(1.,0.,1.)
	if style=="salvo":direction=(before-target)*Vector3(1.,0.,1.)
	var guard:bool=u.get("guarding",false) or (frame.event.get("protectedId","")!="" and id==frame.event.targetId) or (frame.event.get("parried",false) and id==frame.event.targetId)
	var force:=.30 if guard else 1.
	var travel:=smoothstep(0.,.82,p)
	if style=="bash" and g.rigs[frame.event.id] is Roller:
		travel=1.-pow(1.-clampf(p/.74,0.,1.),2.)
	hit.position=before.lerp(after,travel)+Vector3.UP*g.lift(id)
	if not rig is Roller:hit.position+=direction.normalized()*.27*k*force
	hit.rotation.x=0. if rig is Roller else -.28*k*force
	if id!=frame.event.id:
		rig.hover(g.clock)
		if guard and rig is Rig and rig.profile.has("guard"):
			rig.seek(rig.profile.guard.clip,rig.profile.guard.peak+.12*k)
		elif rig is TacticalRig:
			rig.seek(rig.profile.clips.down if v.hp<=0 else "hit",p)
		else:
			rig.defend(p*.65,[{"time":0.,"pose":"thrust","power":.85*force}])
	if v.hp<=0:
		hit.position.y-=g.lift(id)*smoothstep(.58,1.,p)
		hit.scale=Vector3.ONE*maxf(.001,1.-smoothstep(.66,1.,p))

func spark(hud,p:Vector2,c:Color,age:float,radius:float):
	if age<0. or age>=1.:return
	var alpha:=1.-age
	hud.draw_circle(p,radius*.34*alpha,Color(WHITE,alpha))
	hud.draw_arc(p,radius*(.2+age),0,TAU,22,Color(c,alpha),2.7,true)
	for i in 7:
		var dir:=Vector2.from_angle(.17+TAU*i/7.)
		var tip:=p+dir*radius*(.65+.9*age)*(1.+.2*(i%2))
		hud.draw_line(tip-dir*alpha*radius*.45,tip,Color(c,alpha),2.,true)

func missile(hud,p:Vector2,q:Vector2,f:float,side:int,tint:Color,zoom:float):
	var arc:=Vector2(36.*side,-105.)*zoom
	var tip:=p.lerp(q,f)+arc*sin(PI*f)
	var trail:=maxf(0.,f-.19)
	var tail:=p.lerp(q,trail)+arc*sin(PI*trail)
	var axis:=(q-p+arc*PI*cos(PI*f)).normalized()
	hud.draw_line(tail,tip,Color(tint,.55),3.,true)
	hud.draw_line(tip-axis*18.,tip,tint,5.,true)
	hud.draw_line(tip-axis*10.,tip,WHITE,4.,true)
	hud.draw_line(tip,tip+axis*4.,GOLD,3.,true)

func draw_jets(hud,cam:Camera3D,actor:Node3D,rig,t:float):
	# Heron carries actual animated exhaust meshes. Other models use field FX.
	if rig.profile.get("motion",{}).get("drive")=="air":return
	if air:
		var u:=air.phase
		var load:=smoothstep(.06,.2,u)*(1.-smoothstep(.25,.44,u))
		var stop:=smoothstep(.61,.77,u)*(1.-smoothstep(.81,.96,u))
		var power:=smoothstep(.04,.18,u)*(1.-smoothstep(.8,.98,u))
		if power<.01:return
		var color:=Color(rig.profile.get("jet","59ecff"))
		var points:Array=[]
		for port in rig.ports:points.append(port.global_position)
		if points.is_empty():
			for i in 2:points.append(rig.foot(i)+Vector3.UP*.12)
		var center:=cam.unproject_position(actor.global_position+Vector3.UP*.7)
		var width:=clampf(center.distance_to(cam.unproject_position(actor.global_position+Vector3.UP*1.7))*.072,1.8,5.)
		for origin:Vector3 in points:
			# Flare out from the near foot. A narrow tapered stream prevents
			# the opposite jet from drawing a line across the chassis.
			var lateral:float=clampf((origin-actor.global_position).dot(actor.global_basis.x)*2.,-1.,1.)
			var dir:=(-actor.global_basis.z*(1.-1.85*stop)-Vector3.UP*(.21+.56*stop)+actor.global_basis.x*lateral*.33).normalized()
			var tail:=dir*air.strength*power*(.82+load*.66-.14*stop)
			var start:=cam.unproject_position(origin)
			var end:=cam.unproject_position(origin+tail)
			if start.distance_squared_to(end)<1.:continue
			if (end-start).dot(center-start)>0. and start.distance_to(center)<width*6.:continue
			var side:=(end-start).orthogonal().normalized()*width
			hud.draw_colored_polygon(PackedVector2Array([start-side,start+side,end]),Color(color,.75))
			hud.draw_line(start,start.lerp(end,.63),WHITE,width*.6,true)
		return
	var length:=.45+1.25*sin(PI*t)
	if rig is Rig:
		if rig.ports.size()!=2 or rig.ports.any(func(port):return port.has_meta("exhaust_axis")):
			for port:Node3D in rig.ports:
				var axis:Vector3=port.get_meta("exhaust_axis",Vector3.ZERO)
				var tail:=-actor.basis.z*length-Vector3.UP*.29
				if not axis.is_zero_approx():tail=(port.global_basis*axis).normalized()*length
				var p:=cam.unproject_position(port.global_position)
				var q:=cam.unproject_position(port.global_position+tail)
				hud.draw_line(p,q,Color(rig.profile.jet),4.,true)
				hud.draw_line(p,q,WHITE,1.7,true)
			return
	# The original tactical path predates directional nozzles.
	for side in [-1,1]:
		var p:Vector3=actor.position+Vector3.UP*.71+actor.basis.x*side*.26
		var q:=cam.unproject_position(p-actor.basis.z*length-Vector3.UP*.29)
		hud.draw_line(cam.unproject_position(p),q,ICE,4.,true)
		hud.draw_line(cam.unproject_position(p),q,WHITE,1.7,true)

func draw_cuts(hud,cam:Camera3D,actor:Node3D,rig:Roller,t:float):
	var seconds:=rig.duration(rig.profile.clips.attack)
	var s:=t*seconds
	var tint:=Color(rig.profile.jet)
	rig.draw_run(hud,cam,actor)
	# Short blue exhaust cones keep the two long, coloured blades readable.
	var thrust:=smoothstep(Roller.BLADE_LAUNCH,.39,s)*(1.-smoothstep(.74,.84,s))
	if thrust>0.:
		for port in rig.ports:
			var p:=cam.unproject_position(port.global_position)
			var axis:Vector3=port.global_basis*port.get_meta("exhaust_axis")
			var q:=cam.unproject_position(port.global_position+axis.normalized()*.87*thrust)
			if p.distance_to(q)<1.:continue
			var w:Vector2=(q-p).normalized().orthogonal()*3.6*thrust
			hud.draw_colored_polygon(PackedVector2Array([p-w,p+w,q]),Color(ICE,.83*thrust))
			hud.draw_line(p,p.lerp(q,.66),WHITE,1.4,true)
	# Both edges ignite but only the right edge sweeps across the target.
	for i in 2:
		var node:Node3D=rig.tip_nodes[rig.profile.sockets.tips[i].node]
		var base:=cam.unproject_position(node.global_position)
		var tip:=cam.unproject_position(rig.contact_point(i==1))
		var pulse:=smoothstep(.12,.235,s)*(1.-smoothstep(.235,.35,s))
		if pulse>0.:
			hud.draw_circle(base,10.*pulse,Color(tint,.48*pulse))
			hud.draw_arc(base,18.-12.*pulse,0.,TAU,18,Color(tint,pulse),1.6,true)
			hud.draw_circle(base,4.*pulse,WHITE)
		if tip.distance_to(base)>1.:
			hud.draw_line(base,tip,Color(tint,.38),7.5,true)
			hud.draw_line(base,tip,Color(WHITE,.92),1.65,true)
	var beat:float=beats[0]*seconds
	# A few thin streaks parallel to the path, never a second blade trail.
	var speed:=smoothstep(.34,.48,s)*(1.-smoothstep(.70,.79,s))
	if speed>0.:
		var forward:=Vector3.UP.cross(rig.flank)
		for i in 3:
			var start:=actor.global_position+Vector3.UP*(.53+.19*i)-forward*(.38+.14*i)
			var a:=cam.unproject_position(start)
			var b:=cam.unproject_position(start-forward*(1.23-.29*i)*speed)
			if a.distance_to(b)>4.:
				hud.draw_line(a,b,Color(tint,.36*speed),1.8,true)
				hud.draw_line(a,a.lerp(b,.36),Color(WHITE,.69*speed),1.2,true)
	for j in range(1,edge_traces.size()):
		var a:Array=edge_traces[j-1]
		var b:Array=edge_traces[j]
		var weight:=(1.-smoothstep(0.,.14,s-b[0]))*(1.-smoothstep(.068,.17,absf(b[0]-beat)))
		if weight<=.01:continue
		var p:=cam.unproject_position(a[2])
		var q:=cam.unproject_position(b[2])
		var strip:=PackedVector2Array([cam.unproject_position(a[1]),p,q,cam.unproject_position(b[1])])
		var inner:=Color(tint,.02*weight)
		var outer:=Color(tint,.57*weight)
		hud.draw_primitive(strip,PackedColorArray([inner,outer,outer,inner]),PackedVector2Array())
		hud.draw_line(p,q,Color(tint,.36*weight),7.*weight,true)
		hud.draw_line(p,q,Color(WHITE,.92*weight),1.8*weight,true)
	# Reproject the stored contact, independent of the receding actor.
	var age:=(t-contact)*seconds
	if age<0. or age>=.24 or projectile_starts.is_empty():return
	var at:=projectile_starts[0]
	var center:=cam.unproject_position(at)
	var size:=clampf(center.distance_to(cam.unproject_position(at+Vector3.UP)),22.,72.)
	var fade:=1.-smoothstep(.045,.24,age)
	var axis:=(cam.unproject_position(at+Vector3.UP.cross(rig.flank))-center).normalized()
	var ray:=axis*size*(.78+1.05*smoothstep(0.,.09,age))
	var width:=axis.orthogonal()*size*.105*fade
	hud.draw_colored_polygon(PackedVector2Array([center-ray,center+width,center+ray,center-width]),Color(tint,.83*fade))
	hud.draw_line(center-ray*.81,center+ray*.81,Color(WHITE,fade),2.2*fade,true)

func draw_flyby(hud,cam:Camera3D,actor:Node3D,rig:TacticalRig,t:float):
	# Reproject both world-space edges every frame, including during camera kick.
	var tint:=Color(rig.profile.jet)
	var age:=t-contact
	if absf(age)<.15:
		# Exhaust from the actual nozzle positions flares only on the outward run.
		draw_jets(hud,cam,actor,rig,(age+.15)/.30)
	for i in range(1,edge_traces.size()):
		var fade:=1.-smoothstep(0.,.18,t-edge_traces[i][0])
		for edge in [1,2]:
			var a:=cam.unproject_position(edge_traces[i-1][edge])
			var b:=cam.unproject_position(edge_traces[i][edge])
			hud.draw_line(a,b,Color(tint,.5*fade),8.*fade,true)
			hud.draw_line(a,b,Color(WHITE,fade),2.6*fade,true)
	# Continue the cut across the victim for a few frames. Unlike a trail
	# sampled every frame, this holds up when fast playback skips the hit frame.
	if age>=0. and age<.23:
		var at:=target+Vector3.UP*.74
		var center:=cam.unproject_position(at)
		var along:=cam.unproject_position(at+actor.basis.z)-center
		var axis:Vector2=(along+Vector2.DOWN*along.length()*.62).normalized()
		var size:=clampf(center.distance_to(cam.unproject_position(at+Vector3.UP)),24.,85.)
		var fade:=1.-smoothstep(.035,.23,age)
		var extent:=size*(1.1+.95*smoothstep(0.,.13,age))
		for layer in [1.,.38]:
			var normal:Vector2=axis.orthogonal()*size*.107*fade*layer
			var quad:=PackedVector2Array([center-axis*extent,center+normal,center+axis*extent,center-normal])
			hud.draw_colored_polygon(quad,Color(tint,.70*fade) if layer==1. else Color(WHITE,fade))

func muzzle_wave(hud,port:Vector2,axis:Vector2,tint:Color,age:float):
	if age<0. or age>=1. or axis.is_zero_approx():return
	var fade:=1.-age
	var radius:=8.+23.*(1.-fade*fade)
	var center:=port+axis*(4.+age*19.)
	var side:=axis.orthogonal()
	var ring:=PackedVector2Array()
	for i in 25:
		var a:=TAU*i/24.
		ring.append(center+(side*cos(a)+axis*.34*sin(a))*radius)
	hud.draw_polyline(ring,Color(tint,.36*fade),6.*fade,true)
	hud.draw_polyline(ring,Color(WHITE,.92*fade),1.6,true)
	for sign_dir in [-1.,1.]:
		var jet:=side*float(sign_dir)-axis*.36
		hud.draw_line(center+jet*radius*.51,center+jet*radius*1.32,Color(tint,fade),3.*fade,true)

func draw(hud,g):
	if style.is_empty():return
	var frame:Dictionary=g.active
	var e:Dictionary=frame.event
	var t:float=g.progress
	var cam:Camera3D=g.cam
	var actor:Node3D=g.units[e.id]
	var start:=cam.unproject_position(actor.position+Vector3.UP*.68)
	var aim:=cam.unproject_position(target+Vector3.UP*.74)
	var age:=t-contact
	if not assists.is_empty():draw_assists(hud,g,t,e.targetId)
	if rolling_shot and g.rigs[e.id] is Roller:g.rigs[e.id].draw_run(hud,cam,actor)
	if style in ["shot","beam"] and g.rigs[e.id] is Roller:
		g.rigs[e.id].draw_run(hud,cam,actor,true)
	if style=="bash" and g.rigs[e.id] is Roller:
		g.rigs[e.id].draw_run(hud,cam,actor)
		if age>=0. and not projectile_starts.is_empty():
			# Keep the contact flash at the strike while the elbow gives way.
			aim=cam.unproject_position(projectile_starts[0])
			spark(hud,aim,WHITE,age/.114,25.)
			var axis:=(aim-start).normalized()
			var f:=clampf(age/.155,0.,1.)
			for i in 9:
				var ray:=axis.rotated((i-4)*.33)
				var tip:=aim+ray*(10.+(32.+(i%3)*14.)*sqrt(f))+Vector2.DOWN*18.*f*f
				hud.draw_line(tip-ray*(1.-f)*13.,tip,Color(GOLD,1.-f),2.2,true)
	if style in ["move","jump"]:
		if g.rigs[e.id] is Standard and g.state.scenario=="ST-01-01" and g.state.phase=="clear":return
		if g.rigs[e.id] is Roller and not air:g.rigs[e.id].draw_run(hud,cam,actor)
		else:draw_jets(hud,cam,actor,g.rigs[e.id],t)
		if enhanced():preload("res://movement_fx.gd").draw(hud,g,actor,g.rigs[e.id],t,sheets,air!=null,style=="jump")
	elif style=="shield":
		if g.rigs[e.id] is Roller:start=cam.unproject_position(g.rigs[e.id].contact_point())
		var extent:=smoothstep(.02,.47,t)
		if g.rigs[e.id] is Roller:overlay_fx(hud,"shield",start,t-.18,g.distance)
		var radius:=clampf(1750./g.distance,26.,76.)*extent
		var shield:=PackedVector2Array()
		for j in 6:shield.append(start+Vector2.from_angle(TAU*j/6.-PI*.5)*radius)
		if radius>1.:
			hud.draw_colored_polygon(shield,Color(ICE,.19*extent*(1.-smoothstep(.66,1.,t))))
			shield.append(shield[0])
			hud.draw_polyline(shield,Color(ICE,1.-smoothstep(.66,1.,t)),3.,true)
			hud.draw_arc(start,radius*1.16,0.,TAU*extent,32,Color(ICE,1.-t),1.8,true)
	elif style=="sniper" and t<beats[0]:
		var k:=smoothstep(.12,float(beats[0])-.035,t)
		var rifle=g.rigs[e.id]
		var muzzle:Vector2=cam.unproject_position(rifle.contact_point() if rifle is TacticalRig else rifle.muzzle())
		var sight:=Color(rifle.profile.color) if rifle is TacticalRig else ICE
		hud.draw_line(muzzle,aim,Color(sight,.65*k),1.15,true)
		for j in 4:
			var a:=j*PI*.5+.2
			hud.draw_arc(aim,34.-19.*k,a,a+1.12,10,Color(sight,k),2.,true)
			hud.draw_line(aim+Vector2.from_angle(a)*9.,aim+Vector2.from_angle(a)*20.,Color(sight,k),1.5,true)
	# Start on blade crossing, not the delayed damage reaction. Reproject the
	# locked contact while the pilot continues through the target.
	if pass_through and not projectile_starts.is_empty() and g.rigs[e.id].profile.has("release"):
		var cut:=projectile_starts[0]
		var center:=cam.unproject_position(cut)
		var direction:=cam.unproject_position(cut+actor.global_basis.z)-center
		overlay_fx(hud,"blades",center,t-float(beats[0]),g.distance,direction.angle(),.87,Color(g.rigs[e.id].profile.jet) if enhanced() else Color.WHITE)
		if enhanced() and not g.yard.economy:
			overlay_fx(hud,"blades",center,t-float(beats[0])-.047,g.distance,direction.angle()+1.25,.64,Color(g.rigs[e.id].profile.jet))
	if pass_through and g.rigs[e.id] is Roller:
		draw_cuts(hud,cam,actor,g.rigs[e.id],t)
	elif pass_through:
		draw_flyby(hud,cam,actor,g.rigs[e.id],t)
	elif style=="melee" and g.rigs[e.id] is SwordRig:
		var rig:SwordRig=g.rigs[e.id]
		var combo:=bool(e.get("bonus",0))
		if combo:spark(hud,aim,GOLD,(t-.20)/.16,22.)
		for phase in ([.425,.70] if combo else [.50]):
			var glow:=1.-smoothstep(.025,.125,absf(t-phase))
			if glow<=0.:continue
			var base:=cam.unproject_position(rig.tip_nodes[rig.sides.L[0]].global_position)
			var tip:=cam.unproject_position(rig.tip(rig.sides.L[0]))
			hud.draw_line(base,tip,Color(VIOLET,glow*.55),8.,true)
			hud.draw_line(base,tip,Color(WHITE,glow),2.,true)
			spark(hud,tip,VIOLET,(t-phase)/.15,18.)
	elif style in ["melee","bash"] and absf(age)<.20 and (age>=0. or not g.rigs[e.id] is Roller):
		var axis:=(aim-start).angle()
		var k:=smoothstep(-.20,.20,age)
		var c:=ICE if style=="bash" else GOLD
		if style=="melee":
			var sweep:=axis+lerpf(-1.45,1.45,k)
			hud.draw_arc(start,maxf(12.,start.distance_to(aim)),sweep-1.18,sweep,18,Color(c,sin(k*PI)),5.,true)
		else:
			hud.draw_arc(aim,10.+k*21.,axis-1.1,axis+1.1,20,Color(c,sin(k*PI)),4.,true)
	if style=="salvo":
		aim=cam.unproject_position(target)
		for i in projectile_starts.size():
			var f:=(t-float(beats[i]))/(contact-float(beats[0]))
			# Repeat the edge-clipped footprint. Damage lands only once per cell.
			var cells:Array=e.get("cells",[])
			var q:Vector2=cam.unproject_position(g.yard.point(cells[i%cells.size()])+Vector3.UP*.31) if not cells.is_empty() else aim
			var port:=cam.unproject_position(projectile_starts[i])
			var tint:=Color(g.rigs[e.id].profile.jet) if g.rigs[e.id] is TacticalRig else ICE
			if f>=0. and f<=1.:
				missile(hud,port,q,f,1 if i%2 else -1,tint,clampf(27./g.distance,.43,1.))
				if f<.19:hud.draw_circle(port,7.*(1.-f/.19),Color(tint,.8))
			if enhanced() and f>=1. and (not g.yard.economy or i%2==0):
				overlay_fx(hud,"missile",q,t-float(beats[i])-contact+float(beats[0]),g.distance,0.,.64 if i%3 else .80)
			if f>1. and f<1.26:
				spark(hud,q,GOLD,(f-1.)/.26,20.)
				hud.draw_arc(q,3.+78.*(f-1.),0.,TAU,16,Color(GOLD,1.-(f-1.)/.26),2.)
		if age>=0.:
			for tile in e.get("tanks",[]):spark(hud,g.board_pos(tile),Color("ff7024"),age/.31,45.)
	elif style in ["shot","burst","sniper","beam"]:
		var handheld:=style in ["shot","beam"] and g.rigs[e.id] is Roller
		if handheld and style=="beam" and t<beats[0]:
			# Track the actual muzzle during the lift. The charge dies as the beam ignites.
			var port:=cam.unproject_position(g.rigs[e.id].contact_point(true))
			var charge:=smoothstep(float(beats[0])-.24,float(beats[0]),t)
			if charge>.01:
				var glow:=Color(g.rigs[e.id].profile.color)
				hud.draw_circle(port,18.*charge,Color(glow,.28*charge))
				hud.draw_arc(port,19.-12.*charge,0.,TAU,18,Color(glow,charge),1.6,true)
				hud.draw_circle(port,6.*charge,WHITE)
		for i in projectile_starts.size():
			var origin:=cam.unproject_position(projectile_starts[i])
			if style=="beam" and g.rigs[e.id] is TacticalRig:
				origin=cam.unproject_position(g.rigs[e.id].contact_point(true))
			var launch:float=beats[i]
			if handheld and style!="beam":overlay_fx(hud,"cannon",origin,t-launch,g.distance)
			elif style=="sniper":overlay_fx(hud,"sniper" if enhanced() else "rifle",origin,t-launch,g.distance,(aim-origin).angle(),.76)
			elif enhanced() and style=="beam":
				var charged:bool=frame.before.units[e.id].get("charged",false)
				overlay_fx(hud,"beam",origin,t-launch,g.distance,(aim-origin).angle(),.86 if charged else .59,ICE)
			elif enhanced() and style=="burst":
				overlay_fx(hud,"rifle",origin,t-launch,g.distance,(aim-origin).angle(),.93 if i%2 else 1.1)
			elif style=="burst" and g.rigs[e.id] is TacticalRig and g.rigs[e.id].profile.clips.has("rollingShot"):
				var bore:=cam.unproject_position(g.rigs[e.id].contact_point())
				overlay_fx(hud,"rifle",bore,t-launch,g.distance,(aim-bore).angle())
			if enhanced() and i==beats.size()-1 and not g.yard.economy and style!="beam":
				var drift:float=(t-launch)*clip_seconds
				overlay_fx(hud,"smoke",origin+Vector2(9,-43)*drift,t-launch-.06,g.distance,0.,.47,Color(.83,.84,.87,.58))
			var life:=(t-launch)/((.24 if handheld else .39) if style=="beam" else .2 if style=="sniper" else .12)
			if life<0. or life>1.:continue
			var c:=GOLD if style in ["shot","burst"] else VIOLET if style=="beam" else ICE
			if g.rigs[e.id] is TacticalRig and style in ["beam","sniper"]:c=Color(g.rigs[e.id].profile.color)
			var bolt:=aim+Vector2(0.,(i%3-1)*2.5 if style=="burst" else 0.)
			if handheld:
				# The air front detaches at ignition even as the beam follows the bore.
				var initial:=cam.unproject_position(projectile_starts[i])
				muzzle_wave(hud,initial,(bolt-initial).normalized(),c,(t-launch)/.105)
			if style=="beam":continue # BeamFx owns the world-space ray.
			var tip:=origin.lerp(bolt,clampf((t-launch)/maxf(.001,contact-launch),0.,1.) if handheld else minf(1.,life*2.0))
			var tail:=origin.lerp(bolt,smoothstep(.25,1.,life))
			var w:=6. if style=="sniper" or handheld else 3.5
			hud.draw_line(tail,tip,Color(c,.28*(1.-life)),w*1.9,true)
			hud.draw_line(tail,tip,Color(c,1.-life*life),w,true)
			hud.draw_line(tail,tip,Color(WHITE,1.-life),w*.4,true)
			hud.draw_circle(origin,w*(1.-life),WHITE)
			if style in ["burst","shot"] and g.rigs[e.id] is Roller and life<.52:
				var axis:Vector2=(bolt-origin).normalized()
				var bloom:=(1.-life/.52)*(1.55 if handheld else 1.)
				var side:=axis.orthogonal()*5.*bloom
				hud.draw_circle(origin,10.*bloom,Color(GOLD,.34*bloom))
				hud.draw_colored_polygon(PackedVector2Array([origin-axis*2.,origin+side,origin+axis*21.*bloom,origin-side]),Color(GOLD,bloom))
				hud.draw_line(origin,origin+axis*12.*bloom,WHITE,3.,true)
			if enhanced() and style=="sniper" and life<.56 and not g.yard.economy:
				muzzle_wave(hud,origin.lerp(bolt,.64),(bolt-origin).normalized(),ICE,(life-.24)/.32)
			if style=="burst" and life>.6:spark(hud,bolt,GOLD,(life-.6)/.4,9.)
	for change in frame.changes:
		var id:String=change.id
		var hit_at:float=damage_clock.get(id,contact)
		if t<hit_at:continue
		var pos:=cam.unproject_position(g.units[id].position+Vector3.UP*.71)
		var d:=(t-hit_at)/(1.-hit_at)
		var loss:int=change.hp-change.after+change.shield-change.left
		var protected_hit:bool=change.shield>change.left or frame.before.units[id].guarding or (e.has("protectedId") or e.get("parried",false)) and id==e.targetId
		var c:=ICE if protected_hit else GOLD
		if protected_hit and g.rigs[id] is Roller and g.rigs[id].profile.has("guard"):
			overlay_fx(hud,"shield",cam.unproject_position(g.rigs[id].contact_point()),t-hit_at,g.distance)
		if enhanced() and loss>0:
			var axis:=(pos-start).angle()
			if not protected_hit:overlay_fx(hud,"impact",pos,t-hit_at,g.distance,axis,.63 if style=="burst" else .84)
			if change.after==0 and d>=.12:
				# Stretch the secondary explosion to fit even the last missile's remaining clip.
				var phase:=clampf((d-.12)/.88,0.,1.)
				overlay_fx(hud,"blast",pos,phase*.58/clip_seconds,g.distance,0.,1.08)
				if not g.yard.economy:
					overlay_fx(hud,"smoke",pos+Vector2(9,-26)*phase,(phase-.26)*.57/clip_seconds,g.distance,0.,.85,Color(.51,.48,.46,.85))
					for j in 5:
						var ray:=Vector2.from_angle(axis+2.4*j)
						var shard:=pos+ray*sqrt(phase)*38.+Vector2.DOWN*23.*phase*phase
						hud.draw_line(shard,shard+ray*5.,Color(.32,.24,.21,1.-phase),3.)
		if protected_hit and d<.55:
			hud.draw_arc(pos,22.+12.*d,0.,TAU,6,Color(ICE,1.-d/.55),3.,true)
		spark(hud,pos,c,d*1.6,33. if change.after==0 else 21.)
		if change.after==0 and d>.5:spark(hud,pos,Color("ff762b"),(d-.5)*2.,39.)
		if loss>0:
			hud.panel(pos.x-22,pos.y-48.-d*21.,44,24,c)
			hud.center(pos.x-22,pos.y-30.-d*21.,44,"−%d"%loss,c,17)
	if age>=0.:
		for wall in e.get("structures",[]):
			var place:=cam.unproject_position(g.yard.point(wall)+Vector3.UP)
			if enhanced():overlay_fx(hud,"blast" if wall.after==0 else "impact",place,age,g.distance,0.,.85)
			spark(hud,place,GOLD,age/(1.-contact),46. if wall.after==0 else 28.)
			hud.center(place.x-45.,place.y-38.-age*44.,90.,"파괴" if wall.after==0 else "−%d"%int(wall.hp-wall.after),GOLD,18)
