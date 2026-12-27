extends RefCounted
## The street and the convoy share the normal Yard batched materials and tile
## transform. Nothing in this layer moves the logical cars or decides a hit.
const STEP=2.25
const BLUE="3455b8"
const GOLD="e8bc60"
const IVORY="f2f0e9"
const STEEL="21354b"
const LAMP="ffb351"
const AQUA="52e6cb"
var rain:MultiMeshInstance3D

func weather(light:bool):
	if is_instance_valid(rain):
		rain.multimesh.visible_instance_count=150 if light else -1

func surround(yard):
	var sx:float=yard.width*STEP*.5
	var sz:float=yard.height*STEP*.5
	var plaza:bool=yard.district=="ST-P01"
	var rng:=RandomNumberGenerator.new()
	rng.seed=156
	yard.box(Vector3(0,-2.1,0),Vector3(145,1,145),"1c2c40")
	for d in [-1,1]:
		# Lower river embankment and track the viewer sees beyond the play grid.
		for j in range(-6,7):
			for edge in [Vector3(d*(sx+4.1),-.95,j*2.48),Vector3(j*2.48,-.95,d*(sz+4.1))]:
				if plaza and absf(edge.x)<4.1 and edge.z>sz:continue
				if edge.x>sx and absf(edge.z)<3:continue
				yard.box(edge,Vector3(2.43,1.08,2.43),"2a3c4a")
				yard.box(edge+Vector3.UP*.56,Vector3(2.18,.07,2.18),"34485a")
		for offset in range(-6,7,2):
			if abs(offset)<2:continue
			var lamp:=Vector3(d*(sx+1.4),0,offset*2.3)
			yard.box(lamp,Vector3(.098,2.65,.098),"203043")
			yard.box(lamp+Vector3.UP*1.4,Vector3(.24,.41,.24),"a36a3c",true)
			yard.box(lamp+Vector3.UP*1.66,Vector3(.33,.15,.33),"273144")
	# Quays and bollards. Keep the centre of the southern avenue clear for
	# Leonis' entrance and the train platform clear beyond the northern gate.
	for d in [-1,1]:
		for i in 3:
			yard.box(Vector3(d*(sx+.35+.62*i),-.28-.24*i,0),Vector3(.58,.5,sz*2+4),"495d71")
			yard.box(Vector3(0,-.28-.24*i,d*(sz+.35+.62*i)),Vector3(sx*2,.5,.58),"495d71")
		for i in range(-5,6):
			if abs(i)<2:continue
			for p in [Vector3(i*STEP,0,d*(sz+.14)),Vector3(d*(sx+.14),0,i*STEP)]:
				yard.box(p,Vector3(.18,.58,.18),STEEL)
				yard.box(p+Vector3.UP*.26,Vector3(.17,.055,.17),LAMP,true)
	# Bell towers with illuminated slit windows and stepped slate roofs.
	for ix in range(-8,9):
		for iz in range(-8,9):
			var x:=ix*5.4
			var z:=iz*5.4
			var gap:=maxf(absf(x)-sx,absf(z)-sz)
			if gap<6 or absf(z)<4 or (plaza and z<0 and z>-21):continue
			if absf(x)<6 and z<32:continue
			var h:=minf(rng.randf_range(4.,16.),gap*.58)
			var p:=Vector3(x,-1.6,z)
			var stone:String=["2b3f54","29384c","314458"][rng.randi_range(0,2)]
			yard.box(p+Vector3.UP*h*.5,Vector3(4.55,h,4.31),stone)
			yard.box(p+Vector3.UP*h,Vector3(4.73,.22,4.5),"4a5d71")
			yard.box(p+Vector3.UP*(h+.32),Vector3(4.32,.53,4.02),STEEL)
			if rng.randf()<.29:
				for k in 3:
					var w:=3.8-k*.88
					yard.box(p+Vector3.UP*(h+.8+.46*k),Vector3(w,.52,w),"273a57")
				yard.box(p+Vector3.UP*(h+2.52),Vector3(.13,1,.13),"637082")
				yard.box(p+Vector3.UP*(h+3),Vector3(.13,.12,.13),LAMP,true)
			for k in range(1,int(h),2):
				yard.box(p+Vector3.UP*k,Vector3(4.57,.51,4.34),"14283c")
				if rng.randf()<.4:
					yard.box(p+Vector3(signf(x)*-2.3,k,0),Vector3(.04,.31,1.25),"915535",true)
					yard.box(p+Vector3(.72,k,signf(z)*-2.19),Vector3(.86,.32,.05),"915535",true)
	if plaza:
		station(yard,sz)
		yard.box(Vector3(0,-.5,sz+8),Vector3(6.71,.99,16),"344858")
		for d in [-1,1]:
			yard.box(Vector3(2.91*d,.002,sz+8),Vector3(.095,.02,16),"8996a0")
			for j in 8:
				yard.box(Vector3(1.08*d,.008,sz+1+j*2),Vector3(.08,.012,1.21),"7d8a96")
		yard.box(Vector3(0,.004,sz+.41),Vector3(5.89,.015,.17),IVORY)
		wreck(yard,Vector3(-6.7,-.36,sz+3.86),rng)
	else:
		if yard.district=="ST-P00":station(yard,sz)
		else:
			for d in [-1,1]:viaduct(yard,sz,d)
		wreck(yard,Vector3(3.2,-.36,sz+3.97),rng)
	wreck(yard,Vector3(-sx-4.02,-.36,-4.4),rng)
	# The approach to the eastern gate is kept at road level on both boards.
	var ez:=STEP*.5 if plaza else 0.
	yard.box(Vector3(sx+8,-.51,ez),Vector3(16,1.,4.4),"344858")
	for d in [-1,1]:
		yard.box(Vector3(sx+8,.0,ez+1.45*d),Vector3(16,.02,.073),"bd9357")
		var gate:=Vector3(sx+3,0,ez+2.46*d)
		yard.box(gate,Vector3(1.13,4.,1.25),STEEL)
		yard.box(gate+Vector3.UP*1.45,Vector3(1.19,.68,1.3),BLUE)
		yard.box(gate+Vector3.UP*1.84,Vector3(1.21,.07,1.31),GOLD)
		yard.box(gate+Vector3(-.6,1.,0),Vector3(.14,.24,.89),AQUA,true)
	yard.flush(yard.backdrop)
	if yard.district!="ST-P00":drizzle(yard,sx,sz,rng)

