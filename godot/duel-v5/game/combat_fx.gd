extends MeshInstance3D

var geo := ImmediateMesh.new()
var mat := StandardMaterial3D.new()
var trails := [[],[],[],[],[],[],[],[]]
var nozzle_power:=0.0
var ports:Array=[]
var jet_slots:=2
func exhaust(anchors:Array,power:float):
	nozzle_power=power
	ports=anchors
	jet_slots=maxi(2,anchors.size())
	while trails.size()<jet_slots:trails.append([])
	for k in jet_slots:
		var line:Array=trails[k]
		if power<.01 or k>=anchors.size():
			line.clear()
			continue
		var pos:Vector3=anchors[k].global_position
		if line.size()>0 and pos.distance_to(line.back()[0])<.012:
			line.back()[0]=pos
		else:trace(k,pos)

var bursts := []
var filings:=[]
var scars:=[[],[]]
var grit:=RandomNumberGenerator.new()

func grind(k:int,p:Vector3,v:float,dt:float):
	p.y=.019
	var line:Array=scars[k]
	if line.is_empty() or p.distance_to(line.back()[0])>.031:
		line.append([p,time])
		for n in ceili(dt*240*v):
			var velocity:=Vector3(-grit.randf_range(1.6,7.2),grit.randf_range(.38,2.6),grit.randf_range(-1.3,1.3))
			filings.append([p,velocity*(.4+.6*v),time,grit.randf_range(.16,.44)])

func scrape():
	for line in scars:
		for k in range(1,line.size()):
			var a:Vector3=line[k][0]
			var b:Vector3=line[k-1][0]
			var heat:=exp(-3*(time-float(line[k][1])))
			ray(a,b,.023,Color(1,.21,.025,.12+.84*heat),1)
			ray(a,b,.008,Color(1,.84,.35,heat),1)
	for f in filings.duplicate():
		var age:float=time-f[2]
		if age>f[3]:
			filings.erase(f)
			continue
		var v:Vector3=f[1]
		var p:Vector3=f[0]+age*v-Vector3.UP*age*age*7
		p.y=.025+absf(p.y)*(.32 if p.y<0 else 1.0)
		var k:float=1-age/f[3]
		var tail:=p-(v-Vector3.UP*age*14)*.034
		tail.y=maxf(.021,tail.y)
		ray(p,tail,.019*k,Color(1,.39,.04,k))
		ray(p,p.lerp(tail,.52),.009*k,Color(1,.94,.61,k))
var time := 0.0
var cam: Camera3D
var blue := Color("22bcff")
var gold := Color("ff912b")
var white := Color("fffde0")
var eye: Vector3

func _ready():
	mesh = geo
	cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	mat.vertex_color_use_as_albedo = true
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED

func clear():
	nozzle_power=0
	ports=[]
	time=0
	grit.seed=42
	for line in trails:
		line.clear()
	bursts.clear()
	filings.clear()
	for mark in scars:mark.clear()
	geo.clear_surfaces()

func trace(i:int,p:Vector3):
	while trails.size()<=i:trails.append([])
	var line:Array = trails[i]
	if line.is_empty() or p.distance_to(line.back()[0]) > .012:
		line.append([p,time])

func burst(p:Vector3,dir:Vector3,power:=1.0):
	bursts.append([p,dir,time,power])

func vertex(p:Vector3,c:Color):
	geo.surface_set_color(c)
	geo.surface_add_vertex(p)

func ray(a:Vector3,b:Vector3,w:float,c:Color,end:float=0.0):
	var n := (b-a).cross(eye).normalized()*w
	var tail := Color(c,c.a*end)
	vertex(a-n,c)
	vertex(a+n,c)
	vertex(b+n*end,tail)
	vertex(b+n*end,tail)
	vertex(b-n*end,tail)
	vertex(a-n,c)

