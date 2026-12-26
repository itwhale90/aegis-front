extends Node3D
const FX=preload("res://combat_fx.gd")
var cam := Camera3D.new()
var actors:Array[Node3D]=[]
var anim:Array[AnimationPlayer]=[]
var fx=[]
var jets=[]
var tips=[]
var lamp := OmniLight3D.new()
var clock:=0.0
var speed:=1.0
var paused:=false
var wide:=false
var hud:=Label.new()
var footer:=Label.new()
var test:bool="--shots" in OS.get_cmdline_user_args()
var seen:={}
var hp:=[6,6]
var hits:=0
var voices:Array[AudioStreamPlayer]=[]
var cues:={}
var samples:={}
var muted:=false

func sound(kind:String, slot:int):
	var key:=kind+str(beat)
	if cues.has(key):return
	cues[key]=true
	var voice:=voices[slot]
	rates[voice]=[1.0,1.18,1.06,.87,1.0][beat] if kind!="jet" else 1.0
	voice.stream=samples["res://sfx/"+kind+str(idx)+".wav"]
	voice.volume_db=-80 if muted else (-4 if beat in [1,2] else -1)
	voice.pitch_scale=speed*rates.get(voice,1.0)
	voice.play()
	if test or "--audio-check" in OS.get_cmdline_user_args(): print("SFX ",key," @ ",clock," playing=",voice.playing)
var idx:=0
var beat:=0
var rigs:=[]
var freeze:=0.0
var shock:=0.0
var last_hit:=-1
var contact_point:=Vector3.ZERO
var reach:Array[Vector3]=[]
var rates:Dictionary={}
var claws:Array[Node3D]=[]
const TIMES=[1.6,4.65,7.7]
const NAMES=["01   /   LANCE BREAK","02   /   WOLF CLAW","03   /   STAR PIERCER"]

func _ready():
	if test:DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path("res://../review/"))
	for k in 7:
		var voice:=AudioStreamPlayer.new()
		add_child(voice)
		voices.append(voice)
	for k in 3:
		for kind in ["jet","weapon","impact"]:
			var path:String="res://sfx/"+kind+str(k)+".wav"
			samples[path]=load(path)
	add_child(preload("res://deck.gd").new())
	add_child(cam)
	cam.current=true
	cam.near=.05
	cam.fov=34
	add_child(lamp)
	lamp.omni_range=3
	lamp.light_color=Color("ff9a52")
	lamp.light_energy=0
	for scene in [preload("res://regulus.glb"),preload("res://model.glb")]:
		var root:=Node3D.new()
		add_child(root)
		var m:Node3D=scene.instantiate()
		root.add_child(m)
		m.scale=Vector3.ONE*.012
		var a:AnimationPlayer=m.find_children("*","AnimationPlayer",true,false)[0]
		a.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
		anim.append(a)
		actors.append(root)
		rigs.append(preload("res://rig.gd").new(root,a,actors.size()==2))
		var trail:=FX.new()
		add_child(trail)
		trail.cam=cam
		if actors.size()==2:
			trail.blue=Color("ff325f")
			trail.gold=Color("ff3966")
		fx.append(trail)
		jets.append([m.find_child("nozzleL",true,false),m.find_child("nozzleR",true,false)])
		tips.append(m.find_child("lance" if actors.size()==1 else "tip1L",true,false))
	for id in ["tip0L","tip2L"]:
		claws.append(actors[1].find_child(id,true,false))
	for k in 5:
		var n:=1 if k in [1,2,3] else 0
		actors[n].rotation.y=PI/2 if not n else -PI/2
		rigs[n].hover(MARKS[k]+n*.7)
		rigs[n].attack(k,0,0)
		reach.append(tip(k)-actors[n].position)
	for l in [hud,footer]:
		var bar:=ColorRect.new()
		bar.color=Color("07101bf4")
		bar.size=Vector2(1440,62)
		bar.position.y=0 if l==hud else 748
		add_child(bar)
		bar.add_child(l)
		l.size=bar.size
		l.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
		l.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
		l.add_theme_font_size_override("font_size",21 if l==hud else 17)
		l.modulate=Color("d2eeff")
	print("RENDERER ",RenderingServer.get_current_rendering_method())