func wreck(yard,p:Vector3,rng:RandomNumberGenerator):
	# Armour and broken weapon on the outer quays, away from targetable cells.
	yard.box(p,Vector3(2.52,.08,1.68),"1c2533",false,.41)
	yard.box(p+Vector3(0,.19,0),Vector3(1.47,.49,1.1),"2b2d39",false,.4)
	yard.box(p+Vector3(.36,.51,.08),Vector3(.61,.26,.91),"703840",false,.48)
	yard.box(p+Vector3(-.58,.44,.39),Vector3(.45,.28,.58),"483b41",false,.27)
	yard.box(p+Vector3(.8,.19,.65),Vector3(1.62,.21,.28),"1b2535",false,.56)
	yard.box(p+Vector3(1.1,.27,.58),Vector3(.58,.31,.35),"56434a",false,.56)
	for i in 13:
		var a:=rng.randf_range(-PI,PI)
		var q:=p+Vector3(cos(a)*1.36,.075,sin(a)*.88)
		yard.box(q,Vector3(.23,.14,.17),"43404a",false,a)
		if i%3==0:yard.box(q+Vector3.UP*.11,Vector3(.08,.07,.09),"ec5816",true)

func station(yard,sz:float):
	# A lit passenger train frames the north end of the evacuation route.
	var base:=Vector3(0,0,-sz-4.15)
	yard.box(base+Vector3(0,-.48,1.6),Vector3(61,.9,5.2),"46586b")
	for d in [-1,1]:
		yard.box(base+Vector3(0,-.4,2.52*d),Vector3(45,1.1,1.96),"536579")
		yard.box(base+Vector3(0,.17,1.61*d),Vector3(45,.04,.073),"c5a46a")
		yard.box(base+Vector3(0,.02,.71*d),Vector3(45,.07,.14),"788692")
	for j in range(-2,3):
		var p:=base+Vector3.RIGHT*8*j
		yard.box(p+Vector3.UP*.38,Vector3(7.83,.65,1.7),STEEL)
		yard.box(p+Vector3.UP*1.09,Vector3(7.86,1.23,1.93),"bac5c8")
		yard.box(p+Vector3.UP*.65,Vector3(7.91,.33,1.97),"334e91")
		yard.box(p+Vector3.UP*1.77,Vector3(7.72,.22,1.74),"687b8d")
		yard.box(p+Vector3.UP*1.94,Vector3(5,.16,1.18),"415568")
		for k in 10:
			var q:=p+Vector3(-3.15+k*.7,1.17,0)
			yard.box(q,Vector3(.56,.51,1.99),STEEL)
			if k%3!=1:yard.box(q,Vector3(.47,.35,2.02),"bd8041",true)
	for d in [-1,1]:
		var p:=base+Vector3(8*d,0,-5)
		yard.box(p,Vector3(11.8,6,3.35),"374a59")
		yard.box(p+Vector3.UP*3.14,Vector3(12.13,.34,3.64),"9c9d92")
		yard.box(p+Vector3.UP*3.41,Vector3(11.8,.33,3.3),"2a427b")
		for k in range(-4,5):
			yard.box(p+Vector3(1.2*k,1.4,1.7),Vector3(.72,2.24,.22),"17273b")
			yard.box(p+Vector3(1.2*k,1.4,1.83),Vector3(.36,1.75,.06),"8f6446",true)

