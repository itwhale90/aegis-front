extends "res://tactical_rig.gd"

# The suspension, hands and shoulder line are authored in the field GLB.
# There is no hover offset, even when a shot or an interrupt ends.
const CLEARANCE:=.012
var wheels:={}
var course:=PackedVector3Array()
var facing:=0.
var exit_yaw:=0.
var trail:Array=[]
var braking:=false
var strength:=1.
var approach:=0.
var recovery:=0.
var phase:=0.
var steer_from:=0.
var steer_to:=0.
var cut_point:=Vector3.ZERO
var flank:=Vector3.ZERO
var cut_clock:=0.
var cut_landing:=Vector3.INF
const BLADE_LAUNCH:=.31
const BLADE_CRUISE:=.45
const BLADE_BRAKE:=.755
const BLADE_STOP:=.955

func seek(id:String,t:float):
	super.seek(id,t)
	# Imported tracks are reduced independently. Lock each wheelbase to
	# the hull's road plane even between the short burst-recoil keys.
	var hull:Node3D=joints.waist.get_parent()
	for side in ["L","R"]:
		var knee:Node3D=joints["knee"+side]
		var ankle:Node3D=joints["ankle"+side]
		var id_ankle:="ankle"+str(side)
		if not joint_origins.has(id_ankle):joint_origins[id_ankle]=ankle.position
		ankle.position=joint_origins[id_ankle]
		var chain:Transform3D=hull.transform*joints["hip"+side].transform*knee.transform
		# Level the truck without straightening the authored toe-out.
		var forward:Vector3=chain.basis*ankle.basis.z
		ankle.quaternion=chain.basis.get_rotation_quaternion().inverse()*Quaternion(Vector3.UP,atan2(forward.x,forward.z))
		var drive:Node3D=joints["rollerDrive"+side]
		var error:float=profile.motion.axles.rollerDrive-drive.position.y-(chain*ankle.position).y
		ankle.position+=chain.basis.inverse()*(Vector3.UP*error)

func hover(t:float):
	seek("hover",fposmod(t/2.4,1.))

func reset_wheels():
	trail.clear()
	braking=false
	phase=0.
	wheels.clear()
	for axle in profile.motion.axles:
		for side in ["L","R"]:
			var n:Node3D=joints[axle+side]
			wheels[n]=[n.global_position,n.rotation.x,profile.motion.axles[axle]*model_scale()]

func bash_distance(actor:Node3D,target:Vector3,yaw:float,contact:float)->float:
	# Sample the plate at full reach before adding any field travel.
	var initial:=actor.rotation.y
	actor.rotation.y=yaw
	seek("attack",contact)
	var reach:float=(target-contact_point()).dot(actor.global_basis.z)-.30
	actor.rotation.y=initial
	seek("attack",0.)
	reset_wheels()
	strength=.86
	return maxf(reach,0.)

func bash(g,actor:Node3D,t:float,contact:float):
	# Trail begins with wheel drive and ends before the slow return roll.
	# Strike at speed. Start the skid on impact, not during the wind-up.
	var clock:=.64*smoothstep(.225,contact,t)+.36*smoothstep(contact,contact+.224,t)
	track_wheels(g,actor,clock)

func start_burst():
	reset_wheels()
	strength=.46

func burst_trail(g,actor:Node3D,t:float):
	# The bench has a scrolling road. Here the shot stays on the acting
	# tile, so drive each wheel from the actual movement of its axle.
	var clock:=.60*smoothstep(.13,.60,t)+.40*smoothstep(.60,.82,t)
	track_wheels(g,actor,clock)

