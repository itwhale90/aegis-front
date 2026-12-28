extends Node3D
const STEP=2.25
const LIFT=.45
var factory:Node3D
var blocks:={}
var props:={}
var tiles:Array
var heights:Array
var rng:=RandomNumberGenerator.new()
var batches:={}
var compact_yard:=not (OS.get_cmdline_user_args().has("--baseline") or OS.get_cmdline_user_args().has("--first-skin"))
var unit_box:BoxMesh
var surfaces:={}
var sparks:=[]
var flames:=[]
var map_key:=""
var backdrop:Node3D
var width:=0
var height:=0
var shadow:DirectionalLight3D
var economy:=false
var roen=preload("res://story/roen.gd").new()
var foundry:=false
var deck=preload("res://foundry_deck.gd").new()
var district:=""
var cars:={}

func sync_cars(s:Dictionary):
	var fleet:Dictionary=s.get("cars",{})
	for id in cars.keys():
		if not fleet.has(id):
			cars[id].free()
			cars.erase(id)
	for id in fleet:
		var c:Dictionary=fleet[id]
		if not cars.has(id):
			cars[id]=roen.shuttle(self)
			add_child(cars[id])
		var bus:Node3D=cars[id]
		bus.visible=not c.arrived and c.hp>0
		bus.scale=Vector3.ONE
		bus.position=point(c)
		bus.rotation.y=-PI*.5 if c.facing=="E" else 0.
		bus.get_node("Damage").visible=c.hp<c.max

func point(p)->Vector3:
	return Vector3((p.x-(width-1)*.5)*STEP,heights[int(p.y)][int(p.x)]*LIFT,(p.y-(height-1)*.5)*STEP)

func cell(x:int,y:int)->Vector3:return point({"x":x,"y":y})

func _ready():
	var e:=Environment.new()
	e.background_mode=Environment.BG_COLOR
	e.background_color=Color("203a53")
	e.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color=Color("c4dbff")
	e.ambient_light_energy=.49
	e.tonemap_mode=Environment.TONE_MAPPER_LINEAR if OS.has_feature("web") else Environment.TONE_MAPPER_ACES
	e.tonemap_exposure=.82
	e.glow_enabled=not OS.has_feature("web")
	e.glow_intensity=.14
	e.glow_bloom=.022
	e.fog_enabled=true
	e.fog_light_color=Color("4b6c93")
	e.fog_density=.0016
	get_viewport().world_3d.environment=e
	for i in 2:
		var sun:=DirectionalLight3D.new()
		add_child(sun)
		sun.rotation_degrees=Vector3(-47,-38,0) if i==0 else Vector3(-22,147,0)
		sun.light_color=Color("ffedcf") if i==0 else Color("89c4ff")
		sun.light_energy=.98 if i==0 else .61
		sun.light_specular=.13
		if i==0:shadow=sun
		sun.shadow_enabled=i==0 and not economy
		sun.directional_shadow_max_distance=90

func set_quality(light:bool):
	economy=light
	shadow.shadow_enabled=not light
	if is_instance_valid(air):air.set_quality(light)
	if district!="":roen.weather(light)
	for flame in flames:flame[0].visible=not light or flame[4]

func surround():
	if backdrop:backdrop.free()
	var sx:=width*STEP*.5
	var sy:=height*STEP*.5
	var rx:=ceili(sx/4.5)+6
	var rz:=ceili(sy/4.5)+6
	backdrop=Node3D.new()
	add_child(backdrop)
	if foundry:
		metal.shader=preload("res://foundry_steel.gdshader")
		air=preload("res://foundry_air.gd").new()
		backdrop.add_child(air)
		air.setup(economy)
		preload("res://foundry_border.gd").new().build(self,sx,sy)
		return
	rng.seed=511
	box(Vector3(0,-2,0),Vector3(2*sx+108,1,2*sy+108),"1d2c3a")
	for side in [-1,1]:
		for j in 3:
			box(Vector3(0,-.62,side*(sy+.9+.57*j)),Vector3(2*sx+6,.4,.38),"334458")
			box(Vector3(side*(sx+.6+.57*j),-.62,0),Vector3(.35,.4,2*sy+6),"334458")
		for x in range(-rx,rx+1):
			for z in range(-rz,rz+1):
				if (abs(x)<rx-4 and abs(z)<rz-4) or rng.randf()<.29 or sign(x)!=side:continue
				var h:=rng.randf_range(3,15) if abs(x)>rx-2 or abs(z)>rz-2 else rng.randf_range(1,4)
				var p:=Vector3(x*4.5,-1,z*4.5)
				box(p+Vector3.UP*h*.5,Vector3(4,h,4),"233447")
				box(p+Vector3.UP*h,Vector3(4.13,.15,4.13),"41576a")
				for k in range(1,int(h),2):
					box(p+Vector3(0,k,0),Vector3(4.01,.09,4.01),"284663",true)
				if rng.randf()<.5:
					box(p+Vector3.UP*(h+.5),Vector3(.18,1,.18),"182133")
					box(p+Vector3.UP*(h+1),Vector3(.16,.14,.16),"ff4930",true)
	flush(backdrop)

