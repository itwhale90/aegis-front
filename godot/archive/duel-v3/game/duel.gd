extends Node3D
const Unit=preload("res://unit.gd")
const HIT=1.08
const FLOOR_HIT=4.47
var roster:Array=JSON.parse_string(FileAccess.get_file_as_string("res://roster.json"))
var a:Unit
var b:Unit
var cam:=Camera3D.new()
var lamp:=OmniLight3D.new()
var rubble:=preload("res://impact.gd").new()
var left:=OptionButton.new()
var right:=OptionButton.new()
var inspect:bool="--clean" in OS.get_cmdline_user_args()
var inspect_button:Button
var guard:=CheckButton.new()
var cycle:=CheckButton.new()
var status:=Label.new()
var progress:=ColorRect.new()
var test:bool="--matrix" in OS.get_cmdline_user_args()
var clock:=0.0
var freeze:=0.0
var carry:=0.0
var min_gap:=INF
var shock:=0.0
var speed:=1.0
var paused:=false
var muted:=false
var wide:=false
var cues:={}
var voices:=[]
var rates:={}
var hits:=0
var impact_age:=-1.0
var spans:=[]
var anchors:=[Vector3.ZERO,Vector3.ZERO,Vector3.ZERO]
var offsets:=[Vector3.ZERO,Vector3.ZERO,Vector3.ZERO]
var times:=[]
var blocking:=false
var combo:=false
var bash:=false
var passed:=0
var stop_button:Button
var camera_button:Button
var slow_button:Button
var mute_button:Button
var font:=FontVariation.new()

func cue(slot:int,id:String,volume:float,pitch:=1.0,tag:=""):
	var key:String=id if tag=="" else tag
	if cues.has(key):return
	cues[key]=volume
	var voice:AudioStreamPlayer=voices[slot]
	voice.stream=load("res://sfx/"+id+".wav")
	voice.volume_db=-80 if muted else volume
	voice.set_meta("level",volume)
	rates[voice]=pitch
	voice.pitch_scale=pitch*speed
	voice.play()


func _ready():
	if test:DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path("res://../review/"))
	add_child(rubble)
	for k in 16:
		var voice:=AudioStreamPlayer.new()
		add_child(voice)
		voices.append(voice)
	add_child(preload("res://deck.gd").new())
	add_child(cam)
	cam.current=true
	cam.fov=34
	add_child(lamp)
	lamp.omni_range=3
	font.base_font=preload("res://NotoSansKR.ttf")
	font.variation_opentype={0x77676874:550}
	ui()
	if test:
		left.select(0)
		right.select(0)
	start()

func row(y:float)->HBoxContainer:
	var bg:=ColorRect.new()
	bg.color=Color("071322f5")
	bg.size=Vector2(1440,78)
	bg.position.y=y
	add_child(bg)
	var box:=HBoxContainer.new()
	bg.add_child(box)
	box.alignment=BoxContainer.ALIGNMENT_CENTER
	box.size=bg.size
	box.add_theme_constant_override("separation",14)
	var theme:=Theme.new()
	theme.default_font=font
	theme.default_font_size=19
	box.theme=theme
	return box

func link(parent:Control,title:String,action:Callable)->Button:
	var btn:=Button.new()
	btn.text=title
	btn.custom_minimum_size=Vector2(108,44)
	btn.size_flags_vertical=Control.SIZE_SHRINK_CENTER
	btn.focus_mode=Control.FOCUS_NONE
	btn.pressed.connect(action)
	parent.add_child(btn)
	return btn

func title(parent:Control,value:String,color:String):
	var label:=Label.new()
	label.text=value
	label.modulate=Color(color)
	parent.add_child(label)

