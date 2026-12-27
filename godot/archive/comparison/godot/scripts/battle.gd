extends Node3D

const State = preload("res://scripts/battle_state.gd")
const Model = preload("res://assets/regulus.glb")
const TIP = Vector3(0.78, -0.34, 0.7)
var state = State.new()
var world: Node3D
var camera: Camera3D
var viewport: SubViewport
var container: SubViewportContainer
var actor: Node3D
var model: Node3D
var player: AnimationPlayer
var weapon: Node3D
var target_dummy: Node3D
var target_label: Label3D
var player_label: Label3D
var marks: Node3D
var fx: Node3D
var status: Label
var stats: Label
var fps: Label
var buttons: Dictionary = {}
var clip_name := ""
var clock := 0.0
var effects := preload("res://scripts/combat_fx.gd").new()
var enhanced := true
var nozzles := []
var shot := false

func focus(point:Vector3,weight:float,angle:float,kick:=0.0):
	if not enhanced: return
	var center := Vector3(3.5,0,2.8).lerp(point,weight)
	var yaw := camera_angle+angle*weight
	camera.size = lerpf(float(state.spec.cameraSize),4.85,weight)
	camera.position = center+Vector3(sin(yaw)*13,13-weight*7,cos(yaw)*13)
	camera.look_at(center)
	camera.position += camera.basis.x*kick

var camera_angle := 0.62
var demo_running := false
var frame_times: Array[float] = []
var warmup := 0.0
var test_mode := false

func _ready() -> void:
	test_mode = "--autotest" in OS.get_cmdline_user_args()
	_make_viewport()
	_make_world()
	world.add_child(effects)
	effects.cam = camera
	for id in ["nozzleL","nozzleR"]:
		nozzles.append(model.find_child(id,true,false))
	_make_hud()
	_update_ui("빈 청록 칸을 클릭해 이동하세요. 표적 옆에서 창 공격이 가능합니다.")
	if test_mode:
		call_deferred("_autotest")

func _make_viewport() -> void:
	container = SubViewportContainer.new()
	container.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	container.stretch = true
	container.stretch_shrink = 2
	container.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	container.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(container)
	viewport = SubViewport.new()
	viewport.size = Vector2i(640, 400)
	viewport.own_world_3d = true
	viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	container.add_child(viewport)
	world = Node3D.new()
	viewport.add_child(world)

func _material(color: Color, transparent := false) -> StandardMaterial3D:
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	material.roughness = 0.9
	if transparent:
		material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	return material

func _box(parent: Node3D, position_value: Vector3, size: Vector3, color: Color, transparent := false) -> MeshInstance3D:
	var mesh := MeshInstance3D.new()
	var shape := BoxMesh.new()
	shape.size = size
	mesh.mesh = shape
	mesh.material_override = _material(color, transparent)
	mesh.position = position_value
	parent.add_child(mesh)
	return mesh

func _world_point(cell: Vector2i) -> Vector3:
	return Vector3(cell.x * float(state.spec.tileSize), 0.08, cell.y * float(state.spec.tileSize))