func box(p:Vector3,size:Vector3,color:String,lit:=false,yaw:=0.0,pitch:=0.0):
	if not batches.has(lit):batches[lit]=[]
	var basis:=Basis(Vector3.UP,yaw)
	if pitch!=0.:basis=basis*Basis(Vector3.RIGHT,pitch)
	batches[lit].append([Transform3D(basis.scaled_local(size),p),Color(color) if OS.has_feature("web") else Color(color).srgb_to_linear()])

var conduits:Array=[]
var tube:CylinderMesh
var open_pipe:CylinderMesh
var building_meshes:Dictionary={}
var metal:=ShaderMaterial.new()
var air:Node3D


func pipe(p:Vector3,axis:Vector3,length:float,radius:float,tint:String):
	if tube==null:
		tube=CylinderMesh.new()
		tube.radial_segments=8
		tube.rings=0
		tube.top_radius=1.
		tube.bottom_radius=1.
		tube.height=1.
		open_pipe=tube.duplicate()
		open_pipe.cap_top=false
		open_pipe.cap_bottom=false
	var basis:=Basis(Quaternion(Vector3.UP,axis.normalized()))
	conduits.append([Transform3D(basis.scaled_local(Vector3(radius,length,radius)),p),Color(tint) if OS.has_feature("web") else Color(tint).srgb_to_linear()])

# Static kits share geometry, while each building can still retract or be destroyed.
func foundry_building(kind:String,node:Node3D,pos:Vector3):
	if not building_meshes.has(kind):
		preload("res://foundry_structures.gd").new().build(self,kind,Vector3.ZERO)
		var st:=SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		var base:=0
		if not unit_box:unit_box=BoxMesh.new()
		for group in [batches.get(false,[]),batches.get(true,[]),conduits]:
			if group.is_empty():continue
			var mesh:Mesh=tube if is_same(group,conduits) else unit_box
			var arrays:=mesh.surface_get_arrays(0)
			for spec in group:
				var xf:Transform3D=spec[0]
				var normal:=xf.basis.inverse().transposed()
				var tint:Color=spec[1]
				if not OS.has_feature("web"):tint=tint.lerp(tint.linear_to_srgb(),.36)
				var lamp:=is_same(group,batches.get(true))
				for j in arrays[Mesh.ARRAY_VERTEX].size():
					st.set_normal((normal*arrays[Mesh.ARRAY_NORMAL][j]).normalized())
					st.set_color(tint)
					st.set_uv(Vector2(float(lamp)*2.,0.))
					st.add_vertex(xf*arrays[Mesh.ARRAY_VERTEX][j])
				for j in arrays[Mesh.ARRAY_INDEX]:st.add_index(base+j)
				base+=arrays[Mesh.ARRAY_VERTEX].size()
		st.set_material(metal)
		building_meshes[kind]=st.commit()
		conduits.clear()
		batches.clear()
	var visual:=MeshInstance3D.new()
	visual.mesh=building_meshes[kind]
	if (roundi(pos.x)+roundi(pos.z))%2:visual.rotation.y=PI
	node.add_child(visual)

