extends RefCounted
# CS-02. All of the stunt geometry lives on the approach, south of the
# white line. The figures on F5..F7 remain visible throughout the pullback.
const A=Vector3(.12,.29,18.55)
const B=Vector3(1.82,.28,17.06)
const C=Vector3(2.53,.3,14.62)
const STOP=Vector3(.06,.18,12.32)
const HOLD=Vector3(-.24,.52,14.27)
const SHOTS=[
	[.1,"behind"],[4.21,"enemy"],[8.47,"knight"],
	[9.89,"rescue_ask"],[11.05,"rescue_yes"],[12.08,"rescue_go"]
]
const SOUNDS=[
	[.14,"impact1",-18,.55],[1.46,"weapon2",-18,1.36],
	[2.35,"jet1",-8,.64],[3.63,"pass",-4,1.2],[3.9,"impact1",-7,1.4],
	[4.28,"skid",-7,1.09],[4.55,"crash",-8,.82],[5.12,"jet0",-11,1.1],
	[6.13,"impact1",-8,1.4],[6.32,"weapon0",-6,1.2],[6.5,"impact2",-7,1.12],
	[6.85,"pass",-6,1.45],[7.12,"impact1",-5,.84],[7.38,"crash",-9,1.04],
	[7.91,"jet1",-14,.79],[8.45,"impact2",-14,.62],[12.16,"skid",-17,.56],
	[13.39,"jet0",-8,1.1]
]
var root:=Node3D.new()
var bridge:=Node3D.new()
var knight:=Node3D.new()
var civilians:Array[Node3D]=[]
var enemies:Array[Node3D]=[]
var muzzle_offsets:Array[Vector3]=[]
var traces:Array[Node3D]=[]
var flares:Array[Node3D]=[]
var light:=OmniLight3D.new()
var brace
var g
var hero:Node3D
var home:Vector3
var cam:Camera3D

func play(fx):
	g=fx.g
	hero=g.units.R
	home=hero.position
	cam=g.cam
	g.yard.add_child(root)
	stage()
	while fx.age<16. and not g.skip:
		var old:float=fx.age
		fx.age=minf(16.,old+g.dt())
		var t:float=fx.age
		for cue in SHOTS:
			if old<cue[0] and t>=cue[0]:
				g.story.talk.clear_radio()
				g.story.talk.radio(cue[1])
		for cue in SOUNDS:
			if old<cue[0] and t>=cue[0]:g.sound.extra(cue[1],cue[2],cue[3])
		rescue(t)
		fight(t)
		effects(t)
		frame(t,fx.main_camera)
		await g.get_tree().process_frame
	root.free()
	g.story.talk.clear_radio()

func stage():
	var yard=g.yard
	root.add_child(knight)
	brace=g.fight.spawn_standard(knight,g.hangar.issued("shield"))
	root.add_child(bridge)
	# Suspended cantilever hinged on the west stair tower.
	bridge.position=Vector3(-6.5,3.05,14.18)
	yard.box(Vector3(-6.5,.86,14.18),Vector3(1.48,4.3,1.8),"243243")
	yard.box(Vector3(-4.71,-.48,14.18),Vector3(3.4,.95,8.),"435365")
	yard.flush(root)
	yard.box(Vector3(3.05,.16,0),Vector3(6.1,.32,1.44),"6d7d88")
	yard.box(Vector3(5.81,-.07,0),Vector3(.52,.14,1.41),"3b4a5d")
	yard.box(Vector3(4.48,-.05,0),Vector3(1.81,.1,1.37),"475868")
	for side in [-1,1]:
		yard.box(Vector3(3.01,.1,.71*side),Vector3(6.1,.28,.12),"243248")
		yard.box(Vector3(3.01,.12,.78*side),Vector3(6.1,.043,.027),"ddb454",true)
		yard.box(Vector3(2.92,.85,.68*side),Vector3(5.95,.09,.08),"abb5c1")
		for k in 10:
			var x:=.3+.58*k
			yard.box(Vector3(x,.55,.68*side),Vector3(.078,.6,.078),"495e79")
			yard.box(Vector3(x+.12,.12,.794*side),Vector3(.09,.24,.03),"101e2e")
	yard.flush(bridge)
	for i in 7:
		var p:=Node3D.new()
		root.add_child(p)
		civilians.append(p)
		yard.box(Vector3(0,.24,0),Vector3(.135,.2,.115),["8f5340","344e68","be8754","447e80"][i%4])
		yard.box(Vector3(0,.39,0),Vector3(.096,.11,.106),"f3caad")
		yard.box(Vector3(0,.44,0),Vector3(.107,.055,.117),"332930")
		yard.box(Vector3(0,.26,.064),Vector3(.11,.14,.05),"584a44")
		for side in [-1,1]:
			yard.box(Vector3(side*.038,.08,side*.021),Vector3(.045,.165,.05),"172235",false,0.,.28*side)
			yard.box(Vector3(side*.081,.24,0),Vector3(.044,.146,.046),"222d49",false,0.,-.55*side)
		yard.flush(p)
	for id in ["e1","e2","e3"]:
		var rig=g.rigs[id]
		rig.seek(rig.profile.clips.attack,.29)
		muzzle_offsets.append(g.units[id].to_local(rig.contact_point()))
		var extra:Node3D=g.units[id].duplicate(0)
		rig.hover(g.clock)
		root.add_child(extra)
		enemies.append(extra)
	for i in 6:
		var beam:=Node3D.new()
		root.add_child(beam)
		traces.append(beam)
		var width:=.013 if i==0 else .043
		yard.box(Vector3(0,0,-.5),Vector3(width,width,1),"ff5c34" if i==0 else "ffdb73" if i==1 else "66edff",true)
		yard.flush(beam)
	for i in 4:
		var flare:=Node3D.new()
		root.add_child(flare)
		flares.append(flare)
		for j in 26:
			var angle:=TAU*j/26.
			var span:=.36+.054*(j*7%13)
			var v:=Vector3(sin(angle),0.,cos(angle))*span
			v.y=sin(j*2.7)*span*.8
			yard.box(v,Vector3(.03,.027,span*.54),"f6691b" if j%3 else "ffedab",true,angle,-atan2(v.y,span))
		yard.flush(flare)
	root.add_child(light)
	light.omni_range=4.
	light.light_color=Color("ff9f50")

