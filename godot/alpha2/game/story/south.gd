extends RefCounted
# Morning at the southern station. Crosswalks are walkways, never attackable units.
static func streets(y):
	var pile:Vector3=y.cell(5,2)
	for i in 11:
		var a:=i*2.4
		y.box(pile+Vector3(.61*cos(a),.12+.12*(i%3),.62*sin(a)),Vector3(.76,.4,.49),"4b4651" if i%2 else "6a5f57",false,a,a*.55)
	for sign_x in [-1,1]:
		y.box(pile+Vector3(0,.55,sign_x*.8),Vector3(1.68,.18,.08),"ff9b36",true,.17)
	for x in [2,6]:
		var p:Vector3=y.cell(x,4)
		for i in 7:y.box(p+Vector3((i-3)*.3,.034,0),Vector3(.16,.024,1.42),"dfe6dd")
		for side in [-1,1]:
			y.box(p+Vector3(0,.034,side*.84),Vector3(2.2,.017,.086),"ffbc54",true)
			y.box(p+Vector3(.95,.3,side*.85),Vector3(.075,.63,.075),"24354d")
			y.box(p+Vector3(.95,.68,side*.85),Vector3(.125,.16,.125),"ffbe43",true)
	for i in 9:
		for d in [-1,1]:
			var p:Vector3=y.cell(i,0 if d<0 else 5)
			y.box(p+Vector3(0,.04,d*1.04),Vector3(2.16,.07,.12),"ffb651" if i%2 else "1f3650")
	for side in [-1,1]:
		for k in 3:
			var p:=Vector3(side*11.7,0,-4.4+k*4.7)
			y.box(p,Vector3(3.1,1.8,3.8),"283956")
			y.box(p+Vector3.UP,Vector3(3.24,.29,3.95),"435c82")
			y.box(p+Vector3.UP*1.2,Vector3(2.6,.29,3.4),"31479c")
			for j in 5:y.box(p+Vector3(-side*1.565,.42,j*.71-1.4),Vector3(.1,.24,.44),"ffc270" if j%2 else "637383",j%2==1)

func invasion(g,fx):
	fx.running=true
	fx.main_camera=g.cam.transform
	fx.kind="invasion"
	fx.age=0.
	var carrier:=Node3D.new()
	g.yard.add_child(carrier)
	var y=g.yard
	y.box(Vector3.ZERO,Vector3(10.,1.7,6.),"162238")
	for d in [-1,1]:
		y.box(Vector3(d*4.,-.5,0),Vector3(2.1,2.,7.2),"3b3848")
		# Landing bay rails, ribbed engine nacelles and paired running lights.
		y.box(Vector3(d*4.,-1.53,0),Vector3(1.72,.18,6.68),"252937")
		y.box(Vector3(d*4.,-1.64,2.14),Vector3(1.13,.06,1.74),"131827")
		for j in 7:
			y.box(Vector3(d*4.,-1.69,1.46+j*.22),Vector3(.91,.05,.088),"666675")
		y.box(Vector3(d*4.,-1.65,-1.23),Vector3(1.14,.1,2.64),"484e63")
		y.box(Vector3(d*4.,-1.71,-1.23),Vector3(.19,.035,1.94),"ff603c",true)
		y.box(Vector3(d*2.64,-1.1,0),Vector3(.46,.45,6.02),"4d586a")
		for k in 6:
			y.box(Vector3(d*2.12,-.94,k-.5-2.),Vector3(.56,.26,.56),"394559")
		y.box(Vector3(d*2.6,-1.35,0),Vector3(.2,.2,5.),"ed4932",true)
		for k in 5:y.box(Vector3(d*1.55,-.91,k-2),Vector3(1.36,.15,.09),"ff3128",true)
	y.flush(carrier)
	var foe:Node3D=g.units.e1
	var rest:=foe.position
	var focus:=rest+Vector3.UP*.56
	g.sound.extra("jet1",-8,.62)
	g.story.talk.radio("drop")
	var hit:=false
	while fx.age<7.3 and not g.skip:
		fx.age+=g.dt()
		var t:float=fx.age
		carrier.position=rest+Vector3(maxf(0.,2.-t)*2.,8.,minf(0.,1.75-t)*6.)
		foe.position=rest+Vector3.UP*(5.94*(1.-smoothstep(.97,2.01,t))-.23*sin(PI*smoothstep(2.,2.5,t)))
		if t>=2. and not hit:
			hit=true
			g.sound.extra("impact2",-4,.76)
		var low:Transform3D=Transform3D(Basis.IDENTITY,rest+Vector3(3.9,.59,5.)).looking_at(focus+Vector3.UP*4.9*(1.-smoothstep(1.,2.,t)))
		var shoulder:Transform3D=Transform3D(Basis.IDENTITY,g.units.K.position+Vector3(-2.8,1.68,3.85)).looking_at(focus.lerp(g.units.K.position,.56))
		var shot:=low.interpolate_with(shoulder,smoothstep(2.85,4.4,t))
		g.cam.transform=shot.interpolate_with(fx.main_camera,smoothstep(5.42,7.26,t))
		g.cam.v_offset=sin(t*95.)*.075*sin(PI*smoothstep(2.,2.42,t))
		await g.get_tree().process_frame
	carrier.free()
	foe.position=rest
	fx.end()
	g.sync_field()
