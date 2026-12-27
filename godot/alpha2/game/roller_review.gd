extends "res://review.gd"

const Roller=preload("res://roller_rig.gd")
var sampled:={}

func inspect_cuts(rig:Roller,actor:Node3D,t:float):
	var seconds:=rig.duration("attack")
	var s:=t*seconds
	var director=g.director
	# At the end key Godot clears current_animation but retains the assigned clip.
	check(director.pass_through and rig.mixer.assigned_animation=="attack","ground pass clip")
	check(g.active.changes.size()==1 and director.damage_clock.size()==1,"one damage result")
	var beat:float=director.beats[0]*seconds
	var release:float=director.damage_clock.e4*seconds
	check(director.beats.size()==1 and is_equal_approx(beat,.55),"single blade sweep")
	check(is_equal_approx(release,.70) and is_equal_approx(director.contact,rig.profile.release),"delayed cut")
	var victim:Vector3=g.yard.cell(5,7)
	var beyond:=actor.position-victim
	if s<release:
		var offset:Vector3=g.units.e4.position-victim
		check(Vector2(offset.x,offset.z).length()<.005,"victim stays put until release")
	if capture=="rd-blades-skip":
		if s>=.63:g.command("skip")
		return
	if s>=.45 and s<=.74:
		if sampled.has("pass_time"):
			var speed:float=(beyond.z-sampled.pass_z)/(s-sampled.pass_time)
			check(speed>8. and not rig.braking,"full speed through contact and release "+str(speed))
		sampled.pass_z=beyond.z
		sampled.pass_time=s
	if s>=beat and not sampled.has("rd-blades-right"):
		check(director.projectile_starts.size()==1,"single leading blade")
		# Sample the exact key even if it falls between two displayed frames.
		for sample in director.edge_traces:
			if not is_equal_approx(sample[0],beat):continue
			var base:Vector3=sample[1]
			var tip:Vector3=sample[2]
			var cut:=base.lerp(tip,.8)
			check(cut.distance_to(director.projectile_starts[0])<.012 and tip.distance_to(base)>.49,"edgeR contact")
			check(Vector2(cut.x-victim.x,cut.z-victim.z).length()<.012 and beyond.x<-.95,"cut through enemy from flank")
			sampled["rd-blades-right"]=true
			shot("rd-blades-right")
			break
		check(sampled.has("rd-blades-right"),"exact edgeR sample")
	if s>=.18:shot("rd-blades-charge")
	if s>=.29:shot("rd-blades-ignition")
	if s>=.44:shot("rd-blades-boost")
	if s>=.64:shot("rd-blades-pass")
	if s>=release and not sampled.has("release"):
		check(beyond.z>.85 and not rig.braking,"release after clearing victim")
		sampled.release=true
		shot("rd-blades-release")
	if s>=.92 and not sampled.has("drift"):
		check(beyond.z>1.1 and rig.braking and not rig.trail.is_empty(),"roll past target and brake")
		sampled["drift"]=true
		shot("rd-blades-drift")
	if s>=1.04:
		check(Vector2(beyond.x,beyond.z).length()>1.23,"return clear of victim")
	if s>=1.16:shot("rd-blades-off")
	if s>=1.24:shot("rd-blades-bank")
	if s>=1.43:
		check(actor.position.distance_to(g.yard.cell(5,6)+Vector3.UP*Roller.CLEARANCE)<.03,"roll back before sync")
		check(absf(wrapf(actor.rotation.y-rig.exit_yaw,-PI,PI))<.03,"settled facing before sync")
		shot("rd-blades-return")

