extends "res://review.gd"

const Roller=preload("res://roller_rig.gd")
var sampled:={}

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
		var rig:Roller=g.rigs.a3
		var actor:Node3D=g.units.a3
		var kind:String=g.active.event.kind
		if kind not in ["move","bash","shot","shield","beam"]:continue
		if kind!="move":
			check(absf(actor.position.y-g.yard.point(g.state.units.a3).y-Roller.CLEARANCE)<.005,"grounded "+kind)
			var label:="rd-"+kind
			if capture in ["rd-cannon-shot","rd-cannon-beam"]:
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
			if t>=.22:shot(label+"-wind")
			if t>=(.5 if kind=="bash" else .4):shot(label)
			if t>=.63:shot(label+"-settle")
			if kind=="bash" and absf(t-.5)<.018:
				var gap:Vector3=rig.contact_point()-g.yard.cell(5,7)
				check(Vector2(gap.x,gap.z).length()<.45,"shield contact "+str(gap))
				sampled["impact"]=true
			for axle in rig.profile.motion.axles:
				for side in ["L","R"]:
					var height:float=rig.joints[axle+side].global_position.y-actor.position.y
					check(absf(height-rig.model_scale()*rig.profile.motion.axles[axle])<.004,"combat wheel "+kind+" "+str([axle,side,height,t,rig.model_scale(),rig.mixer.current_animation]))
			continue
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
	print("ROLLER REVIEW PASS ",checks)
	g.get_tree().quit()

