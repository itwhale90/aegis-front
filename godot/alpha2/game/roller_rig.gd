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
		ankle.quaternion=chain.basis.get_rotation_quaternion().inverse()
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
	var clock:=.76*smoothstep(.20,contact,t)+.24*smoothstep(contact,contact+.23,t)
	track_wheels(g,actor,clock)

func start_burst():
	reset_wheels()
	strength=.46

func burst_trail(g,actor:Node3D,t:float):
	# The bench has a scrolling road. Here the shot stays on the acting
	# tile, so drive each wheel from the actual movement of its axle.
	var clock:=.60*smoothstep(.13,.60,t)+.40*smoothstep(.60,.82,t)
	track_wheels(g,actor,clock)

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

func track_wheels(g,actor:Node3D,t:float):
	# Integrate each axle separately. A leading foot, the inside wheel on a
	# bend and the back wheel all travel different distances in the same frame.
	for n:Node3D in wheels:
		var data:Array=wheels[n]
		data[1]+=(n.global_position-data[0]).dot(actor.global_basis.z)/data[2]
		data[0]=n.global_position
		n.rotation.x=data[1]
	sample_trail(g,t)

func sample_trail(g,t:float):
	phase=t
	if not braking and t>=.64:
		braking=true
		g.sound.extra("skid",-14.+4.*strength,1.18)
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