func settle():
	var start:=Time.get_ticks_msec()
	while g.busy:
		if Time.get_ticks_msec()-start>40000:
			check(false,"roller timeout")
			return
		if g.active.is_empty():OS.delay_msec(2)
		await frames(1)
		if g.active.is_empty() or g.active.event.id!="a3":continue
		var t:float=g.progress
		var actor:Node3D=g.units.a3
		var kind:String=g.active.event.kind
		if capture.begins_with("air-"):
			var pilot=g.rigs.a3
			if kind in ["move","jump"]:
				var key:="airSpecial" if kind=="jump" else "boost"
				check(pilot.mixer.assigned_animation==key,"flight clip "+key)
				if t>.38 and t<.6:
					sampled[capture+key]=true
					check(actor.position.y>(1.5 if kind=="jump" else .4),"flight clearance "+key)
					shot(capture+key)
			elif kind=="shot":
				check(pilot.mixer.assigned_animation=="rollingShot","air burst after move")
			elif kind=="melee" and t>=.52:
				g.command("skip")
			continue
		var rig:Roller=g.rigs.a3
		if kind not in ["move","bash","shot","shield","beam","melee"]:continue
		if kind!="move":
			check(absf(actor.position.y-g.yard.point(g.state.units.a3).y-Roller.CLEARANCE)<.005,"grounded "+kind)
			var label:="rd-"+kind
			if kind=="melee":
				inspect_cuts(rig,actor,t)
			elif capture in ["rd-cannon-shot","rd-cannon-beam"]:
				label=capture
				var beam:=kind=="beam"
				var phase:float=rig.profile.beats["beam" if beam else "attack"][0]
				if t>.02 and t<.99:
					check(rig.mixer.current_animation==("beam" if beam else "attack"),"selected "+label)
					check(rig.contact_point().distance_to(rig.contact_point(true))<.001,"one bore")
				if t>=phase and not sampled.has(label):
					check(g.director.projectile_starts.size()==1,"single launch")
					check(g.director.projectile_starts[0].distance_to(rig.contact_point(beam))<.002,"launch from hand cannon")
					sampled[label]=true
				if t>=phase+.125 and t<phase+.205:
					var hull:Node3D=rig.joints.waist.get_parent()
					check(hull.position.z<(-22. if beam else -15.),"recoil travel "+label)
					check(not rig.trail.is_empty(),"wheel skid "+label)
				if t>=phase+.04:shot(label+"-recoil")
				if t>=phase+.075:shot(label+"-impact")
				if t>=phase+.16:shot(label+"-skid")
				if t>=.9:shot(label+"-return")
			elif kind=="shot":
				var moving:=capture=="rd-shot-c"
				label=capture
				if t>.02 and t<.99:
					check(rig.mixer.current_animation==("rollingShot" if moving else "attack"),"selected "+label)
					var feet:Vector3=g.yard.point(g.state.units.a3)+Vector3.UP*Roller.CLEARANCE
					check(actor.position.distance_to(feet)<.005,"no double travel")
				if t>=.12:shot(label+"-lift")
				if t>=.44:shot(label+"-recoil")
				if t>=.88:
					shot(label+"-return")
					sampled[label]=true
				if t>.98 and not moving:
					check(absf(wrapf(actor.rotation.y-PI/2,-PI,PI))<.025,"diagonal shot returned east")
			if kind!="melee":
				if t>=.22:shot(label+"-wind")
				if t>=(.5 if kind=="bash" else .4):shot(label)
				if t>=.63:shot(label+"-settle")
			if kind=="bash" and t>=.5 and not sampled.has("impact"):
				var gap:Vector3=rig.contact_point()-g.yard.cell(5,7)
				check(Vector2(gap.x,gap.z).length()<.45,"shield contact "+str(gap))
				check(g.director.projectile_starts.size()==1,"one bash contact")
				check(rig.braking,"brake at impact")
				shot("rd-bash-contact")
				sampled["impact"]=true
			if kind=="bash" and t>=.57:shot("rd-bash-recoil")
			for axle in rig.profile.motion.axles:
				for side in ["L","R"]:
					var height:float=rig.joints[axle+side].global_position.y-actor.position.y
					check(absf(height-rig.model_scale()*rig.profile.motion.axles[axle])<.004,"combat wheel "+kind+" "+str([axle,side,height,t,rig.model_scale(),rig.mixer.current_animation]))
			continue
		if not rig.profile.get("passThrough",false):
			check(rig.contact_point().y-actor.position.y>.32,"muzzle clearance")
		for n:Node3D in rig.wheels:
			var gap:float=n.global_position.y-actor.position.y-rig.wheels[n][2]
			check(absf(gap)<.004,"contact "+n.name+" "+str(gap))
		if capture!="":
			for threshold in [.15,.36,.51,.68,.79,.92]:
				if t>=threshold:
					var label:=capture+"-"+str(roundi(100*threshold))
					sampled[label]=true
					shot(label)
	await frames(4)

