extends RefCounted
# Board travel lives here. The animation never writes to a logical tile.
const Standard=preload("res://standard.gd")
const Roller=preload("res://roller_rig.gd")
var path:=PackedVector3Array()
var poses:Array
var special:bool
var native_clip:bool
var start_turn:float
var end_turn:float
var wind:float
var recovery:float
var strength:float
var phase:=0.
var resting_waist:=Quaternion.IDENTITY

func restore_waist(body):
	# Regulus has no waist rotation track in hover. Never let a procedural
	# sample become the next frame's rest pose, including after Skip.
	if not native_clip and not body is Standard:
		body.joints.waist.quaternion=resting_waist

func start(g,actor:Node3D,rig,event:Dictionary,finish:String)->float:
	special=event.kind=="jump"
	native_clip=rig.profile.get("motion",{}).get("drive")=="air"
	if not native_clip and not rig is Standard:resting_waist=rig.joints.waist.quaternion
	poses=g.fight.catalog.flight["C" if special else "mix"]
	for cell in event.path:path.append(g.yard.point(cell))
	var last:=path.size()-1
	var face:float={"E":PI/2,"W":-PI/2,"N":PI,"S":0.0}.get(finish,yaw(last))
	start_turn=wrapf(yaw(0.)-actor.rotation.y,-PI,PI)
	end_turn=wrapf(face-yaw(last),-PI,PI)
	var bends:=0
	for i in range(1,last):
		if absf((path[i]-path[i-1]).dot(path[i+1]-path[i]))<.1:bends+=1
	var steps:float=path[0].distance_to(path[last])/g.yard.STEP if special else float(last)
	strength=1. if special else clampf(.44+.2*steps,.64,1.)
	var run:float=(.53+.079*steps if special else .345+.117*steps+.064*bends)
	var duration:=run+.069*absf(start_turn)+.061*absf(end_turn)
	wind=.069*absf(start_turn)/duration
	recovery=.061*absf(end_turn)/duration
	return duration

func point(q:float)->Vector3:
	q=clampf(q,0.,path.size()-1)
	var i:=mini(int(q),path.size()-2)
	var v:=path[i].lerp(path[i+1],q-i)
	var corner:=roundi(q)
	var d:=absf(q-corner)
	if d<.33 and corner>0 and corner<path.size()-1:
		v+=(path[corner-1]+path[corner+1]-2.*path[corner])*pow(.33-d,2.)/1.32
	# Clear a rising ledge before crossing its lip, settle after descending.
	if not special and path[i].y!=path[i+1].y:
		var up:=path[i].y<path[i+1].y
		v.y=lerpf(path[i].y,path[i+1].y,smoothstep(.04 if up else .44,.56 if up else .96,q-i))
	return v

func yaw(q:float)->float:
	var tangent:=point(q+.56)-point(q-.48)
	return atan2(tangent.x,tangent.z)

func travel(t:float)->float:
	# Integral of the same acceleration / cruise / brake envelope as the study.
	var a:=clampf((t-.08)/.17,0.,1.)
	var b:=clampf((t-.60)/.22,0.,1.)
	return clampf((.085*a*a+maxf(0.,t-.25)-.11*b*b-maxf(0.,t-.82))/.545,0.,1.)