func ui():
	var top:=row(0)
	title(top,"AEGIS   /   3.4","71e2ff")
	for menu in [left,right]:
		title(top,"공격" if menu==left else "방어","a9c6db")
		top.add_child(menu)
		menu.custom_minimum_size=Vector2(165,46)
		menu.size_flags_vertical=Control.SIZE_SHRINK_CENTER
		for spec in roster:menu.add_item(spec.name)
		menu.get_popup().add_theme_font_override("font",font)
		menu.item_selected.connect(func(_id):start())
		menu.focus_mode=Control.FOCUS_NONE
		if menu==left:link(top,"⇄  교체",swap)
	left.select(1)
	right.select(2)
	guard.text="방패 차단"
	guard.button_pressed=true
	guard.pressed.connect(start)
	top.add_child(guard)
	cycle.text="자동 순회"
	top.add_child(cycle)
	for check in [guard,cycle]:check.focus_mode=Control.FOCUS_NONE
	link(top,"다음 조합",next)
	var bottom:=row(732)
	bottom.add_child(status)
	status.custom_minimum_size.x=490
	status.modulate=Color("89edff")
	link(bottom,"다시 재생",start)
	stop_button=link(bottom,"일시정지",pause)
	slow_button=link(bottom,"속도 1×",slow)
	camera_button=link(bottom,"연출 시점",camera)
	inspect_button=link(bottom,"접점 검수",toggle_inspect)
	mute_button=link(bottom,"소리 켜짐",mute)
	add_child(progress)
	progress.position.y=726
	progress.size=Vector2(1440,6)
	progress.color=Color('44d6df')

func swap():
	var temp:=left.selected
	left.select(right.selected)
	right.select(temp)
	start()

func next():
	right.select((right.selected+1)%roster.size())
	if right.selected==0:left.select((left.selected+1)%roster.size())
	start()

func pause():
	paused=not paused
	stop_button.text="계속" if paused else "일시정지"
	for voice in voices:voice.stream_paused=paused

func camera():
	wide=not wide
	camera_button.text="전경 시점" if wide else "연출 시점"

func slow():
	speed=.35 if speed==1 else 1.0
	slow_button.text="속도 1×" if speed==1 else "속도 0.35×"
	for voice in voices:voice.pitch_scale=speed*rates.get(voice,1.0)

func toggle_inspect():
	inspect=not inspect
	update_visibility()

func update_visibility():
	inspect_button.text="효과 복원" if inspect else "접점 검수"
	for obj in [a,b]:obj.fx.visible=not inspect
	rubble.visible=not inspect and impact_age>=0 and impact_age<2.1
	lamp.visible=not inspect

func mute():
	muted=not muted
	mute_button.text="음소거" if muted else "소리 켜짐"
	for voice in voices:voice.volume_db=-80 if muted else voice.get_meta("level",0.0)

func _unhandled_key_input(e):
	if not e.pressed or e.echo:return
	match e.keycode:
		KEY_SPACE:pause()
		KEY_R:start()
		KEY_C:camera()
		KEY_S:slow()
		KEY_M:mute()
		KEY_H:toggle_inspect()
		KEY_N:next()
		KEY_X:swap()
		KEY_ESCAPE:get_tree().quit()

func unit(index:int)->Unit:
	var obj:=Unit.new()
	add_child(obj)
	obj.setup(roster[index],cam)
	return obj

func start():
	if test:
		column=0
		last_frame=0
		if passed%4==0:sheet=Image.create(1428,432,false,Image.FORMAT_RGBA8)
	if paused:pause()
	for voice in voices:voice.stop()
	if a!=null and b!=null and a.spec.id==roster[left.selected].id and b.spec.id==roster[right.selected].id:
		a.fx.clear()
		b.fx.clear()
	else:
		if a!=null:a.free()
		if b!=null:b.free()
		a=unit(left.selected)
		b=unit(right.selected)
	update_visibility()
	guard.disabled=not b.spec.has("block")
	blocking=not guard.disabled and guard.button_pressed
	combo=a.spec.style=="claw"
	bash=a.spec.style=="shield"
	times=[0.0,.53,1.58] if combo else [0.0]
	stamps=[-.14,0.0,.53,1.17,1.58,2.08] if combo else [-.18,0.0,.14,.39,.84,1.32]
	spans.clear()
	a.position=Vector3.ZERO
	a.rotation=Vector3(0,PI/2,0)
	for n in times.size():
		a.rig.hover(HIT+times[n])
		pose(n,0,0)
		spans.append(a.tip(n))
	cues.clear()
	hits=0
	clock=0
	freeze=0
	carry=0
	min_gap=INF
	shock=0
	impact_age=-1
	rubble.visible=false
	lamp.light_energy=0
	lamp.light_color=Color("ffab65")

func pose(n:int,t:float,dash:float):
	if bash:
		a.rig.blend("dash",dash*.67)
		a.rig.blend("coil",pulse(t,-.71,-.31,-.22,0))
		a.rig.blend("strike",pulse(t,-.23,0,.05,.36))
		a.rig.blend("follow",pulse(t,.04,.28,.36,.68)*.8)
	else:a.rig.attack(n+1 if combo else 4,t,dash)