func flush(parent:Node3D):
	if not conduits.is_empty():batches["tube"]=conduits
	for key in batches:
		var lit:bool=key is bool and key
		var multi:=MultiMesh.new()
		multi.transform_format=MultiMesh.TRANSFORM_3D
		multi.use_colors=true
		if compact_yard and unit_box==null:unit_box=BoxMesh.new()
		multi.mesh=open_pipe if key is String else unit_box if compact_yard else BoxMesh.new()
		multi.instance_count=batches[key].size()
		for i in multi.instance_count:
			var spec:Array=batches[key][i]
			multi.set_instance_transform(i,spec[0])
			multi.set_instance_color(i,spec[1])
		var node:=MultiMeshInstance3D.new()
		node.multimesh=multi
		var mat:StandardMaterial3D=surfaces.get(lit)
		if mat==null:
			mat=StandardMaterial3D.new()
			mat.vertex_color_use_as_albedo=true
			mat.roughness=.84
			if lit:
				mat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
				mat.albedo_color=Color(1.75,1.75,1.75)
			if compact_yard:surfaces[lit]=mat
		if lit:node.cast_shadow=0
		node.material_override=metal if foundry and not lit and (key is String or parent==backdrop) else mat
		parent.add_child(node)
	batches.clear()
	conduits.clear()

func building(kind:String,pos:Vector3):
	var node:=Node3D.new()
	node.position=pos
	factory.add_child(node)
	blocks[node]=pos
	if foundry:
		foundry_building(kind,node,pos)
		return
	var h:=1.62 if kind=="depot" else 2.57
	box(Vector3.UP*h*.5,Vector3(1.8,h,1.74),"263547")
	for side in [-1,1]:
		box(Vector3(0,h*.48,.88*side),Vector3(1.42,h*.73,.05),"526478")
		for k in 5:box(Vector3(0,.23+.175*k,side*.93),Vector3(1.24,.115,.04),"35465b")
		box(Vector3(0,h-.31,.93*side),Vector3(1.32,.073,.04),"57c9eb",true)
		for edge in [-1,1]:box(Vector3(.86*edge,h*.5,.86*side),Vector3(.14,h,.14),"a98852")
	box(Vector3.UP*h,Vector3(1.92,.19,1.9),"86929a")
	box(Vector3.UP*(h+.12),Vector3(1.6,.1,1.58),"253448")
	for k in 7:box(Vector3(.2*k-.62,h+.19,0),Vector3(.11,.08,1.15),"556679")
	if kind!="depot":
		for x in [-.44,.44]:
			box(Vector3(x,h+.62,0),Vector3(.31,1.22,.31),"606b74")
			box(Vector3(x,h+1.12,0),Vector3(.34,.11,.34),"f98f35",true)
	flush(node)

