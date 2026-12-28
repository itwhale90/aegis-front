extends RefCounted

var ghost:Node3D
var source:Node3D
var paint:=StandardMaterial3D.new()
var moves:={}
var danger:=[]
var immediate:=[]
var overlap:=[]
var filtered_id:=""
var packet_key:Dictionary={}

func _init():
	paint.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	paint.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	paint.albedo_color=Color("edeadf85")
	paint.depth_draw_mode=BaseMaterial3D.DEPTH_DRAW_ALWAYS

func sync(g):
	if is_same(packet_key,g.packet.menu) and filtered_id==g.threat_source:return
	filtered_id=g.threat_source
	packet_key=g.packet.menu
	moves.clear()
	danger.clear()
	immediate.clear()
	overlap.clear()
	for m in packet_key.get("moves",[]):
		var tile:=Vector2i(m.x,m.y)
		if not moves.has(tile):moves[tile]=m
	for key in packet_key.get("threats",{}):
		if filtered_id!="" and not packet_key.threats[key].has(filtered_id):continue
		var xy:PackedStringArray=key.split(",")
		var tile:=Vector2i(int(xy[0]),int(xy[1]))
		var now:Array=packet_key.get("immediate",{}).get(key,[])
		danger.append(tile)
		if filtered_id=="" and now.size()>1:overlap.append(tile)
		if (filtered_id=="" and not now.is_empty()) or now.has(filtered_id):immediate.append(tile)
	# Cache edge topology per selection. Project only exposed edges when panning.
	danger=outline(danger)
	immediate=outline(immediate)

func outline(tiles:Array)->Array:
	var region:={}
	var edges:=[]
	for tile in tiles:region[tile]=true
	var dirs:=[Vector2i.UP,Vector2i.RIGHT,Vector2i.DOWN,Vector2i.LEFT]
	for tile in tiles:
		var sides:=[]
		for i in 4:
			if not region.has(tile+dirs[i]):sides.append(i)
		if not sides.is_empty():edges.append([tile,sides])
	return edges

func envelope(g,h,edges:Array,dashed:bool):
	var aiming:bool=not g.aim.is_empty()
	var ink:Color=h.DANGER_SOFT if dashed else h.DANGER
	if aiming:ink.a*=.38
	for pair in edges:
		var cell:Vector2i=pair[0]
		var v:PackedVector2Array=g.poly(cell.x,cell.y)
		for i in pair[1]:
			if dashed:h.draw_dashed_line(v[i],v[(i+1)%4],ink,1.6,5.)
			elif aiming:h.draw_line(v[i],v[(i+1)%4],ink,1.6,true)
			else:h.edge(v[i],v[(i+1)%4],ink,2.3)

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
	var aiming:bool=not g.aim.is_empty()
	if g.threats:
		envelope(g,h,danger,true)
		envelope(g,h,immediate,false)
		if filtered_id!="" and not aiming:h.mark(g.state.units[filtered_id],h.DANGER)
		for cell in overlap:
			var v:PackedVector2Array=g.poly(cell.x,cell.y)
			for f in [.33,.67]:
				h.draw_line(v[0].lerp(v[1],f),v[3].lerp(v[2],f),Color(h.DANGER,.18 if aiming else .6),1.7,true)
	if not g.plan.is_empty():
		for option in packet_key.plans[g.plan.enemy]:
			var alternate:Dictionary=moves.get(Vector2i(option.x,option.y),{})
			h.mark(option,Color(h.JUMP if alternate.get("jump",false) else h.WALK,.65))
	var m:Dictionary=moves.get(g.preview_tile,{})
	if m.is_empty():return
	var tile_color:Color=h.JUMP if m.jump else h.WALK
	h.draw_colored_polygon(g.poly(m.x,m.y),Color(tile_color,.35 if aiming else .23))
	var points:Array=m.get("path",[])
	if points.size()<2:points=[g.unit(),m]
	for i in range(1,points.size()):
		var a:Vector2=g.board_pos(points[i-1])
		var b:Vector2=g.board_pos(points[i])
		var dir:=a.direction_to(b)
		var p:=a.lerp(b,.65)
		# Only the final segment of a combined move is airborne.
		if m.jump and i==points.size()-1:h.draw_dashed_line(a,b,h.JUMP,3,7.)
		else:h.edge(a,b,h.TEXT,2.4)
		for side in [-1,1]:h.edge(p,p-dir*7+dir.orthogonal()*4*side,h.TEXT,2)
	h.mark(m,h.TEXT)
	# A pass-through attack can end on a different tile than the approach.
	var exit_cell:Dictionary=g.aim.get("event",{}).get("landing",m)
	var dest:Vector2=g.board_pos(exit_cell)
	var key:="%d,%d"%[exit_cell.x,exit_cell.y]
	var now:Array=packet_key.get("immediate",{}).get(key,[])
	var sources:Array=packet_key.get("threats",{}).get(key,[])
	var stationary:=0
	var mobile:=0
	for id in sources:
		if not g.state.units.has(id) or (filtered_id!="" and filtered_id!=id):continue
		if g.aim.get("changes",[]).any(func(c):return c.id==id and c.after==0):continue
		var enemy:Dictionary=g.state.units[id]
		var origin:Vector2=g.board_pos(enemy)
		var direct:bool=now.has(id)
		var ink:Color=h.DANGER if direct else h.DANGER_SOFT
		# Keep the aim clear of threat lines, especially after a blade pass.
		if aiming:
			if g.threats and id!=g.plan.get("enemy",""):
				h.draw_circle(origin+Vector2.UP*60.,4.,Color(ink,.65))
			continue
		if direct:stationary+=1
		else:mobile+=1
		if g.story.running:h.draw_dashed_line(origin,dest,ink,1.8,7.)
		elif direct:h.edge(origin,dest,ink,2.)
		elif sources.size()<=3 or filtered_id!="":h.draw_dashed_line(origin,dest,ink,1.8,7.)
		if not g.story.running:
			var head:=origin+Vector2.UP*60.
			h.draw_colored_polygon(PackedVector2Array([head+Vector2(-7,-7),head+Vector2(7,-7),head]),ink)
	if aiming:return
	if not g.story.running and stationary+mobile>0:
		var counts:=PackedStringArray()
		if stationary:counts.append("즉시 %d기"%stationary)
		if mobile:counts.append("이동 후 %d기"%mobile)
		var width:=240 if counts.size()==2 else 150
		var x:=clampf(dest.x-width*.5,8,1432-width)
		var y:=dest.y+33 if dest.y<620 else dest.y-114
		h.slab(Rect2(x,y,width,38),h.DARK)
		h.center(x,y+27,width,"  /  ".join(counts),h.DANGER,21)
	for id in m.get("targets",[]):
		if g.state.units.has(id):h.mark(g.state.units[id],h.RED)
