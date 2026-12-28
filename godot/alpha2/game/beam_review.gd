extends "res://review.gd"
const BeamEffect=preload("res://beam_fx.gd")
# Isolated artillery attack, including the real gun socket and target reaction.
func run(host):
	g=host
	await frames(8)
	await press("maps")
	await press("edit")
	await press("deploy")
	await frames(15)
	var boosted:bool="--charged-beam" in OS.get_cmdline_user_args()
	if boosted:
		g.packet.raw.units.a4.charged=true
		g.choose_quality(2)
	await press("pick/a4")
	check(bool(g.state.units.a4.get("charged",false))==boosted,"charge setup")
	for id in ["sonic_boom_1","impact_lightning_1","impact_seismic_1"]:
		check(g.sound.samples.get("eteru_"+id)!=null,"beam audio "+id)
	check(g.packet.menu.has("beam"),"artillery has beam action")
	var choices:Array=g.packet.menu.beam.filter(func(p):return p.has("cmd") and not p.event.structures.is_empty())
	check(not choices.is_empty(),"artillery has a target")
	if choices.is_empty():return
	var cell:Dictionary=choices[0]
	for i in 4:g.command("zoom_in")
	await frames(16)
	g.command("beam")
	g.click_cell(Vector2i(cell.x,cell.y))
	check(not g.aim.is_empty(),"beam preview")
	g.confirm_aim()
	if g.dialog=="friendly":g.command("friendly")
	var observed:=false
	var count:=0
	var last_frame:=-1
	var capture_frames:bool="--capture-beam" in OS.get_cmdline_user_args()
	var sequence_dir:=ProjectSettings.globalize_path("res://../../../art/vfx/beam-preview/frames/")
	if capture_frames and not headless:DirAccess.make_dir_recursive_absolute(sequence_dir)
	while g.busy and count<1200:
		await frames(1)
		count+=1
		if not g.active.is_empty() and g.active.event.id=="a4":
			if not observed:
				for fx in g.get_children():
					if fx is BeamEffect and fx.layers[0].visible:
						check(fx.charged==boosted and fx.economy==g.yard.economy,"beam profile")
						observed=true
			if capture_frames and not headless and g.progress>=.24 and g.progress<=.82:
				var step:=mini(28,floori((g.progress-.24)/.02))
				if step>last_frame:
					last_frame=step
					await RenderingServer.frame_post_draw
					var image:Image=g.get_viewport().get_texture().get_image().get_region(Rect2i(340,130,600,420))
					image.save_webp(sequence_dir+"%02d.webp"%step,false,.87)
			if g.progress>.54:await shot("charged-beam-launch" if boosted else "eteru-beam-launch")
			if g.progress>.61:await shot("charged-beam-impact" if boosted else "eteru-beam-impact")
	check(observed,"live beam")
	await frames(8)
	check(count<1200,"beam action completes")
	check(g.director.projectile_starts.size()==1,"beam launched from gun")
	await release_audio()
	print("BEAM REVIEW PASS")
	g.get_tree().quit()