func build(s:Dictionary):
	var place:String=s.get("scenario","")
	if place not in ["ST-P00","ST-P01","ST-P02"]:place=""
	var use_deck:bool=s.get("scenario","")=="frontier"
	var stamp:=str(hash([s.tiles,s.heights,place,use_deck]))
	if stamp==map_key:return
	map_key=stamp
	if factory:factory.free()
	factory=Node3D.new()
	add_child(factory)
	blocks.clear()
	props.clear()
	sparks.clear()
	flames.clear()
	rng.seed=74
	tiles=s.tiles
	heights=s.heights
	if height!=tiles.size() or width!=tiles[0].size() or district!=place or foundry!=use_deck:
		foundry=use_deck
		sync_cars({})
		district=place
		height=s.tiles.size()
		width=s.tiles[0].size()
		if district=="":
			surround()
		else:
			if backdrop:backdrop.free()
			backdrop=Node3D.new()
			add_child(backdrop)
			roen.surround(self)
	if district!="":
		roen.street(self,s.cars)
		return
	if foundry:deck.build(self)
	for y in height:
		for x in width:
			var p:=cell(x,y)
			var tile:String=tiles[y][x]
			if not foundry:
				var deep:=1.3+p.y
				var road:=tile=="road"
				var pit:=tile=="furnace"
				box(p-Vector3.UP*(deep*.5+.065),Vector3(2.248,deep,2.248),"384757")
				if pit:
					box(p-Vector3.UP*.056,Vector3(2.22,.05,2.22),"e74108",true)
					for n in 24:box(p+Vector3(rng.randf_range(-.94,.94),-.022,rng.randf_range(-.96,.96)),Vector3(.23,.024,.13),"ffb522",true)
				else:
					var color:String=["74838e","82919b","7b8995"][(x*3+y*7+x*y)%3]
					if road:color="374657"
					if tile=="high":color="7f8d9c"
					box(p-Vector3.UP*.045,Vector3(2.222,.09,2.222),color)
					if not road:
						for side in [-1,1]:
							box(p+Vector3(.96*side,.003,.97),Vector3(.06,.008,.06),"384957")
					if (x+3*y)%7==0 and not road:
						for i in 6:box(p+Vector3(i*.09-.25,.004,.75),Vector3(.055,.008,.23),"4a5a69")
				if road:
					var horizontal:bool=(x>0 and tiles[y][x-1]=="road") or (x+1<width and tiles[y][x+1]=="road")
					var vertical:bool=(y>0 and tiles[y-1][x]=="road") or (y+1<height and tiles[y+1][x]=="road")
					for side in [-1,1]:
						if horizontal and vertical:
							box(p+Vector3(side*.92,.01,.0),Vector3(.31,.01,.055),"dadac4")
							box(p+Vector3(0,.01,side*.92),Vector3(.055,.01,.31),"dadac4")
						elif vertical:
							box(p+Vector3(.94*side,.005,0),Vector3(.048,.01,2.24),"deb260")
							box(p+Vector3(0,.005,side*.55),Vector3(.046,.012,.68),"dadac4")
						else:
							box(p+Vector3(0,.005,.94*side),Vector3(2.24,.01,.048),"deb260")
							box(p+Vector3(side*.55,.005,0),Vector3(.68,.012,.046),"dadac4")
				if s.scenario=="ST-01-01":
					# Yellow chevrons on the service pit. Exit stripes face out of the yard.
					if y==4 and x in [4,5]:
						for side in [-1,1]:
							for n in 6:box(p+Vector3(.31*n-.78,.024,.77*side),Vector3(.135,.024,.33),"ffc35f",false,-.41)
					if s.exits.any(func(q):return q.x==x and q.y==y):
						for n in 6:
							var offset:=Vector3(.33*n-.83,.024,.93)
							if x==0:offset=Vector3(-.93,.024,offset.x)
							box(p+offset,Vector3(.18,.025,.22),"60e8d0",true,.32)
				if tile in ["stairs","grate"]:
					for k in 9:box(p+Vector3(0,.02,k*.235-.94),Vector3(1.87,.066,.145),"536572")
				if tile=="high" or pit:
					for d in [Vector2i.LEFT,Vector2i.RIGHT,Vector2i.UP,Vector2i.DOWN]:
						var xx:int=x+d.x
						var yy:int=y+d.y
						if xx>=0 and xx<width and yy>=0 and yy<height and (tiles[yy][xx]==tile or not pit and heights[yy][xx]>=heights[y][x]):continue
						for k in 10:
							box(p+Vector3(d.x*1.035+d.y*(k-4.5)*.217,.028,d.y*1.035+d.x*(k-4.5)*.217),Vector3(.175,.066,.2),"192334" if k%2 else "ffb634",false,.24)
			var prop:=tile in ["cover","tank","rubble","wreck"]
			var origin:=p
			# Keep movable props independent without splitting the static ground at every prop.
			var ground:=batches
			if prop:
				if compact_yard:batches={}
				else:flush(factory)
				p=Vector3.ZERO
			match tile:
				"cover":
					box(p+Vector3(0,.28,-.77),Vector3(1.7,.56,.38),"485461")
					box(p+Vector3(0,.53,-.77),Vector3(1.8,.14,.41),"b1b5ae")
					for side in [-1,1]:box(p+Vector3(.61*side,.36,-.77),Vector3(.2,.51,.44),"f0ad3d")
				"tank":
					for side in [-1,1]:
						box(p+Vector3(.38*side,.64,0),Vector3(.66,1.28,1.06),"aa4735")
						for h in [.2,1.14]:box(p+Vector3(.38*side,h,0),Vector3(.69,.12,1.11),"32323c")
				"rubble","wreck":
					for k in 13:
						var h:=rng.randf_range(.09,.34)*(2 if tile=="wreck" else 1)
						box(p+Vector3(rng.randf_range(-.7,.7),h*.4,rng.randf_range(-.63,.63)),Vector3(.42,h,.5),"645951" if k%2 else "948570",false,k*.73)
				"fire":
					box(p,Vector3(1.6,.04,1.6),"533531")
					for k in 7:box(p+Vector3(rng.randf_range(-.5,.5),.11,rng.randf_range(-.5,.5)),Vector3(.21,.25,.23),"ff650a",true)
					sparks.append(p)
					fire(p)
				"pad":
					for d in [-1,1]:
						box(p+Vector3(.52*d,.02,0),Vector3(.19,.04,1.48),"ffc951",true)
					box(p+Vector3.UP*.02,Vector3(1,.04,.2),"ffc951",true)
			if prop:
				var obstacle:=Node3D.new()
				factory.add_child(obstacle)
				obstacle.position=origin
				props[obstacle]=origin
				flush(obstacle)
				if compact_yard:batches=ground
		if compact_yard and y%4==3:flush(factory)
	flush(factory)
	for y in height:
		for x in width:
			if tiles[y][x] in ["depot","relay","silo"]:building(tiles[y][x],cell(x,y))
	if compact_yard:_update_flames()