func viaduct(yard,sz:float,d:int):
	var p:=Vector3(0,0,d*(sz+7.8))
	yard.box(p+Vector3.UP*3.26,Vector3(86,.53,5.72),"3e556c")
	yard.box(p+Vector3.UP*3.59,Vector3(86,.16,5.62),"21364e")
	for side in [-1,1]:
		yard.box(p+Vector3(0,3.71,side*2.6),Vector3(86,.55,.38),"5a7187")
		yard.box(p+Vector3(0,3.1,side*2.87),Vector3(86,.1,.02),"9d6a31",true)
	for k in range(-5,6):
		var q:=p+Vector3.RIGHT*k*8
		yard.box(q+Vector3.UP*.25,Vector3(1.68,4.5,3),"495d71")
		yard.box(q+Vector3.UP*2.64,Vector3(2.67,.72,4.77),"647284")
		for side in [-1,1]:
			yard.box(q+Vector3(side*1.75,3.71,0),Vector3(1.45,.1,.07),"9ba5b2")
			yard.box(q+Vector3(0,3.91,side*2.6),Vector3(.42,.21,.44),LAMP,true)

func street(yard,fleet:Dictionary):
	var plaza:bool=yard.district=="ST-P01"
	for z in yard.height:
		for x in yard.width:
			var p:Vector3=yard.cell(x,z)
			var track:bool=yard.tiles[z][x]=="road" or (yard.district=="ST-P00" and z in [2,4])
			var shade:String=["697b87","647381","6b7882"][(x*7+z*5+x*z)%3]
			yard.box(p+Vector3.DOWN*.83,Vector3(STEP,1.59,STEP),"253448")
			yard.box(p+Vector3.DOWN*.045,Vector3(2.214,.09,2.214),"364b60" if track else shade)
			if track:
				var crossing:bool=plaza and x==5 and z in [4,5]
				var along_z:bool=plaza and x==5
				for d in [-1,1]:
					if crossing:
						yard.box(p+Vector3(.9*d,.015,.93 if z==5 else -.93),Vector3(.35,.02,.065),"c6cabc")
					elif along_z:
						yard.box(p+Vector3(.97*d,.014,0),Vector3(.053,.016,2.23),"c6cabc")
					else:
						if not plaza or (z==4 and d<0) or (z==5 and d>0):
							yard.box(p+Vector3(0,.014,.97*d),Vector3(2.23,.016,.053),"c6cabc")
						else:
							yard.box(p+Vector3(0,.014,1.075*d),Vector3(1.12,.016,.035),"caac74")
				if plaza and ((z==2 and x==5) or (x in [3,7] and z in [4,5])):
					for k in range(-3,4):
						var stripe:=Vector3(.234*k,.016,0) if along_z else Vector3(0,.016,.234*k)
						yard.box(p+stripe,Vector3(.129,.018,.64) if along_z else Vector3(.64,.018,.129),"8d9ba4")
			else:
				for d in [-1,1]:
					yard.box(p+Vector3(.96*d,.004,.93),Vector3(.057,.012,.067),"3b505f")
				if (x+5*z)%4==1:
					for k in 5:yard.box(p+Vector3(-.89+k*.114,.012,.86),Vector3(.063,.02,.18),"405464")
			# Rain pools catch a few short, broken highlights.
			if (x*3+z*5)%7<2:
				yard.box(p+Vector3(.0,.006,.21),Vector3(1.3,.01,.57),"2c3f57" if track else "5c717f",false,.08)
				for k in 4:
					var offset:=Vector3(.17*sin(float(k)*2.1),.018,.33-.106*k)
					yard.box(p+offset,Vector3(.25+k*.087,.01,.036),"526777" if track else "859aa5",false,.08)
	if yard.district=="ST-P00":preload("res://story/south.gd").streets(yard)
	var exits:={}
	for car in fleet.values():
		var p:Vector3=yard.point(car.exit)
		if exits.has(p):continue
		exits[p]=true
		var north:bool=car.exit.y==0
		for r in [-1,1]:
			var right:=Vector3.RIGHT if north else Vector3.BACK
			yard.box(p+right*r*.91+Vector3.UP*.07,Vector3(.126,.083,2.01) if north else Vector3(2.01,.083,.126),AQUA,true)
		var forward:=Vector3.FORWARD if north else Vector3.RIGHT
		yard.box(p+forward*.82+Vector3.UP*.043,Vector3(1.7,.041,.14) if north else Vector3(.14,.041,1.7),IVORY)
	yard.flush(yard.factory)
	for z in yard.height:
		for x in yard.width:
			if yard.tiles[z][x]=="depot":outpost(yard,yard.cell(x,z),x+3*z)

