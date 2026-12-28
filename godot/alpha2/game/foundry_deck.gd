extends RefCounted

# Bake the entire deck once per layout. One opaque surface and no per-frame noise.
const N:=32
var ink:Image
var origin:Vector2i
var random:=RandomNumberGenerator.new()
var melt:=FastNoiseLite.new()
var surface:ArrayMesh
var signature:=0

func rect(x:int,y:int,w:int,h:int,tint:String):
	ink.fill_rect(Rect2i(origin+Vector2i(x,y),Vector2i(w,h)),Color(tint))

func edge(d:Vector2i,start:int,depth:int,length:int,thick:int,tint:String):
	var off:=depth if d.x+d.y<0 else N-depth-thick
	if d.x==0:rect(start,off,length,thick,tint)
	else:rect(off,start,thick,length,tint)

func paint(yard,x:int,y:int):
	origin=Vector2i(x,y)*N
	var t:String=yard.tiles[y][x]
	var road:=t=="road" or t=="pad" or (t=="cover" and y in [9,10,15])
	var z:int=yard.heights[y][x]
	var steel:=t=="grate"
	var pit:=t=="furnace"
	var base:String=["919798","979c9b","909798","959a9a"][((x>>1)*3+(y>>1)*5)%4]
	if road:base="4b5359"
	elif steel:base="646f78"
	elif t=="stairs":base="697581"
	elif z>0:base="b3b8b5"
	if pit:
		var shades:=[Color("75251b"),Color("c93309"),Color("ff5900"),Color("ff9120"),Color("ffdf69")]
		for j in range(0,N,2):
			for i in range(0,N,2):
				var v:=absf(melt.get_noise_2d(origin.x+i,(origin.y+j)*1.6))
				ink.fill_rect(Rect2i(origin+Vector2i(i,j),Vector2i(2,2)),shades[clampi(4-int(v*10),0,4)])
		return
	rect(0,0,N,N,base)
	# Slab joints run over several cells. Grating is flush, ramps have broad treads.
	if not road:
		if x%3==0:rect(0,0,1,N,"737f84")
		if y%2==0:rect(0,0,N,1,"798487")
	if steel:
		for i in 8:rect(0,i*4,N,2,"394853")
		for i in 4:rect(i*8,0,1,N,"889097")
	if t=="stairs":
		var across:bool=(x>0 and yard.heights[y][x-1]>z) or (x+1<yard.width and yard.heights[y][x+1]>z)
		for i in 6:
			var d:=Vector2i.LEFT if across else Vector2i.UP
			edge(d,1,i*5+1,30,2,"acb4b4")
			edge(d,1,i*5+3,30,1,"394855")
	for i in 26:
		var stain:String=["454a4f","545d61"][(i%2)] if road else ["838b8d","a1a5a3"][i%2]
		rect(random.randi_range(1,27),random.randi_range(1,30),1+i%4,1,stain)
	for d in [Vector2i.UP,Vector2i.DOWN,Vector2i.LEFT,Vector2i.RIGHT]:
		var q:Vector2i=Vector2i(x,y)+d
		if q.x<0 or q.y<0 or q.x>=yard.width or q.y>=yard.height:
			edge(d,0,0,32,2,"39434c")
			edge(d,1,2,30,1,"ccaa70")
			continue
		var other:String=yard.tiles[q.y][q.x]
		var level:int=yard.heights[q.y][q.x]
		if road and other not in ["road","pad"] and not (other=="cover" and q.y in [9,10,15]):
			edge(d,0,0,32,2,"303941")
			edge(d,0,2,32,1,"f7be62")
			edge(d,0,7,32,2,"424a50")
		if road and other!="furnace" and ((d==Vector2i.DOWN and y==9) or (d==Vector2i.UP and y in [4,15,18]) or (d==Vector2i.LEFT and x==20)):
			edge(d,6,0 if y==9 else 15,18,2,"dedbc7")
		if other in ["depot","silo","relay","tank"] or level>z:
			edge(d,0,0,32,2,"46505a")
			edge(d,1,2,30,1,"636d73")
		if other=="furnace":
			edge(d,0,0,32,10,"744328")
			edge(d,0,0,32,8,"392d28")
			for i in 4:
				for j in 5:edge(d,i*8+j,2+j,4,1,"ffba42")
			edge(d,0,0,32,1,"ff9420")
		elif (level<z and other!="stairs" and t!="stairs"):
			edge(d,0,0,32,5,"2d3439")
			for i in 4:
				for j in 4:edge(d,i*8+j,1+j,4,1,"ffb638")
	if t=="floor" and (x*13+y*7)%9==0:
		rect(8,12,16,8,"677277")
		for i in 5:rect(9+3*i,13,2,6,"404e58")
	if t=="cover":
		rect(2,1,28,8,"48555c")
		for i in 3:rect(5+i*8,10,5,2,"dae6de")
	if t in ["tank","silo","relay","depot","wreck","rubble","fire"]:
		rect(1,3,30,29,"757f80")
		rect(3,4,26,27,"565f62")
		rect(5,5,22,21,"424b50")

func coolant(yard,center:Vector3,axis:Vector3,length:float):
	yard.pipe(center,axis,length,.18,"ad7953")
	for side in [-1,1]:
		var joint:Vector3=center+axis*(length*.5-.18)*side
		yard.pipe(joint,axis,.19,.23,"6d7573")
		yard.pipe(joint-Vector3.UP*.29,Vector3.UP,.55,.17,"845738")
		yard.box(joint-Vector3.UP*.25,Vector3(.5,.2,.5),"333b40")
	yard.pipe(center,axis,.21,.24,"373f46")

