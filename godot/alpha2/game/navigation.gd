extends RefCounted

var ghost:Node3D
var source:Node3D
var paint:=StandardMaterial3D.new()
var moves:={}
var danger:=[]
var packet_key:Dictionary={}

func _init():
	paint.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	paint.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	paint.albedo_color=Color("edeadf85")
	paint.depth_draw_mode=BaseMaterial3D.DEPTH_DRAW_ALWAYS

func sync(g):
	if is_same(packet_key,g.packet.menu):return
	packet_key=g.packet.menu
	moves.clear()
	danger.clear()
	for m in packet_key.get("moves",[]):
		var tile:=Vector2i(m.x,m.y)
		if not moves.has(tile):moves[tile]=m
	for key in packet_key.get("threats",{}):
		var xy:PackedStringArray=key.split(",")
		danger.append({"x":int(xy[0]),"y":int(xy[1])})

func hide():
	if is_instance_valid(ghost):ghost.hide()

func show_at(g,m):
	var actor:Node3D=g.units[g.state.selected]
	if not is_instance_valid(source) or source!=actor or not is_instance_valid(ghost):
		if is_instance_valid(ghost):ghost.queue_free()
		ghost=Node3D.new()
		g.yard.add_child(ghost)
		source=actor
		# Snapshot visible armor once per selection. Mesh buffers stay shared.
		for part in g.fades[g.state.selected]:
			if not part is MeshInstance3D or not part.is_visible_in_tree():continue
			var copy:=MeshInstance3D.new()
			copy.mesh=part.mesh
			copy.transform=actor.global_transform.affine_inverse()*part.global_transform
			copy.material_override=paint
			copy.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			ghost.add_child(copy)
	ghost.position=g.yard.point(m)+Vector3.UP*g.lift(g.state.selected)
	ghost.rotation=actor.rotation
	var path:Array=m.get("path",[])
	var to:Dictionary=g.aim if not g.plan.is_empty() else m
	var start:Dictionary=m if not g.plan.is_empty() else (path[-2] if path.size()>1 else g.unit())
	if start.x!=to.x or start.y!=to.y:ghost.rotation.y=atan2(to.x-start.x,to.y-start.y)
	ghost.show()

func draw(g,h):
	sync(g)
	if g.threats:h.boundary(danger,Color("ff6159b8"))
	if not g.plan.is_empty():
		for option in packet_key.plans[g.plan.enemy]:h.mark(option,Color("ffad57a0"))
	var m:Dictionary=moves.get(g.preview_tile,{})
	if m.is_empty():return
	var points:Array=m.get("path",[])
	if points.size()<2:points=[g.unit(),m]
	for i in range(1,points.size()):
		var a:Vector2=g.board_pos(points[i-1])
		var b:Vector2=g.board_pos(points[i])
		var dir:=a.direction_to(b)
		var p:=a.lerp(b,.65)
		if m.jump:h.draw_dashed_line(a,b,Color("dbb6ff"),3,7)
		else:h.edge(a,b,h.TEXT,2.4)
		for side in [-1,1]:h.edge(p,p-dir*7+dir.orthogonal()*4*side,h.TEXT,2)
	h.mark(m,h.TEXT)
	var dest:Vector2=g.board_pos(m)
	for id in packet_key.get("threats",{}).get("%d,%d"%[m.x,m.y],[]):
		if g.state.units.has(id):h.draw_dashed_line(g.board_pos(g.state.units[id]),dest,Color("ff665ca8"),1.8,7)
	for id in m.get("targets",[]):
		if g.state.units.has(id):h.mark(g.state.units[id],h.GOLD)