func _make_world() -> void:
	var environment := WorldEnvironment.new()
	var settings := Environment.new()
	settings.background_mode = Environment.BG_COLOR
	settings.background_color = Color("0b1822")
	settings.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	settings.ambient_light_color = Color("b5c8dd")
	settings.ambient_light_energy = 0.8
	settings.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	environment.environment = settings
	world.add_child(environment)
	var light := DirectionalLight3D.new()
	light.rotation_degrees = Vector3(-55, -35, 0)
	light.light_energy = 1.6
	world.add_child(light)
	camera = Camera3D.new()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.size = float(state.spec.cameraSize)
	camera.current = true
	world.add_child(camera)
	_set_camera()
	var floor_node := Node3D.new()
	floor_node.name = "Board"
	world.add_child(floor_node)
	for y in int(state.spec.height):
		for x in int(state.spec.width):
			var p := _world_point(Vector2i(x, y))
			p.y = -0.05
			_box(floor_node, p, Vector3(1.32, 0.1, 1.32), Color("233943") if (x+y)%2 == 0 else Color("1c303a"))
	for obstacle in state.spec.obstacles:
		var p := _world_point(state.point(obstacle))
		p.y = 0.28
		_box(floor_node, p, Vector3(1.05, 0.65, 1.05), Color("566266"))
		_box(floor_node, p+Vector3(0, 0.35, 0), Vector3(0.9, 0.06, 0.16), Color("d1a66c"))
	marks = Node3D.new()
	marks.name = "RangeHighlights"
	world.add_child(marks)
	fx = Node3D.new()
	fx.name = "TransientEffects"
	world.add_child(fx)
	actor = Node3D.new()
	actor.name = "RegulusActor"
	world.add_child(actor)
	model = Model.instantiate()
	model.scale = Vector3.ONE * float(state.spec.modelScale)
	actor.add_child(model)
	var outline := ShaderMaterial.new()
	outline.shader = preload("res://scripts/outline.gdshader")
	for mesh in model.find_children("*", "MeshInstance3D", true, false):
		if mesh.name.begins_with("Jet_"):
			continue
		for surface in mesh.mesh.get_surface_count():
			var source = mesh.get_active_material(surface)
			if source:
				var copy = source.duplicate()
				copy.next_pass = outline
				mesh.set_surface_override_material(surface, copy)
	var animation_players = model.find_children("*", "AnimationPlayer", true, false)
	assert(not animation_players.is_empty(), "GLB must import its AnimationPlayer")
	player = animation_players[0]
	player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	weapon = model.find_child("lance", true, false)
	assert(weapon != null, "Shared lance attachment must import")
	actor.position = _world_point(state.cell)
	actor.rotation.y = PI/2
	player_label = _label("REGULUS · HP 6/6", Color("a8edd7"))
	world.add_child(player_label)
	target_dummy = Node3D.new()
	target_dummy.name = "TrainingTarget"
	target_dummy.position = _world_point(state.target)
	world.add_child(target_dummy)
	_box(target_dummy, Vector3(0, 0.12, 0), Vector3(0.7, 0.24, 0.7), Color("463b42"))
	_box(target_dummy, Vector3(0, 0.63, 0), Vector3(0.52, 0.8, 0.52), Color("ac6e64"))
	_box(target_dummy, Vector3(-0.275, 0.65, 0), Vector3(0.05, 0.28, 0.3), Color("ffcca0"))
	target_label = _label("TARGET · HP 6/6", Color("f7c4ad"))
	world.add_child(target_label)

func _label(value: String, color: Color) -> Label3D:
	var label := Label3D.new()
	label.text = value
	label.font = ThemeDB.fallback_font
	label.font_size = 32
	label.pixel_size = 0.006
	label.modulate = color
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	label.no_depth_test = true
	return label

func _set_camera() -> void:
	var center := Vector3(3.5, 0, 2.8)
	camera.position = center + Vector3(sin(camera_angle)*13, 13, cos(camera_angle)*13)
	camera.look_at(center)

func _make_hud() -> void:
	var layer := CanvasLayer.new()
	layer.layer = 10
	add_child(layer)
	var font := FontVariation.new()
	font.base_font = preload("res://assets/NotoSansKR.ttf")
	font.variation_opentype = {0x77676874: 520}
	var top := PanelContainer.new()
	top.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	top.offset_left = 18
	top.offset_top = 16
	top.offset_right = -18
	top.offset_bottom = 108
	layer.add_child(top)
	var header := VBoxContainer.new()
	top.add_child(header)
	header.add_theme_constant_override("separation", 5)
	var title := Label.new()
	title.text = "AEGIS  /  GODOT 4.8 · 6×5 전장"
	title.add_theme_font_size_override("font_size", 23)
	header.add_child(title)
	var detail := Label.new()
	detail.text = "레귤루스 R15 · 원본 GLB/6개 클립 공유 · 이동 3 / 창 피해 2 / 피격 1"
	header.add_child(detail)
	fps = Label.new()
	header.add_child(fps)
	var bottom := PanelContainer.new()
	bottom.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	bottom.offset_left = 18
	bottom.offset_right = -18
	bottom.offset_top = -168
	bottom.offset_bottom = -16
	layer.add_child(bottom)
	var content := VBoxContainer.new()
	content.add_theme_constant_override("separation", 10)
	bottom.add_child(content)
	stats = Label.new()
	content.add_child(stats)
	var controls := HFlowContainer.new()
	controls.add_theme_constant_override("h_separation", 9)
	content.add_child(controls)
	for item in [["demo", "전체 데모"], ["attack", "창 공격 · 2"], ["hit", "피격 재생 · 1"], ["turn", "다음 턴"], ["reset", "초기화"], ["camera", "시점 회전"], ["fx", "연출 ON"], ["capture", "화면 저장"]]:
		var button := Button.new()
		button.text = item[1]
		button.custom_minimum_size = Vector2(120, 38)
		button.pressed.connect(_button.bind(item[0]))
		buttons[item[0]] = button
		controls.add_child(button)
	status = Label.new()
	status.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	content.add_child(status)
	for panel in [top, bottom]:
		panel.add_theme_font_override("font", font)
		var theme := Theme.new()
		theme.default_font = font
		theme.default_font_size = 16
		panel.theme = theme