# Shared corner samples carry baked occlusion and reflected furnace light.
# Keep the tile centre at the exact height used by units and picking.
func corner_data(yard,x:int,y:int)->Vector3:
	var shade:=1.
	var heat:=0.
	var peak:=0.
	var low:=INF
	for j in range(maxi(0,y-1),mini(y+1,yard.height)):
		for i in range(maxi(0,x-1),mini(x+1,yard.width)):
			var tile:String=yard.tiles[j][i]
			if tile in ["depot","relay","silo"]:shade*=.77
			elif tile in ["cover","tank","rubble"]:shade*=.88
			if tile=="furnace":heat=1.
			peak=maxf(peak,yard.heights[j][i]*yard.LIFT)
			low=minf(low,yard.heights[j][i]*yard.LIFT)
	return Vector3(shade,heat,peak if peak>yard.LIFT else low)

func build(yard):
	var stamp:=hash([yard.tiles,yard.heights])
	if not surface or stamp!=signature:
		signature=stamp
		random.seed=721
		melt.frequency=.046
		var size:=Vector2i(yard.width,yard.height)
		ink=Image.create_empty(size.x*N,size.y*N,false,Image.FORMAT_RGB8)
		var st:=SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		var corners:Dictionary={}
		for j in size.y+1:
			for i in size.x+1:corners[Vector2i(i,j)]=corner_data(yard,i,j)
		for y in size.y:
			for x in size.x:
				paint(yard,x,y)
				var pit:bool=yard.tiles[y][x]=="furnace"
				var p:Vector3=yard.cell(x,y)
				if pit:p.y-=.65
				var steel:float=1. if yard.tiles[y][x] in ["grate","stairs"] else .38 if yard.tiles[y][x]=="road" else 0.
				var ramp:bool=yard.tiles[y][x]=="stairs"
				var quad:=[Vector2.ZERO,Vector2.RIGHT,Vector2.ONE,Vector2.DOWN]
				var order:=[0,1,2,0,2,3]
				if ramp:
					quad.append(Vector2(.5,.5))
					order=[0,1,4,1,2,4,2,3,4,3,0,4]
				for idx in order:
					var corner:Vector2=quad[idx]
					var data:Vector3=corners[Vector2i(x,y)+Vector2i(corner)] if idx!=4 else Vector3(1,0,p.y)
					var light:=data.x
					if data.z>p.y and not ramp:light*=.74
					var tint:=Color(light,light,light)
					if data.y>0:tint=Color(1.,.69,.39) if not pit else Color.WHITE
					var rise:float=(data.z-p.y)*.86 if ramp else 0.
					st.set_color(tint)
					st.set_uv2(Vector2(steel,float(pit)))
					st.set_uv((Vector2(x,y)+corner)/Vector2(size))
					st.set_normal(Vector3.UP)
					st.add_vertex(p+Vector3((corner.x-.5)*yard.STEP,rise,(corner.y-.5)*yard.STEP))
		ink.generate_mipmaps()
		var mat:=ShaderMaterial.new()
		mat.shader=preload("res://foundry_floor.gdshader")
		mat.set_shader_parameter("deck",ImageTexture.create_from_image(ink))
		st.set_material(mat)
		surface=st.commit()
		ink=null
	var mesh:=MeshInstance3D.new()
	mesh.mesh=surface
	mesh.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	yard.factory.add_child(mesh)
	yard.box(Vector3(0,-1.18,0),Vector3(yard.width*yard.STEP,0.94,yard.height*yard.STEP),"303943")
	for y in yard.height:
		for x in yard.width:
			var p:Vector3=yard.cell(x,y)
			if p.y>0:
				var top:=0. if yard.tiles[y][x]=="stairs" else p.y
				yard.box(p-Vector3.UP*(p.y-top*.5+.41),Vector3(2.248,top+.61,2.248),"4b5762")
			if yard.tiles[y][x]=="furnace":
				for i in 3:
					var a:=sin(x*47+y*59+i*17)
					var b:=cos(x*37+y*19+i*7)
					yard.box(p+Vector3(a*.83,-.626,b*.92),Vector3(.32+a*.17,.012,.08),"ff7211" if i%2 else "ffb520",true,b*.6)
				for d in [Vector2i.LEFT,Vector2i.RIGHT,Vector2i.UP,Vector2i.DOWN]:
					if yard.tiles[y+d.y][x+d.x]=="furnace":continue
					yard.box(p+Vector3(d.x*1.14,.035,d.y*1.14),Vector3(.10+abs(d.y)*2.15,.08,.10+abs(d.x)*2.15),"40251b")
					yard.box(p+Vector3(d.x*1.11,-.33,d.y*1.11),Vector3(.05+abs(d.y)*2.2,.66,.05+abs(d.x)*2.2),"8f4524")
	# Central service galleries. Pipes hug the pit, not the playable bridge.
	for z in [-1,1]:
		coolant(yard,Vector3(0,.26,z*9.39),Vector3.RIGHT,9.66)
		for side in [-1,1]:
			coolant(yard,Vector3(4.86*side,.26,z*5.66),Vector3.BACK,6.9)
			yard.box(Vector3(4.68*side,.45,z*2.62),Vector3(.53,1.05,.54),"27333c")
			yard.box(Vector3(4.68*side,1.03,z*2.62),Vector3(.43,.19,.44),"ffae51",true)
		yard.box(Vector3(0,-.24,z*2.26),Vector3(9.1,.18,.18),"ff8022",true)
		for i in range(-4,5):
			yard.box(Vector3(i*1.09,.16,z*2.21),Vector3(.13,.36,.16),"363d42")
		yard.box(Vector3(0,.34,z*2.21),Vector3(9,.09,.1),"e6a439")
	yard.flush(yard.factory)
