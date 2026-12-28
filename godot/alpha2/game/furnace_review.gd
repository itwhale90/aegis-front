extends "res://review.gd"

# Isolated review; use real orders, then feed the music director synthetic
# endgame snapshots without changing any unit or save in the encounter.
func run(host):
	g=host
	await frames(8)
	var music=g.sound.furnace
	var record:=AudioEffectRecord.new()
	var bus:=AudioServer.get_bus_index("AlphaEffects")
	AudioServer.add_bus_effect(bus,record)
	record.set_recording_active(true)
	g.deploy("frontier",g.hangar.squads.frontier)
	await settle()
	check(g.state.scenario=="frontier" and music.base.playing,"sortie")
	await shot("furnace-score")
	await g.get_tree().create_timer(2.).timeout
	for order in [["a3","attack",7,7],["a5","salvo",9,15]]:
		await g.submit({"op":"select","id":order[0]})
		g.submit({"op":"act","cmd":{"type":order[1],"id":order[0],"x":order[2],"y":order[3]}})
		var dipped:=false
		while g.busy:
			await frames(1)
			if music.reduction>0.:dipped=true
		check(dipped and g.state.units[order[0]].acted,"attack duck "+order[1])
	check(music.base.get_playback_position()>1.,"uninterrupted score")
	for team in ["enemy","ally"]:
		var sample:Dictionary=g.state.duplicate(true)
		for u in sample.units.values():
			if u.team==team:u.hp=1
		music.update_battle(sample)
		await g.get_tree().create_timer(1.6).timeout
		check(music.layer==("danger" if team=="ally" else "offense") and music.accent.playing,"adaptive layer")
		var drift:=absf(wrapf(music.base.get_playback_position()-music.accent.get_playback_position(),-32.,32.))
		print("SCORE drift ms ",drift*1000.)
		check(drift<.035,"overlay timing")
	for result in ["win","lose"]:
		var sample:Dictionary=g.state.duplicate(true)
		sample.outcome=result
		music.update_battle(sample)
		await g.get_tree().create_timer(.65).timeout
		check(not music.base.playing and music.accent.playing,"result "+result)
		await g.get_tree().create_timer(2.).timeout
		music.update_battle(g.state,true)
	g.command("mute")
	check(not music.base.playing and not music.accent.playing,"mute")
	g.command("mute")
	check(music.base.playing,"resume")
	g.lobby()
	check(not music.base.playing and not music.accent.playing,"leave")
	record.set_recording_active(false)
	var file:=ProjectSettings.globalize_path("res://../../../test-output/furnace-field.wav")
	check(record.get_recording().save_to_wav(file)==OK,"capture")
	AudioServer.remove_bus_effect(bus,AudioServer.get_bus_effect_count(bus)-1)
	await release_audio()
	print("FURNACE SCORE PASS ",checks)
	g.get_tree().quit()
