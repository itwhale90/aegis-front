extends Control
signal command(key:String)
signal scrub(value:float)
const ICE=Color("84e9ff")
const FIRE=Color("ffba68")
const PAPER=Color("edf6ff")
const DIM=Color("92acc5")
var font:=SystemFont.new()
var heavy:=SystemFont.new()
var faces:={}
var buttons:={}
var bar:=HSlider.new()
var paused_state:=false
var player
var stage
var index:int
var pickers:=[OptionButton.new(),OptionButton.new()]

func label_at(x:float,y:float,txt:String,size_px:int,tint:Color=PAPER,bold:=false,width:=0,align:=HORIZONTAL_ALIGNMENT_LEFT):
	draw_string(heavy if bold else font,Vector2(x,y),txt,align,width,size_px,tint)

func box(x:float,y:float,w:float,h:float,c:Color):
	draw_rect(Rect2(x,y,w,h),c)

func style(fill:String,line:String)->StyleBoxFlat:
	var s:=StyleBoxFlat.new()
	s.bg_color=Color(fill)
	s.border_color=Color(line)
	s.set_border_width_all(1)
	s.set_corner_radius_all(5)
	return s

func button(key:String,txt:String,x:int,y:int,w:int,help:String,h:=42):
	var b:=Button.new()
	add_child(b)
	b.position=Vector2(x,y)
	b.size=Vector2(w,h)
	b.text=txt
	b.tooltip_text=help
	b.focus_mode=Control.FOCUS_NONE
	b.mouse_default_cursor_shape=Control.CURSOR_POINTING_HAND
	b.add_theme_font_override("font",heavy)
	b.add_theme_font_size_override("font_size",17)
	b.add_theme_color_override("font_color",PAPER)
	b.add_theme_stylebox_override("normal",style("112336","284159") if key!="play" else style("96edff","96edff"))
	if key=="play":b.add_theme_color_override("font_color",Color("08192e"))
	b.add_theme_stylebox_override("hover",style("21526b","77daf8"))
	b.add_theme_stylebox_override("pressed",style("285670","ffffff"))
	b.pressed.connect(func():command.emit(key))
	buttons[key]=b

func setup(scene,play):
	stage=scene
	player=play
	size=Vector2(1440,810)
	font.font_names=["Malgun Gothic","Noto Sans KR","Arial"]
	heavy.font_names=font.font_names
	heavy.font_weight=700
	for k in stage.catalog.models:faces[k]=load("res://models/"+k+".png")
	for i in 2:
		var menu:OptionButton=pickers[i]
		add_child(menu)
		menu.position=Vector2(107 if i==0 else 1062,27)
		menu.size=Vector2(126,36)
		menu.focus_mode=Control.FOCUS_NONE
		menu.mouse_default_cursor_shape=Control.CURSOR_POINTING_HAND
		menu.add_theme_font_override("font",heavy)
		menu.add_theme_font_size_override("font_size",19)
		menu.add_theme_stylebox_override("normal",style("152637","324963"))
		menu.add_theme_stylebox_override("hover",style("21526b","77daf8"))
		for model in stage.catalog.models.values():menu.add_item(model.name)
		menu.item_selected.connect(func(idx):command.emit("pick"+str(i)+str(idx)))
	button("swap","⇄ 교체",391,29,83,"X   공수 교체",36)
	button("guard","방어 켬",952,29,90,"G   램파트 방어 전환",36)
	button("stance","돌진",1240,746,164,"D   제자리 찌르기 / 돌진 전환")
	button("prev","◀",26,746,52,"←  이전 대결")
	button("play","일시 정지",86,746,120,"Space  정지 또는 재생")
	button("next","▶",214,746,52,"→  다음 대결")
	button("replay","다시 보기",281,746,109,"R  처음부터 재생")
	button("skip","결과 보기",398,746,109,"K  최종 상태로 건너뛰기")
	button("auto","연속 재생",515,746,122,"A  연속 재생 또는 현재 대결 반복")
	button("speed","1.0×",645,746,88,"S  1배 / 2배 / 0.35배")
	button("camera","연출 시점",752,746,120,"C  고정 전경 또는 연출 카메라")
	button("fx","효과 켬",880,746,100,"V  궤적·섬광·카메라 충격")
	button("sound","소리 켬",988,746,100,"M  음소거")
	button("screen","전체 화면",1096,746,118,"F  전체 화면")
	add_child(bar)
	bar.position=Vector2(29,693)
	bar.size=Vector2(1268,39)
	bar.step=.001
	bar.focus_mode=Control.FOCUS_NONE
	bar.mouse_default_cursor_shape=Control.CURSOR_POINTING_HAND
	bar.add_theme_stylebox_override("slider",style("30455a","30455a"))
	bar.add_theme_stylebox_override("grabber_area",style("80e4ff","80e4ff"))
	bar.value_changed.connect(func(v):scrub.emit(v))