func start_cuts(actor:Node3D,ground:Vector3,yaw:float,finish:float,landing:=Vector3.INF):
	cut_landing=landing
	# Fit the lane once, with the outer fifth of the leading edge extending
	# through the target. The other arm trails and never steers the chassis.
	facing=actor.rotation.y
	exit_yaw=finish
	seek(profile.clips.attack,profile.beats.attack[0])
	var emitter:Vector3=tip_nodes.edgeR.global_position
	var reach:=actor.to_local(emitter.lerp(contact_point(),.8))
	steer_from=yaw+atan2(reach.z,reach.x)-.35
	steer_to=yaw+2.68
	flank=Vector3.LEFT.rotated(Vector3.UP,yaw)
	cut_point=ground+Vector3.UP*reach.y
	course=PackedVector3Array([actor.position,cut_point-reach.rotated(Vector3.UP,steer_from)])
	cut_clock=0.
	seek(profile.clips.attack,0.)
	reset_wheels()
	strength=1.

func cut_pose(actor:Node3D,s:float,seconds:float):
	# Integrate the acceleration ramp, constant-speed pass and falling
	# skid velocity. No easing or pose lock at either contact or release.
	var beat:float=profile.beats.attack[0]*seconds
	var ramp:=BLADE_CRUISE-BLADE_LAUNCH
	var skid:=BLADE_STOP-BLADE_BRAKE
	var accel:=clampf((s-BLADE_LAUNCH)/ramp,0.,1.)
	var brake:=clampf((s-BLADE_BRAKE)/skid,0.,1.)
	var run:=.5*ramp*accel*accel+clampf(s-BLADE_CRUISE,0.,BLADE_BRAKE-BLADE_CRUISE)
	run+=skid/3.*(1.-pow(1.-brake,3.))
	var delta:=course[1]-course[0]
	var forward:=Vector3.UP.cross(flank)
	var distance:=delta.dot(forward)*run/(.5*ramp+beat-BLADE_CRUISE)
	var lane:=smoothstep(BLADE_LAUNCH,beat,s)
	var pass_position:=course[0]+forward*distance+(delta-forward*delta.dot(forward))*lane
	# Turn into the skid and loop wide of the target on the return.
	# Short acceleration and deceleration ramps spread the return over
	# the whole recovery. A smoothstep here looked like a second lunge.
	var u:=clampf((s-BLADE_STOP)/(seconds-.02-BLADE_STOP),0.,1.)
	var ramp_back:=.15
	var back:=(u+.5/ramp_back*(pow(maxf(ramp_back-u,0.),2.)-pow(maxf(u-1.+ramp_back,0.),2.))-.5*ramp_back)/(1.-ramp_back)
	if cut_landing.is_finite() and s>=beat:
		# Continue past the contact key at the incoming speed, then brake
		# directly onto the exit tile, even when the surface changes height.
		var span:=BLADE_STOP+.16-beat
		var progress:=clampf((s-beat)/span,0.,1.)
		var velocity:=forward*delta.dot(forward)/(.5*ramp+beat-BLADE_CRUISE)
		actor.position=course[1].lerp(cut_landing,smoothstep(0.,1.,progress))+velocity*span*progress*pow(1.-progress,2.)
	else:actor.position=pass_position.lerp(course[0],back)+flank*.92*sin(PI*back)
	var aim:=lerp_angle(facing,steer_from,smoothstep(.04,.35,s))-.74*(1.-lane)*smoothstep(.12,.32,s)
	aim=lerp_angle(aim,steer_to,smoothstep(.76,1.025,s))
	actor.rotation.y=lerp_angle(aim,exit_yaw,smoothstep(1.23,seconds-.01,s))
	seek(profile.clips.attack,s/seconds)