func run(host):
	g=host
	if not headless:DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path("res://../review"))
	await frames(6)
	await press("maps")
	await press("edit")
	await press("page/"+str(g.hangar.roster.keys().find("heron")/g.hangar.CARD_COUNT))
	await press("slot/3")
	await shot("rd-hangar")
	await frames(18)
	await press("deploy")
	await press("pick/a3")
	check(g.unit().model=="heron" and g.rigs.a3 is Roller,"RD-02 sortie")
	check(g.units.a1.position.y>.24 and g.units.a3.position.y<.03,"mixed flight and ground")
	await shot("rd-start")
	await frames(14)
	await press("pick/a3")
	g.command("zoom_in")
	g.command("zoom_in")
	await frames(20)
	capture="rd-road"
	await click(g.board_pos({"x":8,"y":6}))
	check(g.state.pending=="a3" and g.unit().x==8 and g.rigs.a3.braking,"full stop")
	check(sampled.size()==6,"acceleration and braking sampled")
	await shot("rd-stop")
	await frames(12)
	capture="rd-return"
	await press("back")
	check(g.unit().x==4 and g.state.pending=="","cancel")
	g.command("left")
	await frames(20)
	for i in 3:await press("speed")
	capture="rd-turn"
	await click(g.board_pos({"x":6,"y":7}))
	check(g.unit().y==7 and g.unit().facing=="S","corner")
	capture=""
	await frames(8)
	await press("speed")
	await press("back")
	await click(g.board_pos({"x":5,"y":6}))
	check(g.unit().x==5 and g.unit().y==6,"short roll")
	await click(g.board_pos({"x":7,"y":6}))
	check(g.unit().x==7,"retarget")
	capture="rd-shot-c"
	await fire(11,6,"e1")
	check(sampled.has(capture) and g.director.projectile_starts.size()==5 and g.state.units.a3.acted,"rolling volley")
	check(g.rigs.a3.braking and not g.rigs.a3.trail.is_empty(),"rolling burst brake")
	capture=""
	await shot("rd-shot-c-rest")
	await press("pick/a1")
	await click(g.board_pos({"x":5,"y":6}))
	check(g.state.pending=="a1","hover move")
	check(g.units.a1.position.y>.24 and g.units.a3.position.y<.03,"hover still works")
	await press("back")
	await press("end")
	await press("confirm")
	check(g.state.turn==2,"enemy turn")
	await shot("rd-turn-two")
	await press("reset")
	await press("retry")
	await press("pick/a3")
	await press("pick/a3")
	g.command("left")
	g.command("zoom_in")
	g.command("zoom_in")
	await frames(20)
	await click(g.board_pos({"x":5,"y":6}))
	await press("back")
	check(not g.unit().moved and g.unit().x==4,"cancel before stationary shot")
	capture="rd-shot-b"
	await fire(5,7,"e4")
	check(sampled.has(capture) and g.director.projectile_starts.size()==5 and g.state.units.a3.acted,"stationary volley")
	capture=""
	await shot("rd-shot-b-rest")
	await frames(10)
	await press("reset")
	await press("lobby")
	await press("edit")
	var index:int=g.hangar.roster.keys().find("heronGuard")
	await press("page/"+str(index/g.hangar.CARD_COUNT))
	await press("slot/3")
	await press("unit/"+str(index))
	await shot("rd-guard-hangar")
	await press("deploy")
	await press("replace")
	await press("pick/a3")
	check(g.unit().model=="heronGuard" and g.rigs.a3 is Roller,"shield sortie")
	await press("pick/a3")
	g.command("right")
	g.command("zoom_in")
	g.command("zoom_in")
	await frames(20)
	await click(g.board_pos({"x":5,"y":6}))
	await fire(5,7,"e4")
	check(sampled.has("impact") and g.state.units.e4.y==8,"shield bash into furnace")
	await frames(10)
	await press("reset")
	await press("retry")
	await press("pick/a3")
	await press("pick/a3")
	g.command("right")
	g.command("zoom_in")
	g.command("zoom_in")
	await frames(20)
	await press("shield")
	check(g.state.units.a3.guarding,"brace")
	await frames(16)
	await shot("rd-braced")
	# Slot five retains the standard loadout. Bring the same gun up to slot
	# four to test a clear eastward line and a diagonal target in range.
	await press("reset")
	await press("lobby")
	await press("edit")
	index=g.hangar.roster.keys().find("heronCannon")
	await press("page/"+str(index/g.hangar.CARD_COUNT))
	await press("slot/3")
	await press("unit/"+str(index))
	await shot("rd-cannon-hangar")
	await press("deploy")
	await press("replace")
	for kind in ["shot","beam"]:
		if kind=="beam":
			await press("reset")
			await press("retry")
		await press("pick/a3")
		check(g.unit().model=="heronCannon" and g.rigs.a3 is Roller,"cannon sortie")
		await press("pick/a3")
		g.command("left")
		g.command("zoom_in")
		g.command("zoom_in")
		await frames(20)
		if kind=="beam":
			await click(g.board_pos({"x":6,"y":6}))
			await press("beam")
		capture="rd-cannon-"+kind
		if kind=="beam":await fire(8,6,"e1")
		else:await fire(5,7,"e4")
		check(sampled.has(capture) and g.director.projectile_starts.size()==1 and g.state.units.a3.acted,"cannon "+kind)
		await shot(capture+"-rest")
		capture=""
		await frames(8)
	await press("reset")
	await press("lobby")
	await press("edit")
	index=g.hangar.roster.keys().find("heronBlades")
	check(index>=0,"twin blades roster")
	for page in range(1,1+index/g.hangar.CARD_COUNT):await press("page/"+str(page))
	await press("slot/3")
	await press("unit/"+str(index))
	await shot("rd-blades-hangar")
	await press("deploy")
	await press("replace")
	for skip in [false,true]:
		if skip:
			await press("reset")
			await press("retry")
		await press("pick/a3")
		check(g.unit().model=="heronBlades" and g.rigs.a3 is Roller,"twin blades sortie")
		await press("pick/a3")
		g.command("right")
		g.command("zoom_in")
		g.command("zoom_in")
		await frames(20)
		await click(g.board_pos({"x":5,"y":6}))
		capture="rd-blades-skip" if skip else "rd-blades"
		await fire(5,7,"e4")
		check(g.state.units.e4.hp==2 and g.state.units.a3.get("withdraw",false),"single hit and withdrawal")
		check(g.units.a3.position.distance_to(g.yard.cell(5,6)+Vector3.UP*Roller.CLEARANCE)<.005,"grounded on launch tile")
		check(g.director.edge_traces.is_empty() and not g.director.pass_through,"no lingering blade FX")
		check(g.director.projectile_starts.size()==1,"cut count "+capture)
		for node in ["edgeR","edgeL"]:
			check(g.rigs.a3.tip_nodes[node].scale.z<.03,"blade extinguished "+node)
		capture=""
		if not skip:
			check(sampled.has("drift") and sampled.has("release") and sampled.has("rd-blades-right"),"one pass, delayed hit, drift")
			await shot("rd-blades-rest")
		await press("wait")
		check(g.state.units.a3.acted,"withdrawal completed")
	for key in ["heronAir","heronAirBlades"]:
		await press("reset")
		await press("lobby")
		await press("edit")
		index=g.hangar.roster.keys().find(key)
		check(index>=0,"hover roster "+key)
		for page in range(1,1+index/g.hangar.CARD_COUNT):await press("page/"+str(page))
		await press("slot/3")
		await press("unit/"+str(index))
		await press("deploy")
		if g.hangar.confirm:await press("replace")
		await press("pick/a3")
		await press("pick/a3")
		check(g.unit().model==key and g.lift("a3")>.24,"hover sortie "+key)
		capture="air-"+key
		var scout:bool=key=="heronAirBlades"
		var x:=10 if scout else 7
		await click(g.board_pos({"x":x,"y":6}))
		check(sampled.has(capture+"boost") and sampled.has(capture+"airSpecial")==scout,"flight selection")
		var offset:Vector3=g.units.a3.position-g.yard.cell(x,6)
		check(Vector2(offset.x,offset.z).length()<.005 and absf(offset.y-.31)<=.0461,"settled at hover height")
		await fire(11,6,"e1")
		if scout:
			for node in ["edgeR","edgeL"]:check(g.rigs.a3.joints[node].scale.z<.03,"blade off after skip")
		capture=""
	print("ROLLER REVIEW PASS ",checks)
	g.get_tree().quit()

