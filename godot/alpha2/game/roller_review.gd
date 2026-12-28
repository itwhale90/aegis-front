extends "res://review.gd"

const Roller=preload("res://roller_rig.gd")

func run(host):
	g=host
	await frames(8)
	await shot("issue-title")
	await press("maps")
	await shot("issue-maps")
	await press("edit")
	await shot("issue-squad")
	await press("deploy")
	await frames(15)
	check(g.units.size()==12 and g.fight.catalog.models.size()==12,"twelve standard frames")
	var found:={}
	for id in g.state.units:
		var u:Dictionary=g.state.units[id]
		check(g.rigs[id] is Roller and u.model==g.hangar.issued(u.type,u.team=="enemy"),"issued "+id)
		found[u.model]=true
	check(found.size()==12,"unique roles per faction")
	await shot("issue-field")
	g.command("zoom_in")
	g.command("zoom_in")
	await frames(20)
	for id in ["a5","a6"]:
		await press("pick/"+id)
		var missile:bool=id=="a5"
		var mode:="salvo" if missile else "attack"
		var targets:Array=g.packet.menu[mode].filter(func(p):return p.has("cmd") and p.changes.any(func(c):return c.id.begins_with("e")))
		check(not targets.is_empty(),"available "+mode)
		if targets.is_empty():return
		var cell:Dictionary=targets[0]
		for option in targets:
			if option.changes.size()>cell.changes.size():cell=option
		if missile:g.command("salvo")
		g.click_cell(Vector2i(cell.x,cell.y))
		check(not g.aim.is_empty(),"preview "+mode)
		await frames(3)
		await shot("issue-aim-"+mode)
		g.confirm_aim()
		if g.dialog=="friendly":g.command("friendly")
		var count:=0
		var began:=Time.get_ticks_msec()
		while g.busy:
			if g.active.is_empty():OS.delay_msec(2)
			await frames(1)
			if Time.get_ticks_msec()-began>30000:
				check(false,"timeout")
				return
			if not g.active.is_empty() and g.active.event.id==id:
				count=maxi(count,g.director.projectile_starts.size())
				if g.progress>.54:shot("issue-fire-"+mode)
		check(count==(12 if missile else 1),"launches "+mode+" "+str(count))
		for change in cell.changes:check(g.state.units[change.id].hp==change.after,"damage "+change.id)
		await frames(12)
	g.submit({"op":"end"})
	await settle()
	check(int(g.state.turn)==2,"enemy phase")
	await shot("issue-turn2")
	await release_audio()
	print("ROLLER REVIEW PASS ",checks)
	g.get_tree().quit()
