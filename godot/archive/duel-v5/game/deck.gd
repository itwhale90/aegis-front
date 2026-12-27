extends Node3D
var materials := {}
func block(p:Vector3,s:Vector3,c:String,energy:=0.0):
	var m := MeshInstance3D.new()
	var b := BoxMesh.new()
	b.size=s
	m.mesh=b
	if not materials.has(c):
		var a := StandardMaterial3D.new()
		a.albedo_color=Color(c)
		a.metallic=.42
		a.roughness=.84
		a.emission_enabled=energy>0
		a.emission=Color(c)
		a.emission_energy_multiplier=energy
		materials[c]=a
	m.material_override=materials[c]
	add_child(m)
	m.position=p
	return m

func _ready():
	var e := Environment.new()
	e.background_mode=Environment.BG_COLOR
	e.background_color=Color("101c38")
	e.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color=Color("bccaff")
	e.ambient_light_energy=.66
	e.tonemap_mode=Environment.TONE_MAPPER_ACES
	e.glow_enabled=true
	e.glow_intensity=.52
	e.glow_bloom=.025
	e.ssao_enabled=true
	e.fog_enabled=true
	e.fog_light_color=Color("334e78")
	e.fog_density=.012
	get_viewport().world_3d.environment=e
	for i in 2:
		var sun := DirectionalLight3D.new()
		add_child(sun)
		sun.rotation_degrees=Vector3(-48,-34,0) if i==0 else Vector3(-18,164,0)
		sun.light_color=Color("fff0de") if i==0 else Color("6cdfff")
		sun.light_specular=.08
		sun.light_energy=1.58 if i==0 else 1.35
		sun.shadow_enabled=i==0
		sun.directional_shadow_max_distance=24
	for x in range(-6,7):
		for z in range(-3,4):
			block(Vector3(x*2,-.11,z*2),Vector3(1.984,.22,1.982),"26354b" if (x+z)%2 else "233047")
		for side in [-1,1]:
			block(Vector3(x*2,.004,side*2.45),Vector3(1.88,.008,.028),"569bb0",.8)
			block(Vector3(x*2,.15,side*6),Vector3(1.98,.3,.5),"141d32")
			block(Vector3(x*2,.31,side*6),Vector3(1.44,.025,.09),"39caff",2.3)
			for j in 3:
				block(Vector3(x*2+j*.15,.006,side*2.7),Vector3(.07,.009,.26),"e29346",.4).rotation.y=.45
	var rng := RandomNumberGenerator.new()
	rng.seed=127
	for i in 68:
		var p := Vector3(rng.randf_range(-34,34),rng.randf_range(-6,7),-rng.randf_range(12,38))
		block(p,Vector3(2,15,2),"142039")
		for j in 5:
			block(p+Vector3(-.4,j*1.32,1.02),Vector3(.78,.074,.04),"638dc7",1.35)
		block(p+Vector3(0,7.6,0),Vector3(.12,.21,.12),"ff4020",2)
	for x in [-10,-6,6,10]:
		block(Vector3(x,2,-7),Vector3(.6,5,.7),"212939")
		block(Vector3(x,3,-6.62),Vector3(.12,2.6,.05),"56beff",5)
		block(Vector3(x,4.5,-7),Vector3(1.8,.12,.45),"a4cff9",2.65)
