extends RefCounted
# Pure projection of the active clip. No emitters, timers or trail ownership.
const Roller=preload("res://roller_rig.gd")

static func stamp(hud,tex:Texture2D,p:Vector2,extent:Vector2,angle:float,u:float,tint:Color):
	if tint.a<.025:return
	var cell:=clampi(int(u*16.),0,15)
	var tile:=tex.get_size()*.25
	hud.draw_set_transform(p.round(),angle)
	hud.draw_texture_rect_region(tex,Rect2(-extent,extent*2.),Rect2(Vector2(cell%4,cell>>2)*tile,tile),tint)
	hud.draw_set_transform(Vector2.ZERO,0.)

static func draw(hud,g,actor:Node3D,rig,t:float,sheets:Dictionary,flying:bool,jump:bool):
	if not sheets.has("dust") or not sheets.has("jet"):return
	var cam:Camera3D=g.cam
	var eco:bool=g.yard.economy
	var origin:=cam.unproject_position(actor.global_position)
	var scale:=clampf(origin.distance_to(cam.unproject_position(actor.global_position+cam.global_basis.x)),15.,85.)
	var side:=actor.global_basis.x
	var back:=-actor.global_basis.z
	if not flying:
		if not rig is Roller or rig.trail.is_empty():return
		# Follow the wheels rather than actor centre even in a tight bend.
		var u:float=rig.phase
		var skid:=smoothstep(.6,.77,u)
		var alpha:float=rig.strength*smoothstep(.09,.25,u)*(1.-smoothstep(.84,.99,u))
		if alpha<.03:return
		for i in (1 if eco else 2):
			var wheel:Vector3=rig.trail.back()[i+1]
			if eco:wheel=wheel.lerp(rig.trail.back()[2],.5)
			var offset:=back*(.26+.15*skid)
			if not eco:offset+=side*(i*2.-1.)*(.06+.23*skid)
			var plume:=cam.unproject_position(wheel+offset+Vector3.UP*.09)
			var radius:=scale*(.28+.22*skid)
			stamp(hud,sheets.dust,plume,Vector2.ONE*radius,0.,.16+.62*skid,Color(.96,.80,.61,alpha*(.42+.49*skid)))
		return

	var route=g.director.air
	if not route:return
	var phase:float=route.phase
	var throttle:=smoothstep(.06,.19,phase)*(1.-smoothstep(.60,.78,phase))
	if throttle>.02:
		var tint:=Color(rig.profile.get("jet","59ecff"))
		var length:float=route.strength*throttle*(.97-.38*smoothstep(.23,.46,phase))
		var center:=cam.unproject_position(actor.global_position+Vector3.UP*.72)
		for i in mini(2,rig.ports.size()):
			var port:Node3D=rig.ports[i]
			var p:=cam.unproject_position(port.global_position)
			var exhaust:Vector3=port.global_basis*port.get_meta("exhaust_axis",Vector3.ZERO)
			if exhaust.is_zero_approx():exhaust=back-Vector3.UP*.22
			var d:=cam.unproject_position(port.global_position+exhaust.normalized()*length)-p
			if d.length_squared()<9. or d.dot(center-p)>0.:continue
			stamp(hud,sheets.jet,p,Vector2(d.length()*1.26,scale*.26),d.angle(),.18+.47*phase,Color(tint,.78*throttle))
	# Pin the downwash to the actual destination through the exit pivot.
	var onset:float=lerpf(route.wind,1.-route.recovery,.865 if jump else .81)
	if t<=onset:return
	var age:float=(t-onset)/(1.-onset)
	var landing:=cam.unproject_position(route.path[-1])
	var radius:=scale*(.29+sqrt(age)*(.89 if jump else .62))
	var strength:=sin(PI*age)*(.94 if jump else .6)
	stamp(hud,sheets.dust,landing,Vector2(radius,radius*.97),0.,age,Color(.93,.84,.71,strength))