func _button(id: String) -> void:
	if state.phase != "idle" or demo_running:
		return
	match id:
		"demo": await _demo()
		"attack": await _attack()
		"hit": await _hit()
		"turn":
			state.next_turn()
			_update_ui("다음 턴 · 이동과 공격이 다시 가능합니다.")
		"reset": _reset()
		"fx":
			enhanced = not enhanced
			buttons.fx.text = "연출 ON" if enhanced else "연출 OFF"
			effects.clear()
		"camera":
			camera_angle += PI/2
			_set_camera()
		"capture":
			if OS.has_feature("web"):
				JavaScriptBridge.download_buffer(get_viewport().get_texture().get_image().save_png_to_buffer(),"regulus.png")
				return
			await _capture("manual")
			_write_metrics()
			_update_ui("evidence 폴더에 화면과 실행 기록을 저장했습니다.")

func _unhandled_input(event: InputEvent) -> void:
	if state.phase != "idle" or demo_running:
		return
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT and event.pressed:
		var p := container.get_local_mouse_position() * Vector2(viewport.size) / container.size
		var origin := camera.project_ray_origin(p)
		var hit = Plane(Vector3.UP, 0).intersects_ray(origin, camera.project_ray_normal(p))
		if hit == null:
			return
		var destination := Vector2i(roundi(hit.x/float(state.spec.tileSize)), roundi(hit.z/float(state.spec.tileSize)))
		if destination == state.target:
			_update_ui("창 공격 가능 · 예상 피해 2" if state.can_attack() else "표적은 사거리 밖입니다. 인접한 청록 칸으로 이동하세요.")
		else:
			await _move(destination)

func _sample(id: String, phase: float) -> void:
	if clip_name != id:
		assert(player.has_animation(id), "Missing imported clip: " + id)
		player.play(id)
		clip_name = id
	var length := player.get_animation(id).length
	player.seek(clampf(phase, 0, 0.9999) * length, true)

func _process(delta: float) -> void:
	effects.draw_frame(delta)
	clock += delta
	warmup += delta
	if warmup > 2 and delta < 0.25 and frame_times.size() < 12000:
		frame_times.append(delta*1000)
	if not is_instance_valid(player):
		return
	if state.phase == "idle":
		_sample("hover", fmod(clock, 2.4)/2.4)
		actor.position = _world_point(state.cell)
	player_label.position = actor.position + Vector3(0, 2.1, 0)
	target_label.position = _world_point(state.target) + Vector3(0, 1.45, 0)
	fps.text = "FPS %d   |   렌더링 %d×%d → 최근접 확대   |   프레임 샘플 %d" % [Engine.get_frames_per_second(), viewport.size.x, viewport.size.y, frame_times.size()]

func _move(destination: Vector2i) -> void:
	shot = false
	var path := state.begin_move(destination)
	if path.is_empty():
		_update_ui("이동 불가 · 장애물·표적·이동 예산 또는 행동 상태를 확인하세요.")
		return
	_update_ui("부스터 점화 → 경로 비행 → 감속")
	var tween := create_tween()
	tween.tween_method(_move_frame.bind(path), 0.0, 1.0, float(state.spec.moveSeconds))
	await tween.finished
	state.finish_move(destination)
	_update_ui("이동 완료 · 표적이 인접하면 창 공격을 누르세요.")

