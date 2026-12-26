# Fixed Windows Godot 4.8 reference at 5fa4e86. Does not regenerate the baseline.
extends SceneTree
func _initialize():
	call_deferred("review")
func review():
	var stage:=preload("res://stage.gd").new()
	root.add_child(stage)
	var expected:="7101dddc1576e2a4ec941309a5cf878875a792f0fab28d44886a20c5e9ae8552"
	var play:=preload("res://playback.gd").new()
	var contacts:=0
	var frames:=0
	var hasher:=HashingContext.new()
	hasher.start(HashingContext.HASH_SHA256)
	for key in stage.catalog.playlist:
		stage.configure(stage.catalog.results[key])
		play.setup(stage.plan,stage.move)
		while not play.done:
			var old:float=play.clock
			var cues:=play.advance(1./60.)
			stage.pose(play.clock)
			for cue in cues:
				if cue[0]=="impact":
					var h:Dictionary=stage.marks[cue[1]]
					stage.impact(h)
					contacts+=1
			if stage.aerial and old<stage.landing and play.clock>=stage.landing:stage.crash()
			stage.update_fx(play.clock,1./60.)
			var values:=[play.clock,cues,stage.cam.transform,stage.fx.bursts,stage.fx.trails,stage.fx.scars,stage.fx.filings,stage.shock,stage.lamp.light_energy]
			for actor in stage.rigs:
				for joint in actor.joints.values():values.append(joint.global_transform)
			hasher.update(var_to_bytes(values))
			frames+=1
	var actual:=hasher.finish().hex_encode()
	print("60Hz ",frames," frames ",contacts," contacts ",actual)
	if actual!=expected:
		push_error("V5 baseline changed. Compare the 4.8 Windows reference before reviewing tolerances.")
		quit(1)
		return
	quit()