func pulse(t:float,l:float,m:float,n:float,r:float)->float:
	return smoothstep(l,m,t)*(1-smoothstep(n,r,t))

var sheet:Image
var column:=0
var stamps:=[]
var costs:Array[float]=[]
var intervals:Array[float]=[]
var last_frame:=0
var readback:=false
var version:="clean" if inspect else "after"
func review(t:float):
	if column>=stamps.size() or t+.00001<stamps[column]:return
	var col:=column
	column+=1
	readback=true
	await RenderingServer.frame_post_draw
	var pic:=get_viewport().get_texture().get_image()
	pic=pic.get_region(Rect2i(0,80,1440,648))
	pic.resize(236,106,Image.INTERPOLATE_BILINEAR)
	pic.convert(Image.FORMAT_RGBA8)
	sheet.blit_rect(pic,Rect2i(0,0,236,106),Vector2i(col*238,(passed%4)*108))
	if col==stamps.size()-1:
		sheet.save_png(ProjectSettings.globalize_path("res://")+"../review/"+version+str(passed/4)+".png")

func _process(delta):
	var tick:=Time.get_ticks_usec()
	if test and last_frame>0 and not readback:intervals.append((tick-last_frame)*.001)
	last_frame=tick
	readback=false
	if paused:return
	var dt:float=(1.0/30 if test else minf(delta,.12))*speed
	shock*=exp(-dt*13)
	var budget:=dt+carry
	var stop_time:=minf(freeze,budget)
	freeze-=stop_time
	var wanted:=clock+budget-stop_time
	clock=wanted
	if hits<times.size():clock=minf(clock,HIT+times[hits])
	elif combo and not blocking and impact_age<0:clock=minf(clock,HIT+1.92)
	carry=wanted-clock
	var t:=clock-HIT
	var duration:=HIT+((3.47 if not blocking else 2.58) if combo else (1.46 if blocking else 2.24))
	progress.size.x=1440*clock/duration
	if clock>=duration:
		if test:
			assert(hits==times.size() and min_gap>=-.001)
			if not combo and not blocking:assert(b.fx.scars[0].size()>0)
			if combo and not blocking:assert(impact_age>=0)
			print("min gap ",min_gap," PASS ",a.spec.id," vs ",b.spec.id," guard=",blocking," hits=",hits)
			passed+=1
			if passed==roster.size()*(roster.size()+roster.filter(func(item):return item.has("block")).size()):
				costs.sort()
				intervals.sort()
				print("MATRIX PASS ",passed," CPU median/p95 ",costs[costs.size()/2]," ",costs[int(costs.size()*.95)]," frame median/p95 ",intervals[intervals.size()/2]," ",intervals[int(intervals.size()*.95)])
				get_tree().quit()
			elif not guard.disabled and blocking:
				guard.button_pressed=false
				start()
			else:
				guard.button_pressed=true
				next()
		elif cycle.button_pressed:next()
		else:start()
		return
	var n:=0 if not combo or t<.27 else (1 if t<.87 else 2)
	var u:float=t-times[n]
	var last:float=t-times.back()
	var dash:=pulse(t,-.89,-.49,-.26,0)
	var approach:=clampf((t+.77)/.77,0,1)
	var withdraw:=smoothstep(.08,.85,last)
	var launch:=combo and not blocking
	var air:=pulse(t,.71,1.39,1.58,2.61) if launch else 0.0
	var lift:=pulse(t,.89,1.32,1.36,1.58) if combo else 0.0
	a.rig.hover(clock)
	b.rig.hover(clock+.61)
	a.rotation=Vector3(0,PI/2,-dash*.19)
	b.rotation=Vector3(0,-PI/2,0)
	b.position=Vector3(1.16,.2+.034*sin(clock*3),0)
	var push:float=(.36 if blocking else (3.95 if bash else 3.25))/b.weight
	var slide:=clampf(t/1.57,0,1)
	if blocking:
		b.rig.blend("guard",pulse(t,-.79,-.2,times.back()+.31,times.back()+1.06))
		b.rig.blend("block",pulse(u,-.18,0,.07,.26))
		b.position.x+=push*smoothstep(0,.27,last)
	elif not combo:
		b.position.x+=push*(1-pow(1-slide,2.44))
		b.position.y+=.27*pulse(t,0,.12,.14,.32)/b.weight
		
		if t>=.33:cue(5,"skid",-3,1/sqrt(b.weight))
	for k in times.size():
		var age:float=t-times[k]
		if age<=.72 and (age>=-.63 or k==0):pose(k,age,dash if k==0 else 0)
		if age<0:continue
		var power:float=(.34 if blocking else 1.0)/sqrt(b.weight)
		if age<.53 and not blocking:b.rig.react(k+1,age,power)
		var bump:=pulse(age,0,.13,.17,.54)*power
		b.rotation.z-=.19*bump
		b.rotation.y+=.16*bump
		if combo and not blocking:b.position.x+=[.24,.34,.86][k]*smoothstep(0,.33,age)
	if not combo and not blocking:b.skid(t,dt)
	if launch:airborne(t+2.55,b)
	var goal:=b.target(blocking)
	var rush:bool=a.spec.style=="lance" and not blocking
	var retreat:=.98 if blocking else .74
	var gap:=a.width+b.width+.19
	var advance:=maxf(gap,spans[0].x+b.width+(.4 if blocking else 0))
	var base:=Vector3(1.16-advance,.2,0)
	if combo:base.x+=.24*smoothstep(0,.36,t)+.34*smoothstep(.53,.89,t)
	var travel:=approach*approach*(2.1-1.1*approach)
	a.position=Vector3(-6.1,.23,0).lerp(base,travel)
	a.position.x-=.21*pulse(t,-1.08,-.8,-.76,-.49)
	a.rotation.z+=.12*pulse(last,.1,.34,.38,.8)
	a.position.y+=.24*dash+3.54*air+lift*.86
	if rush:
		a.position.x+=(advance+push+2.92)*(1-pow(1-clampf(t/1.39,0,1),2.04))
		a.position.z-=(gap+.78)*pulse(t,0,.175,.85,1.76)
		a.position.y+=1.01*pulse(t,0,.19,.48,1.16)
		a.rotation.y+=PI*smoothstep(.65,1.52,t)
		b.rotation.y+=PI*smoothstep(1.29,2.03,t)
	else:
		a.position.x-=retreat*withdraw
		if bash and not blocking:a.position.x+=push*.38*(1-pow(1-clampf(t/.81,0,1),2))
	# Match the contact pose without inheriting the defender's recoil.
	var aim:=pulse(u,-.21,0,0,.13 if rush or n==2 else .22)
	var anchor:=goal
	if hits>n:
		anchor=anchors[n]
	if hits==n and clock>=HIT+times[n]:anchors[n]=goal
	var path:=a.position
	var correction:Vector3=anchor-spans[n]-path
	if hits>n:
		correction=offsets[n]
	elif clock>=HIT+times[n]:
		offsets[n]=correction
	a.position+=correction*aim
	a.position+=(anchor-a.tip(n))*pulse(u,-.061,0,0,.052)
	# Separate the chassis along the pass lane, preserving the tip at contact.
	var delta_x:=b.position.x-a.position.x
	if rush and t>0 and t<.95:
		var lane:=sqrt(maxf(0,gap*gap-delta_x*delta_x))
		a.position.z=minf(a.position.z,b.position.z-lane)
	elif not rush:
		a.position.x=minf(a.position.x,b.position.x-gap)
	min_gap=minf(min_gap,Vector2(b.position.x-a.position.x,a.position.z-b.position.z).length()-gap)
	var exhaust:=maxf(dash,pulse(t,.69,.92,1.12,1.37) if launch else 0)
	if rush:exhaust=maxf(exhaust,pulse(t,0,.16,.54,.81))
	a.fx.exhaust(a.ports,exhaust)
	if t>=-.86:cue(0,"jet1" if combo else "jet2",-3)
	if launch and t>=.69:cue(6,"jet1",-3,1.23)
	if u>-.186 and u<.146:
		if combo:
			for side in ["L","R"]:
				if (n==0 and side=="L") or (n==1 and side=="R"):continue
				for k in 3:a.fx.trace((2 if side=="L" else 5)+k,a.finger(side,k))
		else:a.fx.trace(2,a.tip())
	if u>=(-.24 if combo else -.33):
		cue(7+n,"weapon1" if combo else ("pass" if bash else "weapon2"),-3,1.1-n*.1,"swing"+str(n))
	if hits==n and clock>=HIT+times[n]:
		print("contact ",a.spec.id," ",b.spec.id," ",n," gap ",delta_x-gap," error ",goal.distance_to(a.tip(n)))
		assert(goal.distance_to(a.tip(n))<.02 and a.position.is_finite() and b.position.is_finite())
		hits+=1
		freeze=[.055,.074,.145][n] if combo else .125
		shock=(.68 if blocking else 1.04)*(1.24 if bash or n==2 else 1.0)
		cue(10+n,"impact0" if blocking else ("impact1" if combo else "impact2"),-2,1.11-.11*n,"hit"+str(n))
		var source=b.fx if blocking else a.fx
		source.gold=Color("45dfff") if blocking else Color(a.spec.color if combo else "ff9c35")
		source.burst(goal,Vector3(1,.8 if n==1 else (-.86 if n==2 else 0),.1).normalized(),shock*.78)
		lamp.light_color=source.gold
		lamp.position=goal+Vector3.BACK*.39

	lamp.light_energy=shock*2.18
	if impact_age>=0:impact_age+=dt
	rubble.show_at(-1 if inspect else impact_age)
	for obj in [a,b]:obj.fx.draw_frame(dt)
	var center:Vector3=(a.position+b.position)*.5+Vector3.UP*.86
	var span:=absf(a.position.x-b.position.x)
	var depth:=absf(a.position.y-b.position.y)
	var distance:=5.16+maxf(0,span-1.75)*.98+depth*1.66+absf(a.position.z-b.position.z)*.48
	var yaw:=.20*sin(t*3.17)
	if launch:
		distance+=.64*pulse(t,.82,1.23,2.33,2.76)
	if rush:yaw-=.48*pulse(t,-.1,.19,.38,.7)
	if wide:
		center=Vector3(1.3,1.28,0)
		cam.position=center+Vector3(0,4,15.8)
	else:
		cam.position=center+Vector3(distance*yaw,.84+span*.14-.85*air+(2.75*pulse(t,-.13,.19,.36,.76) if rush else 0),distance)
	cam.look_at(center)
	if not wide and not inspect:cam.position+=cam.basis.x*.083*shock+Vector3.UP*.044*shock*cos(91*a.fx.time)
	var action:String={"lance":"창 돌진","claw":"클로 3연타","shield":"방패 밀치기"}[a.spec.style]
	var result:="방패 차단" if blocking else ("공중 추격" if combo else "지면 제동")
	status.text="%s  ·  %s   /   %s  ·  %s"%[a.spec.name,action,b.spec.name,result]

	if test:
		costs.append(.001*(Time.get_ticks_usec()-tick))
		if DisplayServer.get_name()!="headless":review(t)