func blade_pass(g,actor:Node3D,t:float,traces:Array):
	# Fill short gaps at fast playback from the actual clip, without adding
	# extra impact events or extra wheel travel on the studio's moving road.
	var seconds:=duration(profile.clips.attack)
	var s:=t*seconds
	while cut_clock<s:
		var next:=s if s<.39 or cut_clock>BLADE_BRAKE else minf(s,cut_clock+1./60.)
		var beat:float=profile.beats.attack[0]*seconds
		if cut_clock<beat:next=minf(next,beat)
		cut_clock=next
		cut_pose(actor,cut_clock,seconds)
		if cut_clock>=.39 and cut_clock<=BLADE_BRAKE:
			traces.append([cut_clock,tip_nodes.edgeR.global_position,contact_point()])
	while not traces.is_empty() and s-traces.front()[0]>.14:traces.pop_front()
	var clock:=.64*smoothstep(BLADE_LAUNCH,BLADE_BRAKE,s)+.36*smoothstep(BLADE_BRAKE,BLADE_STOP+.06,s)
	track_wheels(g,actor,clock,false)

func start_run(g,actor:Node3D,path:Array,finish:String)->float:
	course.clear()
	reset_wheels()
	facing=actor.rotation.y
	exit_yaw={"E":PI/2,"W":-PI/2,"N":PI,"S":0.0}[finish]
	for tile in path:course.append(g.yard.point(tile))
	var turns:=0
	for i in range(1,course.size()-1):
		var a:=course[i]-course[i-1]
		var b:=course[i+1]-course[i]
		if absf(a.dot(b))<.1:turns+=1
	var steps:=course.size()-1
	strength=clampf(steps*.28,.38,1.)
	# A cancelled move may be a full U-turn at both ends. Don't squeeze the
	# restored facing into the final braking frame or spin during the glide.
	steer_from=wrapf(yaw_at(0.)-facing,-PI,PI)
	steer_to=wrapf(exit_yaw-yaw_at(steps),-PI,PI)
	var pivot_in:=.056*absf(steer_from)
	var pivot_out:=.064*absf(steer_to)
	var duration:=.29+.10*steps+.068*turns+pivot_in+pivot_out
	approach=pivot_in/duration
	recovery=pivot_out/duration
	return duration

# Round only the inner quarter of each corner. The underlying tile sequence
# and destination remain exactly the route chosen by the battle rules.
func point_at(q:float)->Vector3:
	q=clampf(q,0.,course.size()-1)
	var i:=mini(int(q),course.size()-2)
	var f:=q-i
	var p:=course[i].lerp(course[i+1],f)
	var j:=roundi(q)
	if j>0 and j<course.size()-1 and absf(q-j)<.30:
		p+=(course[j-1]+course[j+1]-2.*course[j])*pow(.30-absf(q-j),2.)/1.2
	var h:=course[i+1].y-course[i].y
	if h!=0.:
		# Load the upper lip before the front wheel reaches the step.
		p.y=course[i].y+h*smoothstep(.09 if h>0 else .48,.49 if h>0 else .91,f)
	return p

func yaw_at(q:float)->float:
	var d:=point_at(q+.12)-point_at(q-.12)
	return atan2(d.x,d.z)

func roll(g,actor:Node3D,clock:float):
	var t:=clampf((clock-approach)/(1.-approach-recovery),0.,1.)
	var q:=smoothstep(.08,.92,t)*(course.size()-1)
	var yaw:=yaw_at(q)-steer_from*(1.-smoothstep(0.,approach+.09,clock))
	actor.rotation.y=yaw+steer_to*smoothstep(.925-recovery,1.,clock)
	actor.position=point_at(q)+Vector3.UP*CLEARANCE
	seek("boost",t)
	# Ease the short-distance lean, keeping both wheels and the rifle on
	# their authored axes. The sensor stays level through a quick shuffle.
	var lean:float=clampf(joints.waist.rotation.x-.11,0.,.9)*.63*(1.-strength)
	bend("waist",-lean)
	for id in ["neck","shoulderL","shoulderR"]:
		var joint:Node3D=joints[id]
		joint.quaternion=Quaternion(Vector3.RIGHT,lean)*joint.quaternion
	track_wheels(g,actor,t)