func outpost(yard,p:Vector3,index:int):
	var base:=Node3D.new()
	base.position=p
	yard.factory.add_child(base)
	yard.blocks[base]=p
	var h:=1.22+.29*(index%4)
	var roof:String=["284478","344d67","24395b"][index%3]
	yard.box(Vector3.UP*.16,Vector3(2.13,.32,2.13),STEEL)
	yard.box(Vector3.UP*h*.5,Vector3(1.93,h,1.93),"83919a")
	yard.box(Vector3.UP*(h*.58),Vector3(1.97,h*.51,1.97),"273e58")
	yard.box(Vector3.UP*h,Vector3(2.04,.17,2.04),"a4aaa8")
	yard.box(Vector3.UP*(h+.12),Vector3(2.02,.09,2.02),"b39557")
	for d in [-1,1]:
		for side in [-1,1]:
			yard.box(Vector3(.91*d,h*.5,.91*side),Vector3(.24,h,.24),"b0bbc0")
			yard.box(Vector3(.31*d,h*.58,.992*side),Vector3(.081,h*.49,.08),"6e8090")
			yard.box(Vector3(.992*side,h*.58,.31*d),Vector3(.08,h*.49,.081),"6e8090")
		for k in range(-1,2):
			var on:bool=(index+k)%3!=0
			yard.box(Vector3(.55*k,h*.62,.993*d),Vector3(.31,h*.24,.05),"935a26" if on else "374d6f",on)
			yard.box(Vector3(.993*d,h*.62,.55*k),Vector3(.05,h*.24,.31),"50687a")
	yard.box(Vector3.UP*(h+.24),Vector3(1.98,.18,1.98),roof)
	if index%3==0:
		# Royal-blue civil guard posts with the winged sword.
		yard.box(Vector3.UP*(h+.38),Vector3(1.72,.13,1.72),BLUE)
		yard.box(Vector3.UP*(h+.50),Vector3(.11,.06,1.14),GOLD)
		yard.box(Vector3(0,h+.50,.16),Vector3(.64,.065,.107),GOLD)
		for d in [-1,1]:
			for i in 3:
					yard.box(Vector3(.35*d,h+.50,.42-.14*i),Vector3(.58-i*.11,.06,.078),GOLD,false,-d*.51)
	elif index%3==1:
		yard.box(Vector3.UP*(h+.39),Vector3(1.32,.16,1.59),"475970")
		for k in 6:
			yard.box(Vector3(.19*k-.475,h+.54,0),Vector3(.095,.19,1.4),roof)
	else:
		for k in 4:
			var w:=1.65-.4*k
			yard.box(Vector3.UP*(h+.4+.16*k),Vector3(w,.16,1.89-.13*k),roof)
		yard.box(Vector3(.44,h+.94,-.53),Vector3(.3,.69,.3),"44505e")
	yard.flush(base)