func _move_frame(t: float, path: Array[Vector2i]) -> void:
	_sample("boost", t)
	var progress := smoothstep(0.08, 0.94, t) * (path.size()-1)
	var segment := mini(int(progress), path.size()-2)
	var direction := _world_point(path[segment+1]) - _world_point(path[segment])
	actor.rotation.y = atan2(direction.x, direction.z)
	actor.position = _world_point(path[segment]).lerp(_world_point(path[segment+1]), clampf(progress-segment, 0, 1))
	if enhanced:
		var w := smoothstep(0,.29,t)*(1-smoothstep(.72,1,t))
		focus(actor.position+Vector3.UP*.75,w*.64,-.46)
		if w>.12:
			for i in 2:
				effects.trace(i,nozzles[i].global_position)
		if test_mode and t>.47 and not shot:
			shot = true
			call_deferred("_capture","boost")

func _attack() -> void:
	if not state.begin_attack():
		_update_ui("공격 불가 · 표적 옆으로 이동하거나 다음 턴을 시작하세요.")
		return
	_sample("thrust", float(state.spec.attackContact))
	actor.position = _world_point(state.cell)
	actor.rotation.y = 0
	var tip := weapon.to_global(TIP.normalized()*92) - actor.position
	var direction := _world_point(state.target) - actor.position
	actor.rotation.y = atan2(direction.x, direction.z) - atan2(tip.x, tip.z)
	_update_ui("창 준비 → 찌르기 → 명중 → 회복")
	var tween := create_tween()
	tween.tween_method(_attack_frame, 0.0, 1.0, float(state.spec.attackSeconds))
	await tween.finished
	state.finish_action()
	_update_ui("공격 완료 · 표적 HP %d/6. 피격 재생이나 다음 턴을 선택하세요." % state.target_hp)

func _attack_frame(t: float) -> void:
	if enhanced and t>.44:
		t = .44+maxf(0,t-.50)*1.12
	_sample("thrust", t)
	actor.position = _world_point(state.cell)
	var tip := weapon.to_global(TIP.normalized()*92)
	var destination := _world_point(state.target)
	var direction := (destination-actor.position).normalized()
	var contact := destination-direction*0.27
	var blend := smoothstep(0.18, float(state.spec.attackContact), t)*(1-smoothstep(0.56, 0.92, t))
	actor.position += Vector3(contact.x-tip.x, 0, contact.z-tip.z)*blend
	var w := smoothstep(0,.36,t)*(1-smoothstep(.64,1,t))
	var elapsed := maxf(t-.44,0)
	focus((destination+_world_point(state.cell))*.5+Vector3.UP*.83,w,-.81+.33*t,.09*sin(elapsed*127)*exp(-elapsed*19))
	if enhanced and t>.15 and t<.62:
		effects.trace(2,weapon.to_global(TIP.normalized()*92))
	if t >= float(state.spec.attackContact) and state.resolve_contact():
		if enhanced: effects.burst(weapon.to_global(TIP.normalized()*92),direction)
		else: _sparks(Vector3(contact.x, tip.y, contact.z), Color("ffde9b"))
		if test_mode:
			call_deferred("_capture", "attack-contact")
		var tween := create_tween()
		tween.tween_property(target_dummy, "position:x", destination.x+0.15, 0.04)
		tween.tween_property(target_dummy, "position:x", destination.x, 0.18)
		_health()

func _hit() -> void:
	if not state.begin_hit():
		return
	_update_ui("피격 준비 → 명중 → 기체 반동 → 회복")
	var tween := create_tween()
	tween.tween_method(_hit_frame, 0.0, 1.0, float(state.spec.hitSeconds))
	await tween.finished
	state.finish_action()
	_update_ui("피격 완료 · 레귤루스 HP %d/6" % state.hp)

func _hit_frame(t: float) -> void:
	_sample("hit", t)
	actor.position = _world_point(state.cell)
	var elapsed := maxf(t-.28,0)
	focus(actor.position+Vector3.UP*.85,.81*smoothstep(0,.28,t)*(1-smoothstep(.48,1,t)),.38,.13*sin(elapsed*145)*exp(-elapsed*19))
	if t >= float(state.spec.hitContact) and state.resolve_contact():
		if enhanced: effects.burst(actor.position+Vector3.UP*.82,actor.global_basis.z)
		else: _sparks(actor.position+Vector3(0, 0.7, 0), Color("ff987c"))
		if test_mode:
			call_deferred("_capture", "hit-contact")
		_health()