func reset():
	cues.clear()
	for voice in voices:
		voice.stop()
		voice.stream_paused=false
	freeze=0
	shock=0
	last_hit=-1
	clock=0
	hp=[6,6]
	hits=0
	for f in fx: f.clear()

func _unhandled_key_input(e):
	if not e.pressed or e.echo:return
	match e.keycode:
		KEY_SPACE:
			paused=not paused
			for voice in voices: voice.stream_paused=paused
		KEY_M:
			muted=not muted
			for voice in voices: voice.volume_db=-80 if muted else 0
		KEY_R: reset(); paused=false
		KEY_C: wide=not wide
		KEY_S:
			speed=.35 if speed==1 else 1.0
			for voice in voices: voice.pitch_scale=speed*rates.get(voice,1.0)
		KEY_F: DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_WINDOWED if DisplayServer.window_get_mode()==DisplayServer.WINDOW_MODE_FULLSCREEN else DisplayServer.WINDOW_MODE_FULLSCREEN)
		KEY_ESCAPE: get_tree().quit()


const MARKS=[2.25,5.12,5.66,6.48,9.68]
const STOP=[.105,.035,.056,.146,.185]
const POWER=[.93,.52,.66,1.12,1.22]
const TITLES=["LANCE BREAK","RAKE   /   I","RISING FANG   /   II","TWIN CRUSH   /   III","STAR PIERCER"]

func claw(s:String,k:=1)->Vector3:
	return rigs[1].joints["tip"+str(k)+s].to_global(Vector3(8 if s=="L" else -8,-13,-2.2))

func tip(k:int)->Vector3:
	if k==1:return claw("R")
	if k==2:return claw("L")
	if k==3:return (claw("L")+claw("R"))*.5
	return tips[0].to_global(Vector3(.78,-.34,.7).normalized()*92)

func window(t:float,a:float,b:float,c:float,d:float)->float:
	return smoothstep(a,b,t)*(1-smoothstep(c,d,t))