func update_controls(paused:bool,cycle:bool,rate:float,mute:bool):
	paused_state=paused
	var p:Dictionary=stage.plan
	pickers[0].select(stage.catalog.models.keys().find(p.attacker))
	pickers[1].select(stage.catalog.models.keys().find(p.defender))
	buttons.guard.visible=stage.catalog.models[p.defender].has("guard")
	buttons.guard.text="방어 켬" if p.guard else "방어 끔"
	buttons.stance.visible=stage.catalog.models[p.attacker].has("run")
	buttons.stance.text="돌진으로 전환" if p.action=="thrust" else "찌르기로 전환"
	buttons.play.text="재생" if paused else "일시 정지"
	buttons.auto.text="연속 재생" if cycle else "한 장면 반복"
	buttons.speed.text=str(rate)+"×"
	buttons.camera.text="고정 시점" if stage.wide else "연출 시점"
	buttons.fx.text="효과 켬" if stage.effects else "효과 끔"
	buttons.sound.text="소리 끔" if mute else "소리 켬"
	if bar.max_value!=stage.move.duration:
		bar.set_value_no_signal(0)
		bar.max_value=stage.move.duration

func _draw():
	var p:Dictionary=stage.plan
	var m:Dictionary=stage.move
	var hits:int=player.hits
	var snap:Dictionary=player.snapshot()
	box(0,0,1440,96,Color("081324f9"))
	box(0,95,1440,1,Color("34475c"))
	box(0,688,1440,122,Color("081324fa"))
	box(0,688,1440,1,Color("34475c"))
	for i in 2:
		var k:String=p.attacker if i==0 else p.defender
		var model:Dictionary=stage.catalog.models[k]
		var tint:=ICE if i==0 else FIRE
		var hp:int=p.attackerHP if i==0 else snap.hp
		var shield:int=p.attackerShield if i==0 else snap.shieldHp
		var x:=111 if i==0 else 1069
		var face_x:=19 if i==0 else 1335
		box(face_x,7,84,82,Color("162840"))
		draw_texture_rect(faces[k],Rect2(face_x+2,8,80,80),false)
		box(face_x,87,84,2,tint)
		label_at(x,25,("ATTACK    " if i==0 else "TARGET    ")+model.nameEn+"   /   "+model.version,13,tint,true)
		label_at(x+132,51,"HP  %d"%hp,17,PAPER,true)
		if shield>0:label_at(x+203,51,"실드 %d"%shield,15,ICE,true)
		for j in range(int(p.attackerHP if i==0 else p.before.hp)):
			box(x+j*31,68,27,10,tint if j<hp else Color("29384b"))
		for j in range(int(p.attackerShield if i==0 else p.before.shieldHp)):
			box(x+199+j*25,68,21,10,Color("53b5ff") if j<shield else Color("304361"))
	label_at(475,25,"%02d   /   %02d      •      %s"%[index+1,stage.catalog.playlist.size(),m.name],14,DIM,true,490,HORIZONTAL_ALIGNMENT_CENTER)
	label_at(475,58,m.title,25,PAPER,true,490,HORIZONTAL_ALIGNMENT_CENTER)
	var text:="방패 전개" if p.guard else "공격 준비"
	if hits:
		text="방패 차단" if p.guard else ("공중 추격" if hits==2 else "연속 타격")
		text+="    %d / %d"%[hits,m.hits.size()]
	if hits==m.hits.size():
		var label:="밀치기 무효" if p.event.has("anchored") else ("한 칸 밀침" if p.event.has("pushTo") else ("방패 차단" if p.guard else ("내려찍기" if stage.aerial else "명중")))
		if stage.passing:label="돌파"
		if stage.aerial and player.clock>=stage.landing:label="지면 충돌"
		text=label
		var shield:int=p.before.shieldHp-p.after.shieldHp
		var hp:int=p.before.hp-p.after.hp
		if shield:text+="   ·   실드 −%d"%shield
		if hp:text+="   ·   HP −%d"%hp
	label_at(475,82,text,16,FIRE if hits else ICE,true,490,HORIZONTAL_ALIGNMENT_CENTER)
	# Let one pair fade out before swapping both 3D models.
	var fade:float=maxf(1-smoothstep(0,.16,player.clock),smoothstep(m.duration-.22,m.duration,player.clock))
	if fade>0 and not paused_state:box(0,96,1440,592,Color("071224",fade*.85))
	for h in m.hits:
		var x:float=37+1252*float(h.time)/m.duration
		box(x-1,690,3,9,FIRE)
	label_at(1315,720,"%.2f / %.2f s"%[player.clock,m.duration],16,DIM)
	if not buttons.stance.visible:
		label_at(1240,771,"AEGIS   /   V5",17,ICE,true,164,HORIZONTAL_ALIGNMENT_CENTER)
	if p.preview:
		box(17,107,132,30,Color("091729d9"))
		label_at(17,128,"시연 수치 포함",15,DIM,true,132,HORIZONTAL_ALIGNMENT_CENTER)