func rescue(t:float):
	var lift:=smoothstep(8.13,8.66,t)
	var drop:=smoothstep(11.6,12.94,t)
	var load_factor:=1.-smoothstep(8.25,9.36,t)
	var strain:=.025*sin(23.*t)*load_factor
	bridge.rotation.z=-.24+.035*lift-.263*drop+strain*.23
	knight.position=Vector3(-1.78,.08+.09*load_factor+strain,14.13+.26*smoothstep(0.,2.,t)-2.4*smoothstep(9.56,11.36,t))
	knight.rotation.y=.42+2.65*smoothstep(9.17,10.21,t)
	brace.seek(brace.profile.guard.clip,brace.profile.guard.peak*load_factor)
	brace.joints.shoulderR.rotation.x-=.65*load_factor
	for i in civilians.size():
		var p:=civilians[i]
		var f:=maxf(0.,t-(7.4-i*.43))
		p.position=Vector3(-2.51-(i%2)*.46,.02+.037*absf(sin(13.*f+i)),15.95-i*.37-f*1.92)
		p.rotation.x=-.15
		p.rotation.z=.085*sin(13.*f+i)
		p.visible=p.position.z>10.8
	root.visible=t<14.78

func fight(t:float):
	var rig=g.rigs.R
	var pass1:=smoothstep(3.38,4.45,t)
	var stop:=smoothstep(4.17,4.6,t)
	var intercept:=smoothstep(5.42,6.09,t)
	var cut:=smoothstep(6.76,7.35,t)
	var save:=smoothstep(7.58,8.48,t)
	var launch:=smoothstep(13.14,15.21,t)
	var travel:=smoothstep(2.52,3.59,t)*(1.-stop)
	var pivot:=smoothstep(4.91,5.77,t)
	var release:=smoothstep(11.66,12.95,t)
	hero.position=Vector3(.05,.46,25.73).lerp(STOP,pass1)
	hero.position=hero.position.lerp(Vector3(.15,.31,13.22),intercept)
	hero.position=hero.position.lerp(Vector3(1.44,.36,14.11),cut).lerp(HOLD,save)
	hero.position.y+=.18*sin(PI*cut)+.17*sin(PI*save)-.22*release
	hero.position.x+=.84*release
	hero.position=hero.position.lerp(home,launch)
	hero.rotation=Vector3(.19*travel-.4*sin(PI*stop),PI-2.48*pivot+.51*cut+1.37*save+.6*release,.24*sin(PI*pivot)-.29*sin(PI*cut))
	rig.hover(t)
	rig.blend("coil",maxf(travel,sin(PI*pivot)))
	rig.blend("strike",maxf(travel,smoothstep(5.7,6.06,t)*(1.-save)))
	rig.blend("follow",maxf(sin(PI*stop),cut*(1.-save))*.83)
	rig.blend("dash",sin(PI*launch))
	var reach:=smoothstep(7.84,8.35,t)*(1.-release)
	if reach>0.:
		var arm:Node3D=rig.joints.shoulderR
		var wrist:Node3D=rig.joints.wristR
		var up:Vector3=arm.global_position.direction_to(bridge.to_global(Vector3(6.02,-.14,0.)))
		var axis:=arm.global_position.direction_to(wrist.global_position)
		arm.global_basis=Basis(Quaternion.IDENTITY.slerp(Quaternion(axis,up),reach))*arm.global_basis
	var rush:=smoothstep(4.45,5.94,t)
	for i in 3:
		var enemy:=enemies[i]
		var base:Vector3=[A,B,C][i]
		if i==1:base=base.lerp(Vector3(.84,.31,14.63),rush)
		var hit:=smoothstep([3.94,6.48,7.12][i],[4.68,7.24,7.84][i],t)
		enemy.position=base+Vector3(hit*(.66+i*.19),sin(PI*hit)*.16-.26*hit,hit*.63)
		enemy.rotation=Vector3(-.42*hit-(.58*sin(PI*smoothstep(6.05,6.88,t)) if i==1 else 0.),[-2.76,-2.34-.36*rush,-1.77][i],-1.52*hit)
		enemy.visible=hit<1.
		enemy.scale=Vector3.ONE*(1.-.99*smoothstep(.68,1.,hit))