func capture(id:String):
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(ProjectSettings.globalize_path("res://")+"../review/"+id+".png")

func airborne(t:float,a:Unit):
	if t<3.08:return
	var ascent:=clampf((t-3.08)/1.05,0,1)
	var drop:=clampf((t-4.13)/.34,0,1)
	var age:=t-FLOOR_HIT
	var down:=smoothstep(4.12,4.47,t)*(1-smoothstep(4.93,5.88,t))
	var height:=3.54*(1-pow(1-ascent,2)-drop*drop)
	a.position.y+=height
	a.rotation.z-=.56*pulse(t,3.08,3.6,3.84,4.19)+.92*down
	a.rig.bend("waist",-.23*ascent*(1-drop)+.44*down)
	a.rig.bend("shoulderL",-.63*down)
	a.rig.bend("hipR",-.44*down)
	a.rig.bend("kneeR",.52*down)
	if t<4.29 or t>5.93:return
	var bottom:=INF
	for pair in a.hull:
		var pose:Transform3D=pair[0].global_transform
		for corner in pair[1]:
			var p:Vector3=pose*corner
			bottom=minf(bottom,p.y)
	var bounce:=.145*pulse(age,.0,.084,.088,.24)
	var settle:=pulse(t,4.29,FLOOR_HIT,5.09,5.93)
	a.position.y+=(.014+height+bounce-bottom)*settle
	if age>=-.0001 and impact_age<0:
		impact_age=0
		freeze=.107
		shock=1.65
		var at:=Vector3(a.position.x,.045,a.position.z)
		rubble.position=at
		a.fx.burst(at,Vector3.UP,1.29)
		lamp.position=at+Vector3.UP*.48
		lamp.light_color=Color("ff9956")
		lamp.light_energy=5.3
		cue(15,"crash",-.8)
		print("GROUND ",at," height ",height)










