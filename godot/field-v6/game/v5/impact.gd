extends Node3D
var bits:=[]
var rng:=RandomNumberGenerator.new()
func _ready():
	visible=false
	rng.seed=76
	for i in 86:
		var dust:=i>=58
		var piece:=MeshInstance3D.new()
		var size:=rng.randf_range(.035,.175)
		if dust:
			piece.mesh=QuadMesh.new()
			var smoke:=ShaderMaterial.new()
			smoke.shader=preload("res://v5/dust.gdshader")
			piece.material_override=smoke
			piece.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		else:
			var mesh:=BoxMesh.new()
			mesh.size=Vector3(size,.49*size,.81*size)
			piece.mesh=mesh
			var mat:=StandardMaterial3D.new()
			mat.albedo_color=Color("536681") if i%3 else Color("242936")
			mat.metallic=.58
			mat.roughness=.55
			piece.material_override=mat
		add_child(piece)
		var dir:=Vector3.RIGHT.rotated(Vector3.UP,i*2.4)
		bits.append([piece,dir*rng.randf_range(.8,3.6),rng.randf_range(1.9,6.3),rng.randf_range(.0,.12),dust])
func show_at(age:float):
	visible=age>=0 and age<2.1
	if not visible:return
	for item in bits:
		var p:MeshInstance3D=item[0]
		var dir:Vector3=item[1]
		var force:float=item[2]
		var t:float=age-item[3]
		p.visible=t>=0
		if t<0:continue
		if item[4]:
			var r:=1-exp(-t*3.4)
			p.position=dir*(.19+.64*r)+Vector3.UP*(.045+force*.11*r)
			p.scale=Vector3(1.35,.83,1)*(.16+r*1.24)
			p.material_override.set_shader_parameter("opacity",.69*smoothstep(0,.07,t)*(1-smoothstep(.17,1.56,t)))
			p.material_override.set_shader_parameter("phase",force*5+t*2)
		else:
			var duration:=force/8.4
			var u:=minf(t,duration)
			var h:=u*(force-8.4*u)
			if t>duration:
				u=minf(t-duration,duration*.32)
				h=u*(force*.32-8.4*u)
			p.position=dir*(.09+minf(t,duration*1.39))+Vector3.UP*(.046+h)
			p.rotation=Vector3(force,12,-9)*minf(t,duration*1.39)
			p.scale=Vector3.ONE*maxf(.001,1-smoothstep(1.1,1.95,t))