func trace(i:int,a:Vector3,b:Vector3,visible:bool):
	var beam:=traces[i]
	beam.visible=visible and a.distance_squared_to(b)>.0001
	if not beam.visible:return
	beam.position=a
	beam.look_at(b)
	beam.scale.z=a.distance_to(b)

func effects(t:float):
	var burn:=smoothstep(1.5,3.69,t)*(1.-smoothstep(3.82,4.,t))
	var muzzle:=enemies[0].to_global(muzzle_offsets[0])
	trace(0,muzzle,knight.position+Vector3.UP*.77,t>1.27 and t<3.88)
	trace(1,enemies[2].to_global(muzzle_offsets[2]),enemies[1].position+Vector3.UP*.78,t>6.34 and t<6.53)
	var drift:Vector3=hero.position
	for i in 2:
		var p:=drift+Vector3(.4*(-1 if i==0 else 1),.66,.42)
		trace(2+i,p,p+Vector3(0,.14,4.4),t>3.44 and t<4.26)
		var f:=smoothstep(4.17,4.84,t)
		var spray:=STOP+Vector3(.36*(-1 if i==0 else 1),-.105,.04)
		trace(4+i,spray,spray+Vector3((.7+1.25*f)*(-1 if i==0 else 1),.22*f,.13+2.*f),f>0. and f<1.)
	light.position=muzzle
	light.light_color=Color("ff6929")
	light.light_energy=burn*4.
	if t>=2.58 and t<3.88:
		light.position=drift+Vector3(.25,.15,-1.26)
		light.light_color=Color("35ceff")
		light.light_energy=7.
	for i in 4:
		var life:float=(t-[3.89,6.11,6.45,7.08][i])/.48
		var flare:=flares[i]
		flare.visible=life>=0. and life<1.
		if not flare.visible:continue
		flare.position=[A+Vector3.UP*.85,Vector3(.57,1.23,13.99),Vector3(.89,1.,14.62),C+Vector3.UP*.78][i]
		flare.scale=Vector3.ONE*maxf(.01,pow(sin(life*PI),.49))
		flare.rotation.y=life*.67
		light.position=flare.position+Vector3.UP*.42
		light.light_energy=8.*(1.-life)

func view(eye:Vector3,focus:Vector3):
	cam.position=eye
	cam.look_at(focus)

func frame(t:float,main_camera:Transform3D):
	if t<1.72:
		view(Vector3(.72,.18+t*.35,17.64-t*.33),Vector3(-1.99,.58+t*.36,14.5))
	elif t<3.43:
		view(Vector3(-2.4,.65+t*.2,16.39),Vector3(-.09,1.12,18.98))
	elif t<4.31:
		view(Vector3(10.4,2.32,17.05),Vector3(.08,1.,18.18-(t-3.43)*3.91))
	elif t<5.56:
		view(Vector3(-3.25,1.01,11.09),Vector3(.49,1.08,13.65))
	elif t<6.69:
		view(Vector3(3.57,2.68,10.44),Vector3(.92,1.04,14.12))
	elif t<7.91:
		view(Vector3(.92,1.32,19.19),Vector3(1.76,1.05,14.12))
	elif t<12.89:
		var dolly:=smoothstep(7.91,12.89,t)
		view(Vector3(1.47,1.22,8.72).lerp(Vector3(-1.08,.78,9.62),dolly),Vector3(-1.39+1.07*dolly,1.07,14.14))
	else:
		var rise:=smoothstep(12.89,14.35,t)
		view(Vector3(2.74,.91,17.51).lerp(hero.position+Vector3(1.26,2.8,3.68),rise),Vector3(.32,1.06,14.14).lerp(hero.position+Vector3(0,.65,-.48),rise))
		cam.transform=cam.transform.interpolate_with(main_camera,smoothstep(13.82,16.,t))
