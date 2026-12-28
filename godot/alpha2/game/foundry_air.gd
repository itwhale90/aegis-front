extends Node3D
# One transparent batch. Heat and drifting dust move entirely in the vertex shader.
var mist:MultiMesh
var low_count:int

const AIR_SHADER:="""
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, fog_disabled;
uniform sampler2D curl : filter_linear_mipmap, repeat_disable;
varying vec4 tone;

void vertex(){
	float seed = INSTANCE_CUSTOM.x;
	float span = INSTANCE_CUSTOM.y;
	float dust = INSTANCE_CUSTOM.z;
	float age = fract(TIME * INSTANCE_CUSTOM.w + seed);
	float sway = sin(age * 5.5 + seed * 17.0);
	vec3 drift = vec3(age*(0.56 + 0.29*sway),age,age*0.23*sway)*span;
	drift.x += dust*age*span;
	vec4 eye = MODELVIEW_MATRIX*vec4(drift,1.0);
	float width = mix(span*(0.26+age*0.83),0.075+seed*0.095,dust);
	eye.xy += VERTEX.xy*width;
	POSITION = PROJECTION_MATRIX*eye;
	float fade = smoothstep(0.0,.22,age)*(1.0-smoothstep(.35,1.0,age));
	vec3 steam = mix(vec3(.99,.59,.32),vec3(.65,.77,.85),smoothstep(.0,.52,age));
	tone = vec4(mix(steam,vec3(1.45,.65,.18),dust),fade*mix(.20,.88,dust));
}
void fragment(){
	ALBEDO = tone.rgb;
	ALPHA = texture(curl,UV).r*tone.a;
}
"""

func setup(light:bool):
	if mist:
		set_quality(light)
		return
	var texture:=Image.create_empty(64,64,false,Image.FORMAT_R8)
	var noise:=FastNoiseLite.new()
	noise.frequency=.087
	noise.fractal_octaves=3
	for y in 64:
		for x in 64:
			var r:=Vector2(x-31.5,y-31.5).length()/32.
			var alpha:=(1.-smoothstep(.12,.96,r))*clampf(.67+noise.get_noise_2d(x,y)*.78,.12,1.)
			texture.set_pixel(x,y,Color(alpha,0,0))
	texture.generate_mipmaps()
	var mat:=ShaderMaterial.new()
	mat.shader=Shader.new()
	mat.shader.code=AIR_SHADER
	mat.set_shader_parameter("curl",ImageTexture.create_from_image(texture))
	var points:Array[Vector3]=[]
	var specs:Array[Color]=[]
	var rng:=RandomNumberGenerator.new()
	rng.seed=18042
	for pass_id in 2:
		for side in 4:
			var sx:=1. if side<2 else -1.
			var sz:=1. if side%2==0 else -1.
			var frame:=Basis(Vector3.UP,side*PI*.5)
			var span:=27. if side%2==0 else 22.5
			var depth:=22.5 if side%2==0 else 27.
			var vent:=Vector3(4.86*sx,.45,8.8*sz)
			var mill:=frame*Vector3(span*.47+pass_id*2.6,6.63+pass_id*1.36,depth+15.1)
			var outlet:=frame*Vector3(-span*.32,.08,depth+2.7)
			var phase:=float(side)*.227+pass_id*.125
			for j in 4:
				points.append(mill)
				specs.append(Color(fposmod(phase+j*.25,1.),5.6,0,.195))
				points.append(vent)
				specs.append(Color(fposmod(phase+j*.25,1.),2.05,0,.35))
				points.append(outlet)
				specs.append(Color(fposmod(phase+j*.25,1.),3.95,0,.26))
			for j in 12:
				points.append(Vector3(rng.randf_range(-4.3,3.5),.13,rng.randf_range(2.6,8.6)*sz))
				specs.append(Color(rng.randf(),rng.randf_range(.8,2.7),1.,rng.randf_range(.26,.54)))
		if pass_id==0:low_count=points.size()
	mist=MultiMesh.new()
	mist.transform_format=MultiMesh.TRANSFORM_3D
	mist.use_custom_data=true
	mist.mesh=QuadMesh.new()
	mist.instance_count=points.size()
	mist.custom_aabb=AABB(Vector3(-50,-3,-48),Vector3(100,24,96))
	for i in points.size():
		mist.set_instance_transform(i,Transform3D(Basis.IDENTITY,points[i]))
		mist.set_instance_custom_data(i,specs[i])
	var batch:=MultiMeshInstance3D.new()
	batch.multimesh=mist
	batch.material_override=mat
	batch.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(batch)
	set_quality(light)

func set_quality(light:bool):
	if mist:mist.visible_instance_count=low_count if light else -1