func fire(p:Vector3):
	if sparks.size()>12:return
	var light:=OmniLight3D.new()
	light.position=p+Vector3.UP*.54
	light.omni_range=2.7
	light.light_color=Color("ff661e")
	light.light_energy=1.42
	factory.add_child(light)
	var groups:={}
	for j in 17:
		if compact_yard:
			# Three identical-material groups per tile. Air remains visible in economy mode.
			var group:int=2 if j%4==1 else j%2
			if not groups.has(group):
				var batch:=MultiMeshInstance3D.new()
				var mesh:=MultiMesh.new()
				mesh.transform_format=MultiMesh.TRANSFORM_3D
				if unit_box==null:unit_box=BoxMesh.new()
				mesh.mesh=unit_box
				mesh.instance_count=[9,4,4][group]
				batch.multimesh=mesh
				var surface:=StandardMaterial3D.new()
				surface.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
				surface.albedo_color=Color(2.3,1.1,.19) if j%2 else Color(2.3,.31,.035)
				batch.material_override=surface
				batch.visible=not economy or group==2
				batch.cast_shadow=0
				factory.add_child(batch)
				groups[group]=batch
			flames.append([groups[group],p+Vector3(rng.randf_range(-.53,.53),.09,rng.randf_range(-.4,.4)),rng.randf_range(.79,1.6),rng.randf(),group==2,j>>1 if group==0 else j>>2])
			continue
		var flame:=MeshInstance3D.new()
		var mat:=StandardMaterial3D.new()
		mat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_color=Color(2.3,1.1,.19) if j%2 else Color(2.3,.31,.035)
		flame.material_override=mat
		flame.mesh=BoxMesh.new()
		flame.visible=not economy or j%4==1
		flame.cast_shadow=0
		factory.add_child(flame)
		flames.append([flame,p+Vector3(rng.randf_range(-.53,.53),.09,rng.randf_range(-.4,.4)),rng.randf_range(.79,1.6),rng.randf(),j%4==1])
var flame_clock:=0.
func _process(delta):
	if not visible:return
	flame_clock+=delta
	_update_flames()

func _update_flames():
	for entry in flames:
		var n:Node3D=entry[0]
		if not n.visible:continue
		var t:=fposmod(flame_clock*entry[2]+entry[3],1.)
		var air:bool=entry[4]
		var size:=maxf(.003,(.052 if air else .25)*(1.-t))
		var dims:=Vector3(size,size*(1.15 if air else 2.65),size)
		var pos:Vector3=entry[1]+Vector3(.29*t*t,t*(1.64 if air else .97),.08*t)
		var rot:=Vector3(.17,t*1.55,-.3*t)
		if compact_yard:
			(n as MultiMeshInstance3D).multimesh.set_instance_transform(entry[5],Transform3D(Basis.from_euler(rot).scaled_local(dims),pos))
		else:
			n.scale=dims
			n.position=pos
			n.rotation=rot