func fly(actor:Node3D,body,clock:float,lift:float):
	var t:=clampf((clock-wind)/(1.-wind-recovery),0.,1.)
	phase=t
	var q:=travel(t)*(path.size()-1)
	var heading:=yaw(q)-start_turn*(1.-smoothstep(0.,wind+.08,clock))
	actor.rotation=Vector3(0.,heading+end_turn*smoothstep(.84-recovery,1.,clock),0.)
	var height:=smoothstep(.065,.405,t)*(1.-smoothstep(.54,.925,t))*(1.8 if special else .34*strength)
	actor.position=point(q)+Vector3.UP*(lift+height)
	if native_clip:
		body.seek(body.profile.clips.special if special else "boost",t)
		if strength<1.:
			# Keep the bore and visor steady while softening one-tile hops.
			var chest:Node3D=body.joints.waist
			var before:=chest.quaternion
			chest.rotation.x=lerpf(chest.rotation.x,.095,(1.-strength)*smoothstep(.05,.2,t)*(1.-smoothstep(.81,.98,t)))
			var correct:=chest.quaternion.inverse()*before
			for name in ["neck","shoulderL","shoulderR"]:
				body.joints[name].quaternion=correct*body.joints[name].quaternion
		return
	if body is Roller:
		# A roller scout can jump. Start from the truck's supported pose,
		# then let the hips take the wheels off the ground until touchdown.
		body.hover(0.)
	var f:=t*(poses.size()-1)
	var i:=mini(floori(f),poses.size()-2)
	var row:Array=poses[i]
	var values:=PackedFloat32Array()
	for n in row.size():values.append(lerpf(row[n],poses[i+1][n],f-i))
	actor.position.y+=values[4]*values[0]*strength*.016
	retarget(body,values)

# Keep the weapon-specific grips. Standard meshes have fewer pivots and
# include the foot in the shin, so they need less pitch than the SD rigs.
func retarget(body,k:PackedFloat32Array):
	var basic:=body is Standard
	var j:Dictionary=body.joints
	var torso:Node3D=j.chest if basic else j.waist
	var w:=k[0]*strength
	var pitch:=deg_to_rad(k[1])*(.66 if basic else .87)
	var twist:=deg_to_rad(k[2])*(.45 if basic else .68)
	var tilt:=deg_to_rad(k[3])
	var home:=torso.quaternion
	# The study specifies angles from vertical. Some legacy hulls already
	# lean 30 degrees at idle. Subtract that lean from both child chains.
	var level:=Quaternion.IDENTITY
	if not basic:
		var hull:Node3D=torso.get_parent()
		level=Quaternion(Vector3.RIGHT,-hull.rotation.x)
	torso.quaternion=home.slerp(level*Quaternion.from_euler(Vector3(pitch,twist,tilt)),w)
	var counter:=torso.quaternion.inverse()*home
	if j.has("neck"):j.neck.quaternion=counter*j.neck.quaternion
	for side in 2:
		var suffix:=str(side) if basic else ("L" if side==0 else "R")
		var hip:Node3D=j["hip"+suffix]
		var knee:Node3D=j["knee"+suffix]
		var base:=5+side*6
		var sign_x:=1. if side else -1.
		var spread:=deg_to_rad(12. if special else 7.)*sign_x
		var size:=.76 if basic else .95
		var thigh:=deg_to_rad(k[base])*size
		var shin:=deg_to_rad(k[base+2])*size
		var boot:=deg_to_rad(k[base+4])*size
		hip.quaternion=hip.quaternion.slerp(level*Quaternion.from_euler(Vector3(thigh,0.,spread)),strength*k[base+1])
		knee.quaternion=knee.quaternion.slerp(Quaternion(Vector3.RIGHT,shin-thigh),strength*k[base+3])
		if not basic:
			var ankle:Node3D=j["ankle"+suffix]
			ankle.quaternion=ankle.quaternion.slerp(Quaternion(Vector3.RIGHT,boot-shin),strength*k[base+5])
		var arm:Node3D=j.get(("arm" if basic else "shoulder")+suffix)
		if arm:
			arm.quaternion=Quaternion.IDENTITY.slerp(counter,.76)*arm.quaternion
			if special:
				var sail:=smoothstep(.09,.22,phase)*(1.-smoothstep(.28,.44,phase))+smoothstep(.62,.77,phase)*(1.-smoothstep(.81,.97,phase))
				arm.rotation.x+=sail*(.86 if side else -.21)
				arm.rotation.z+=sail*sign_x*.32