func shuttle(yard)->Node3D:
	var bus:=Node3D.new()
	yard.box(Vector3(0,.25,0),Vector3(1.02,.29,1.91),STEEL)
	yard.box(Vector3(0,.63,0),Vector3(1.17,.75,1.85),IVORY)
	yard.box(Vector3(0,.49,0),Vector3(1.19,.18,1.88),BLUE)
	yard.box(Vector3(0,.81,-.93),Vector3(1.1,.4,.055),"122536")
	yard.box(Vector3(0,.82,-.962),Vector3(.91,.24,.023),"486873")
	yard.box(Vector3(0,.82,-.982),Vector3(.044,.28,.022),STEEL)
	yard.box(Vector3(0,.43,-.965),Vector3(.51,.19,.05),"1c2338")
	for k in 3:yard.box(Vector3(0,.37+.057*k,-1.),Vector3(.41,.015,.03),"8194a5")
	yard.box(Vector3(0,.27,-.95),Vector3(1.13,.098,.109),"506376")
	yard.box(Vector3(0,1.04,.015),Vector3(1.13,.13,1.87),"c4cece")
	yard.box(Vector3(0,1.12,.13),Vector3(.78,.059,.93),BLUE)
	yard.box(Vector3(0,1.16,.13),Vector3(.149,.034,.67),IVORY)
	yard.box(Vector3(0,1.16,.13),Vector3(.57,.032,.154),IVORY)
	for d in [-1,1]:
		for k in 4:
			var q:=Vector3(d*.593,.79,.656-.43*k)
			yard.box(q,Vector3(.035,.31,.38),"24394e")
			yard.box(q+Vector3.UP*.066,Vector3(.04,.078,.31),"b48a48",true)
		yard.box(Vector3(.44*d,.43,-.959),Vector3(.23,.13,.063),"ffffbe",true)
		yard.box(Vector3(.45*d,.44,.963),Vector3(.15,.12,.083),"ff5522",true)
		yard.box(Vector3(.39*d,1.13,-.68),Vector3(.214,.06,.205),STEEL)
		yard.box(Vector3(.39*d,1.201,-.68),Vector3(.157,.096,.159),"dd7111",true)
		yard.box(Vector3(.639*d,.838,-.854),Vector3(.148,.06,.054),STEEL)
		yard.box(Vector3(.705*d,.81,-.854),Vector3(.068,.171,.11),STEEL)
		for sign_z in [-1,1]:
			# Four intersecting bars form one octagon in the vehicle's static batch.
			for k in 4:
				yard.box(Vector3(d*.53,.212,.63*sign_z),Vector3(.21,.421,.177),"152234",false,0.,k*PI*.25)
				yard.box(Vector3(d*.635,.212,.63*sign_z),Vector3(.038,.232,.095),"526274",false,0.,k*PI*.25)
			yard.box(Vector3(d*.659,.212,.63*sign_z),Vector3(.028,.101,.101),STEEL)
	yard.flush(bus)
	var damage:=Node3D.new()
	damage.name="Damage"
	bus.add_child(damage)
	yard.box(Vector3(.22,1.12,-.57),Vector3(.46,.1,.57),"3a3c43",false,.24)
	yard.box(Vector3(.34,1.2,-.64),Vector3(.23,.09,.23),"aa461e",true)
	yard.flush(damage)
	return bus

func drizzle(yard,sx:float,sz:float,rng:RandomNumberGenerator):
	# One draw for all rain. World-space motion keeps the showers aligned
	# through camera rotation without a CPU update for each individual drop.
	rain=MultiMeshInstance3D.new()
	var multi:=MultiMesh.new()
	multi.transform_format=MultiMesh.TRANSFORM_3D
	var streak:=BoxMesh.new()
	streak.size=Vector3(.026,.47,.026)
	multi.mesh=streak
	multi.instance_count=730
	for i in multi.instance_count:
		var p:=Vector3(rng.randf_range(-sx-2,sx+2),rng.randf_range(0,9),rng.randf_range(-sz-2,sz+6))
		multi.set_instance_transform(i,Transform3D(Basis(Vector3.BACK,.19),p))
	rain.multimesh=multi
	rain.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var mat:=ShaderMaterial.new()
	mat.shader=Shader.new()
	mat.shader.code="""
shader_type spatial;
render_mode unshaded, shadows_disabled, depth_draw_never;
void vertex() {
	float y=MODEL_MATRIX[3].y;
	float dy=mod(y-TIME*14.,9.)-y;
	VERTEX+=vec3(0.,dy,0.);
}
void fragment() {
	ALBEDO=vec3(.63,.8,.98);
	ALPHA=.14;
}
"""
	rain.material_override=mat
	yard.backdrop.add_child(rain)
	weather(yard.economy)