func track_wheels(g,actor:Node3D,t:float,skid_sound:=true):
	# Integrate each axle separately. A leading foot, the inside wheel on a
	# bend and the back wheel all travel different distances in the same frame.
	for n:Node3D in wheels:
		var data:Array=wheels[n]
		data[1]+=(n.global_position-data[0]).dot(actor.global_basis.z)/data[2]
		data[0]=n.global_position
		n.rotation.x=data[1]
	sample_trail(g,t,skid_sound)

func sample_trail(g,t:float,skid_sound:=true):
	phase=t
	if not braking and t>=.64:
		braking=true
		if skid_sound:g.sound.extra("skid",-14.+4.*strength,1.18)
	if t<.07 or t>.94:return
	var pair:=[t]
	for side in ["L","R"]:
		var n:Node3D=joints["rollerDrive"+side]
		pair.append(n.global_position-Vector3.UP*float(wheels[n][2]))
	if trail.is_empty() or t-trail.back()[0]>.015:trail.append(pair)

func draw_run(hud,cam:Camera3D,actor:Node3D,reverse:=false):
	if trail.is_empty():return
	var t:=phase
	var dim:=1.-smoothstep(.85,1.,t)
	var drive:=smoothstep(.09,.3,t)*(1.-smoothstep(.6,.86,t))
	var stop:=smoothstep(.6,.76,t)*dim
	var force:=strength*(drive+1.3*stop)
	var origin:=cam.unproject_position(actor.global_position)
	var axis:=origin-cam.unproject_position(actor.global_position-actor.global_basis.z)
	var size:=clampf(axis.length(),30.,85.)
	var dir:=axis.normalized()
	if reverse:dir=-dir
	var normal:=dir.orthogonal()
	# Short paired slip marks stay in world space while the camera follows.
	for i in range(1,trail.size()):
		var sample:Array=trail[i]
		var age:float=t-sample[0]
		if age>.32:continue
		for k in [1,2]:
			var p:=cam.unproject_position(sample[k])
			var prev:=cam.unproject_position(trail[i-1][k])
			var fade:float=dim*(1.-age/.32)*strength
			hud.draw_line(prev,p,Color(.06,.08,.12,fade*(.88 if sample[0]>.62 else .43)),size*.055,true)
			if age<.11:hud.draw_line(prev,p,Color(1.,.53,.18,fade*.85),size*.047,true)
			if i%2==k-1:
				var cloud:=p+normal*sin(8.*i)*age*size*.55+Vector2.UP*age*size*.55
				hud.draw_circle(cloud,size*(.05+age*.65),Color(.92,.82,.65,fade*.39))
				hud.draw_circle(cloud-dir*size*.12,size*(.045+age*.38),Color(.96,.89,.78,fade*.32))
	for k in [1,2]:
		var p:=cam.unproject_position(trail.back()[k])
		hud.draw_circle(p,.125*size*force,Color(1.,.42,.08,force*.41))
		for i in 10:
			var f:=fposmod(t*6.+i*.381+k*.23,1.)
			var v:=-dir*(.81+.44*sin(i*12.))+normal*(.22+.35*stop)*cos(i*5.)
			var a:=p+size*force*(v*f+Vector2.UP*sin(f*PI)*(.11+.23*stop))
			var b:=a-v*size*(.15+.12*stop)
			hud.draw_line(a,b,Color(1.,.35,.045,force*(1.-f)*.78),3.6,true)
			hud.draw_line(a,b,Color(1.,.75+.24*(1.-f),.38,force*(1.-f*f)),1.6,true)
	if reverse:return
	for i in 5:
		var f:=fposmod(t*4.+.37*i,1.)
		var p:=origin-dir*(.46+f*1.13)*size+normal*(i-2)*size*.17-Vector2.DOWN*size*.35
		hud.draw_line(p,p-dir*size*(.4+f),Color(.76,.92,1.,drive*strength*.82*sin(PI*f)),1.75,true)