func ring(p:Vector3,axis:Vector3,r:float,width:float,c:Color):
	var u := axis.cross(Vector3(.31,.57,.71)).normalized()*r
	for i in 40:
		ray(p+u.rotated(axis,i*TAU/40),p+u.rotated(axis,(i+1)*TAU/40),width,c,1)

func draw_frame(dt:float):
	time += dt
	eye = cam.global_basis.z
	geo.clear_surfaces()
	geo.surface_begin(Mesh.PRIMITIVE_TRIANGLES,mat)
	if nozzle_power>=.01:
		for port in ports:
			if not port.has_meta("exhaust_axis"):continue
			var axis:Vector3=port.get_meta("exhaust_axis")
			var jet:Vector3=(port.global_basis*axis).normalized()*.38*nozzle_power
			var p:Vector3=port.global_position
			ray(p,p+jet,.066*nozzle_power,blue)
			ray(p,p+jet*.64,.029*nozzle_power,white)
	for i in trails.size():
		var line:Array = trails[i]
		var life := .155 if i>=jet_slots else .215
		while line.size() and time-line[0][1]>life:
			line.pop_front()
		for j in range(1,line.size()):
			var a:Vector3 = line[j][0]
			var b:Vector3 = line[j-1][0]
			var k:float = 1-(time-line[j][1])/life
			if i<jet_slots:k*=nozzle_power
			var color := gold if i>=jet_slots else blue
			if i<jet_slots and j==line.size()-1:
				ray(a,a+(b-a).normalized()*.27,.066*k,Color(.84,.94,1,k))
			for scale_factor in [1.0,.52,.22]:
				ray(a,b,k*.15*scale_factor,Color(color,k*.23),.94)
			ray(a,b,.024*k,Color(white,k),.94)
			if i>=jet_slots:
				ray(a,a+(b-a).normalized()*.42*k,.052*k,Color(gold,.32*k))
			else:
				var offset := Vector3.UP*sin(j*38.2)*.046*k
				ray(a+offset,b+offset,.009*k,Color(blue,k))
	scrape()
	for event in bursts.duplicate():
		var age:float = time-event[2]
		if age>.72:
			bursts.erase(event)
			continue
		var p:Vector3 = event[0]
		var d:Vector3 = event[1]
		var flash := maxf(0,1-age/.18)*minf(1,event[3])
		var fade:float = pow(1-age/.72,2)*event[3]
		var r:float = (1-exp(-age*6))*event[3]
		ring(p,d,.1+r,.018*fade,Color(white,fade))
		if p.y<1.85:ring(Vector3(p.x,.055,p.z),Vector3.UP,1.65*r,.034*fade,Color(gold,fade))
		for i in 48:
			var v := cam.global_basis.x.rotated(eye,TAU*i/48)
			ray(p+v*.025,p+v*flash*(1.34 if i%12==0 else .47),.045*flash,Color(gold,flash*.6))
			var speed := .45+fmod(i*1.618,1.15)
			var axis := (v+d*sin(i*4.1)+Vector3.UP*.26).normalized()
			var q := p+axis*r*speed-Vector3.UP*age*age*3
			q.y = .07+absf(q.y-.07)
			ray(q,q-axis*speed*(.04+fade*.38),.021*fade,Color(gold,fade))
			ray(q,q-axis*.07,.009*fade,Color(white,fade))
		for k in 14:
			var dir := Vector3(cos(k*2.4),.4+sin(k*4.7)*.7,sin(k*2.4))
			var pos := p+dir*r*1.6-Vector3.UP*age*age*4
			pos.y=.045+absf(pos.y-.045)
			var edge := Vector3.UP.rotated(dir.normalized(),k+age*14)*fade*.1
			ray(pos,pos+edge,.032*fade,Color(gold,fade),.52)
		ray(p,p+d*flash*1.5,.085*flash,white)
		ray(p,p-d*flash*1.9,.055*flash,white)
	ray(Vector3.ZERO,Vector3.ZERO,0,Color.TRANSPARENT)
	geo.surface_end()