func _sparks(position_value: Vector3, color: Color) -> void:
	for i in 12:
		var angle := i*TAU/12.0
		var part := _box(fx, position_value, Vector3.ONE*0.08, color)
		var tween := create_tween().set_parallel()
		tween.tween_property(part, "position", position_value+Vector3(cos(angle), 0.4+0.3*sin(angle*3), sin(angle))*0.6, 0.3)
		tween.tween_property(part, "scale", Vector3.ZERO, 0.3)
		tween.chain().tween_callback(part.queue_free)

func _health() -> void:
	player_label.text = "REGULUS · HP %d/6" % state.hp
	target_label.text = "TARGET · HP %d/6" % state.target_hp
	target_dummy.visible = state.target_hp > 0
	if OS.has_feature("web"):
		JavaScriptBridge.get_interface("document").body.dataset.battle = JSON.stringify(state.snapshot())
	stats.text = "TURN %d  |  HP %d/6  |  표적 %d/6  |  이동 %s  |  공격 %s" % [state.turn, state.hp, state.target_hp, "완료" if state.moved else "3칸", "완료" if state.acted else "가능"]

func _update_ui(message: String) -> void:
	status.text = message
	_health()
	for button in buttons.values():
		button.disabled = state.phase != "idle" or demo_running
	buttons.attack.disabled = not state.can_attack() or demo_running
	for child in marks.get_children():
		child.queue_free()
	for cell in state.reachable():
		var p := _world_point(cell)
		p.y = 0.02
		_box(marks, p, Vector3(1.19, 0.02, 1.19), Color(0.35, 0.9, 0.75, 0.25), true)
	if state.can_attack():
		var p := _world_point(state.target)
		p.y = 0.03
		_box(marks, p, Vector3(1.2, 0.025, 1.2), Color(1, 0.45, 0.4, 0.38), true)

func _reset() -> void:
	effects.clear()
	state.reset()
	actor.rotation.y = PI/2
	actor.position = _world_point(state.cell)
	target_dummy.position = _world_point(state.target)
	for child in fx.get_children():
		child.queue_free()
	_update_ui("초기화 완료 · 원본 프로젝트의 저장에는 접근하지 않습니다.")

func _demo() -> void:
	_reset()
	demo_running = true
	await _move(state.point(state.spec.demoDestination))
	await _attack()
	await _hit()
	demo_running = false
	_update_ui("데모 완료 · 이동 (3,2), 표적 HP 4, 레귤루스 HP 5")

func _evidence_path(name: String) -> String:
	return ProjectSettings.globalize_path("res://").path_join("../evidence/"+name).simplify_path()

func _capture(name: String) -> void:
	if name.ends_with("contact"):
		await get_tree().create_timer(.095).timeout
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(_evidence_path("godot-"+name+".png"))

func _write_metrics() -> void:
	var sorted := frame_times.duplicate()
	sorted.sort()
	var report := {"engine": Engine.get_version_info().string, "renderer": "gl_compatibility", "platform": OS.get_name(), "viewport": [viewport.size.x, viewport.size.y], "frames": sorted.size(), "state": state.snapshot(), "animations": Array(player.get_animation_list()), "samples": "frame delta after 2s warmup; native vs browser is not a controlled FPS benchmark"}
	if not sorted.is_empty():
		report["frameP50Ms"] = sorted[int(sorted.size()*0.5)]
		report["frameP95Ms"] = sorted[mini(sorted.size()-1, int(sorted.size()*0.95))]
	var file := FileAccess.open(_evidence_path("godot-runtime.json"), FileAccess.WRITE)
	file.store_string(JSON.stringify(report, "\t"))

func _autotest() -> void:
	await get_tree().create_timer(2.5).timeout
	await _capture("idle")
	await _move(state.point(state.spec.demoDestination))
	await _capture("moved")
	await _attack()
	await _capture("attack-finished")
	await _hit()
	await _capture("hit-finished")
	assert(state.hp == 5 and state.target_hp == 4 and state.acted)
	_write_metrics()
	print("COMPARISON_RUNTIME_PASS ", JSON.stringify(state.snapshot()))
	get_tree().quit(0)