func _process(delta):
	if paused:return
	var dt:float=(1.0/60 if test else minf(delta,.05))*speed
	shock*=exp(-dt*14)
	if freeze>0:
		freeze=maxf(0,freeze-dt)
	else:
		clock+=dt
		if hits<5:clock=minf(clock,MARKS[hits])
	if clock>12:
		if test:
			assert(hits==5 and hp==[4,1])
			print("V2 PASS ",hits," ",hp)
			get_tree().quit()
			return
		reset()
	idx=0 if clock<3.72 else (1 if clock<8.13 else 2)
	beat=0 if idx==0 else (4 if idx==2 else (1 if clock<5.39 else (2 if clock<6.0 else 3)))
	var i:=idx%2
	var j:=1-i
	var direction:=1.0 if i==0 else -1.0
	var u:float=clock-MARKS[beat]
	var entry:float=clock-MARKS[1 if i else beat]
	var exit_time:float=clock-MARKS[3 if i else beat]
	var dash:=window(entry,-.64,-.25,-.12,.12)
	var close:=smoothstep(-.62,-.04,entry)*(1-smoothstep(.22,1.18,exit_time))
	var jump:=window(clock-MARKS[3 if i else 4],-.46,-.17,-.16,.025)
	var actor:=actors[i]
	var enemy:=actors[j]
	for n in 2:
		rigs[n].hover(clock+n*.7)
		actors[n].rotation=Vector3(0,PI/2 if n==0 else -PI/2,0)
		actors[n].position=Vector3(-2.85 if n==0 else 2.85,.19+.046*sin(3*clock+n*2),0)
	var recoil:=0.0
	for k in range(1 if i else beat,(4 if i else beat+1)):
		var age:float=clock-MARKS[k]
		if age>=0 and age<1.18:
			var strength:float=POWER[k]
			rigs[j].react(k,age,strength)
			var push:=window(age,0,.19,.21,1.16)*strength
			recoil+=push
			enemy.position+=Vector3(direction*.64,.36 if k==2 else (-.105 if k==3 else .18),.22 if k==1 else -.08)*push
			enemy.rotation.z-=direction*push*.18
			enemy.rotation.y+=push*(.32 if k==1 else -.21)
	if i:
		for k in range(1,4):
			rigs[i].attack(k,clock-MARKS[k],dash if k==1 else 0.0)
	else:rigs[i].attack(beat,u,dash)
	var coil:=window(entry,-1.1,-.64,-.63,-.26)
	actor.position+=Vector3(-direction*.46,-.115,.09)*coil
	var near_pos:=Vector3(direction*(1.37 if i else .96),.22,.03)
	actor.position=actor.position.lerp(near_pos,close)
	actor.position.y+=jump*(.95 if beat==3 else .68)+dash*.14
	actor.position.z+=direction*.42*dash
	actor.rotation.z=-direction*(.21*dash-.13*coil-.15*window(exit_time,.23,.52,.55,1.05))
	var target:=enemy.position+Vector3(-direction*.32,.88,0)
	var correction:=target-actor.position-reach[beat]
	var lock_weight:=window(u,-.205,0,.045,.26)
	actor.position+=correction*lock_weight
	actor.position+=(target-tip(beat))*window(u,-.055,0,0,.046)
	if entry>=-.74 and entry<0:sound("jet",0)
	if u>=(-.31 if beat==3 else (-.235 if i else -.33)):sound("weapon",1+beat%2)
	if dash>.08 or (exit_time>.29 and exit_time<.79):
		for k in 2:fx[i].trace(k,jets[i][k].global_position)
	if u>-.17 and u<.155:
		if i:
			for s in ["L","R"]:
				if (beat==1 and s=="L") or (beat==2 and s=="R"):continue
				for k in 3:fx[i].trace((2 if s=="L" else 5)+k,claw(s,k))
		else:fx[i].trace(2,tip(beat))
	if hits==beat and u>=0:
		hits+=1
		last_hit=beat
		freeze=STOP[beat]
		shock=POWER[beat]
		contact_point=tip(beat)
		var error:=contact_point.distance_to(target)
		print("CONTACT ",beat," error=",error," actor=",actor.position)
		assert(error<.02)
		hp[j]-=[2,0,0,2,3][beat]
		sound("impact",3+beat%4)
		var normal:=Vector3(direction,.68 if beat==2 else (-.75 if beat==3 else 0.0),.12).normalized()
		if beat==3:
			for s in ["L","R"]:fx[i].burst(claw(s),normal,.78)
		else:fx[i].burst(contact_point,normal,shock)
		lamp.position=contact_point+Vector3(0,.08,.32)
		lamp.light_color=Color("ff5272") if i else Color("ffb561")
	lamp.light_energy=shock*3.3
	var zoom:=smoothstep(-.85,-.025,entry)*(1-smoothstep(.21,1.33,exit_time))
	var focus:=Vector3(0,1.02,0).lerp(Vector3(direction*2.1,1.03+.39*jump,0),zoom)
	var yaw:=.31*sin(clock*1.72)+direction*.13*zoom
	if i:yaw+=.23*sin(5*entry)*zoom
	var height:=lerpf(2.65,.7,zoom)+.25*sin(clock*3)-.48*jump
	var dist:=lerpf(8.6,4.65,zoom)+.83*jump
	if wide:
		focus=Vector3(0,1,0)
		height=3
		yaw=0
		dist=9
	cam.position=focus+Vector3(sin(yaw)*dist,height,cos(yaw)*dist)
	cam.look_at(focus)
	if not wide:
		cam.rotate_object_local(Vector3.BACK,.052*zoom*direction+.016*shock*sin(fx[0].time*101))
		cam.position+=cam.basis.x*.078*shock*direction+Vector3.UP*.047*shock*cos(115*fx[0].time)
	for f in fx:f.draw_frame(dt)
	hud.text="R15    REGULUS     %d / 6                //                %s                //                FENRIR    F23     %d / 6"%[hp[0],TITLES[beat] if entry>-.98 else "V2   /   CROSSFIRE",hp[1]]
	footer.text="SPACE   PAUSE          R   REPLAY          S   %.2fx          C   CAMERA          F   FULLSCREEN          M   SOUND          ESC   EXIT"%speed
	if test and last_hit>=0 and freeze<STOP[last_hit]*.55 and not seen.has(last_hit):
		seen[last_hit]=true
		capture(str(last_hit))

func capture(id:String):
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(ProjectSettings.globalize_path("res://")+"../review/"+id+".png")
