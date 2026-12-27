extends Control

# field.gd routes both keyboard and tap-on-release here before any board input.
signal finished(scene:String)
signal checkpoint(scene:String,index:int)

const ROOT="res://production/story/"
const SCREEN=Rect2(0,0,1440,810)
const GOLD=Color("ffd78a")
const ICE=Color("87e9ee")
const INK=Color("071322")
const PALE=Color("e9f3ff")
const RATES=[16.,29.,54.,0.]
const SPEED_LABEL=["느리게","보통","빠르게","즉시"]
const ROWS=7
var font:=FontVariation.new()
var game
var library:Dictionary
var cues:Dictionary
var pictures:Dictionary={}
var buttons:Dictionary={}
var history:Array=[]
var skipped:=false
var scene:=""
var index:=0
var shots:Array=[]
var line_ids:Array=[]
var modal:=""
var page:=0
var concealed:=false
var automatic:=false
var speed:=1
var age:=0.
var shot_age:=0.
var revealed:=0.
var pin_sound:=false
var messages:Array=[]
var radio_age:=0.
var radio_visible:=false
var flash:=""
var flash_age:=0.
var blocking:bool:
	get:return not scene.is_empty() or not modal.is_empty()

func setup(g):
	game=g
	mouse_filter=Control.MOUSE_FILTER_IGNORE
	font.base_font=preload("res://font/NotoSansKR.ttf")
	font.variation_opentype={TextServerManager.get_primary_interface().name_to_tag("weight"):590}
	library=JSON.parse_string(FileAccess.get_file_as_string("res://story/dialogue.ko.json"))
	cues=JSON.parse_string(FileAccess.get_file_as_string("res://story/sequence.json"))

func _image(id:String)->Texture2D:
	if id.is_empty():return null
	if not pictures.has(id):
		var path:=ROOT+id+".png"
		pictures[id]=load(path) if ResourceLoader.exists(path) else null
	return pictures[id]

func clear_radio():
	messages.clear()
	flash=""
	queue_redraw()

func reset():
	history=[]
	clear_radio()
	scene=""
	modal=""
	skipped=false
	concealed=false
	buttons.clear()
	queue_redraw()

func play_scene(id:String,start_index:int=0):
	skipped=false
	scene=id
	line_ids.clear()
	shots.clear()
	messages.clear()
	flash=""
	modal=""
	concealed=false
	for shot in cues.scenes[scene]:
		for line in shot.lines:
			shots.append(shot)
			line_ids.append(line)
	index=clampi(start_index,0,line_ids.size()-1)
	shot_age=0.
	_begin()

func _remember(id:String):
	if history.is_empty() or history.back()!=id:
		history.append(id)
		if history.size()>200:history.pop_front()

func _begin():
	age=0.
	pin_sound=false
	revealed=0.
	_remember(line_ids[index])
	checkpoint.emit(scene,index)
	queue_redraw()

func _finish():
	var done:=scene
	scene=""
	modal=""
	buttons.clear()
	queue_redraw()
	finished.emit(done)

func _advance():
	var words:String=library.lines[line_ids[index]].text
	if revealed<words.length():
		revealed=words.length()
		return
	index+=1
	if index>=line_ids.size():
		_finish()
		return
	if shots[index]!=shots[index-1]:shot_age=0.
	_begin()

func open_log():
	page=0
	modal="log"
	concealed=false
	queue_redraw()

func _pages()->int:
	return maxi(1,ceili(float(history.size())/ROWS))

func tap(pos:Vector2):
	if buttons.is_empty() and not concealed:return
	var op:="next"
	for b in buttons:
		if buttons[b].has_point(pos):
			op=b
			break
	_action(op)

func key(code:int):
	if code==KEY_ESCAPE:
		_action("close" if modal!="" else "skip")
	elif code==KEY_L:_action("close" if modal=="log" else "log")
	elif code==KEY_H:_action("hide")
	elif code==KEY_A:_action("auto")
	elif code in [KEY_ENTER,KEY_SPACE,KEY_KP_ENTER]:_action("next")
	elif code in [KEY_UP,KEY_PAGEUP]:_action("older")
	elif code in [KEY_DOWN,KEY_PAGEDOWN]:_action("newer")

func _action(op:String):
	queue_redraw()
	if modal!="":
		if op=="close":
			modal=""
			buttons.clear()
		elif modal=="skip" and op=="confirm":
			skipped=true
			_finish()
		elif modal=="log" and op=="older":page=mini(page+1,_pages()-1)
		elif modal=="log" and op=="newer":page=maxi(page-1,0)
		return
	if scene.is_empty():return
	if concealed:
		concealed=false
		return
	match op:
		"log":open_log()
		"auto":automatic=not automatic
		"speed":speed=(speed+1)%RATES.size()
		"hide":concealed=true
		"skip":modal="skip"
		"next":_advance()

# Superseded tactical instructions should not play after the situation changes.
func radio(id:String):
	if scene!="" or not cues.radio.has(id):return
	if id.begins_with("finish_"):
		messages=messages.filter(func(m):return m in ["04_station","04_wall"])
	if messages.is_empty():radio_age=0.
	for line in cues.radio[id]:
		if not line in messages:messages.append(line)
	queue_redraw()

func cutin(id:String):
	flash=cues.cutins.get(id,"")
	if flash!="":_remember(flash)
	flash_age=0.
	queue_redraw()

func _process(dt:float):
	if modal!="" or concealed:return
	if scene!="":
		age+=dt
		shot_age+=dt
		var count:int=library.lines[line_ids[index]].text.length()
		revealed=count if RATES[speed]==0 or shots[index].mode=="title" else minf(count,revealed+dt*RATES[speed])
		if shots[index].mode=="link" and not pin_sound and age>.74:
			game.sound.extra("weapon0",-22.,.55)
			pin_sound=true
		if automatic and revealed>=count and age>maxf(2.4,count*.107+1.35):_advance()
	elif flash!="":
		flash_age+=dt*game.pace()
		if flash_age>.66:flash=""
	elif not messages.is_empty() and not game.hangar.visible and game.dialog in ["","end","result"]:
		if radio_age==0.:_remember(messages.front())
		radio_age+=dt
		var n:int=library.lines[messages.front()].text.length()
		if radio_age>=clampf(1.25+.09*n,2.45,4.4):
			messages.pop_front()
			radio_age=0.
	elif not radio_visible:return
	queue_redraw()

func _text(x:float,y:float,w:float,value:String,sz:int,c:=PALE,align:=HORIZONTAL_ALIGNMENT_LEFT):
	while sz>17 and font.get_string_size(value,HORIZONTAL_ALIGNMENT_LEFT,-1,sz).x>w:sz-=1
	draw_string(font,Vector2(x,y),value,align,w,sz,c)

func _button(id:String,x:float,y:float,w:float,value:String,enabled:=true,active:=false):
	var r:=Rect2(x,y,w,58)
	buttons[id]=r
	var hot:=r.has_point(get_local_mouse_position()) and enabled
	draw_rect(r,GOLD if active else Color("213853f2") if hot else Color("081628cf"))
	draw_rect(r,GOLD if active or hot else Color("b8d6ef5a"),false,1.)
	_text(x,y+38,w,value,23,INK if active else PALE if enabled else Color("728598"),HORIZONTAL_ALIGNMENT_CENTER)

func _portrait(line:Dictionary,r:Rect2)->bool:
	var portraits:Dictionary=library.speakers[line.speaker].get("portraits",{})
	if portraits.is_empty():return false
	var pic:Dictionary=portraits.get(line.get("expression","neutral"),portraits.neutral)
	var image:=_image(pic.image)
	if not image:return false
	var crop:Array=pic.crop
	var size_px:=image.get_size()
	var rect:=Rect2(Vector2(crop[0],crop[1])*size_px,Vector2(crop[2],crop[3])*size_px)
	draw_texture_rect_region(image,r,rect)
	return true

func _waves(center:Vector2,t:float,scale_factor:float):
	for j in range(-10,11):
		var h:float=(1.+absf(sin(j*.64+t*3.))*absf(cos(j*.27-t*2.))*11.)*scale_factor
		draw_rect(Rect2(center.x+(j*3.8-1)*scale_factor,center.y-h,2.*scale_factor,h*2),ICE)

func _draw_pair(shot:Dictionary,active_line:Dictionary):
	var pair:Array=shot.pair
	draw_rect(Rect2(0,305,1440,2),Color("354863"))
	for i in pair.size():
		var person:Dictionary=library.lines[pair[i]]
		var speaking:bool=person.speaker==active_line.speaker
		var center:=Vector2(340+i*760,320)
		var r:=Rect2(center-Vector2.ONE*189,Vector2.ONE*378)
		draw_rect(r,INK)
		if not _portrait(active_line if speaking else person,r):
			_waves(center,age if speaking else 0.,3.6)
		if not speaking:draw_rect(r,Color("08122589"))
		draw_rect(r,GOLD if speaking else Color("3e526a"),false,2.)
		_text(r.position.x,564,r.size.x,library.speakers[person.speaker].name,29,GOLD if speaking else Color("8ca2b5"),HORIZONTAL_ALIGNMENT_CENTER)
	draw_rect(Rect2(597,272,246,68),INK)
	_waves(Vector2(720,305),age,2.4)

func _draw_scene():
	var shot:Dictionary=shots[index]
	var line:Dictionary=library.lines[line_ids[index]]
	var who:String=library.speakers[line.speaker].name
	var words:String=line.text
	var fragment:=words.left(int(revealed))
	var image:=_image(shot.get("image",""))
	if image:
		draw_rect(SCREEN,INK)
		var zoom:=lerpf(float(shot.get("zoom",1.)),float(shot.get("zoom",1.))+.055,smoothstep(0.,10.,shot_age))
		var focus:=Vector2(shot.focus[0],shot.focus[1])
		var origin:Vector2=SCREEN.size*(1.-zoom)*focus
		draw_texture_rect(image,Rect2(origin,SCREEN.size*zoom),false)
		if shot.mode=="link":
			var pulse:=sin(PI*smoothstep(.18,1.2,age))
			var at:=origin+SCREEN.size*Vector2(.215,.756)*zoom
			for i in 12:draw_circle(at,float(i+1)*9,Color(.16,1.,1.,pulse*.044))
	else:
		draw_rect(SCREEN,Color("071323"))
		if shot.mode=="portrait":_draw_pair(shot,line)
		elif shot.mode=="signal":_waves(Vector2(720,420),age,6.)
	draw_rect(SCREEN,Color(0,0,0,1.-smoothstep(0.,.42,shot_age)))
	if concealed:return
	draw_rect(Rect2(0,0,1440,84),Color("030c1bc0"))
	draw_rect(Rect2(44,32,6,23),GOLD)
	_text(64,52,620,shot.label,23,GOLD)
	_button("log",778,13,100,"기록")
	_button("speed",886,13,100,SPEED_LABEL[speed])
	_button("auto",994,13,100,"자동",true,automatic)
	_button("hide",1102,13,116,"창 숨김")
	_button("skip",1226,13,170,"건너뛰기")
	if shot.mode=="title":
		var lines:=fragment.split("\n")
		_text(0,300,1440,"공국의 마지막 날",48,GOLD,HORIZONTAL_ALIGNMENT_CENTER)
		draw_line(Vector2(650,345),Vector2(790,345),GOLD,2)
		for j in lines.size():_text(50,423+j*58,1340,lines[j],34,PALE,HORIZONTAL_ALIGNMENT_CENTER)
	else:
		draw_rect(Rect2(0,648,1440,162),Color("040e1af1"))
		draw_line(Vector2(0,648),Vector2(1440,648),Color("859bb1"),1.)
		draw_rect(Rect2(68,647,116,3),GOLD)
		if who!="":_text(69,697,880,who,26,GOLD)
		var size_px:=34
		var two_lines:=font.get_string_size(words,HORIZONTAL_ALIGNMENT_LEFT,-1,size_px).x>1250 or words.contains("\n")
		if two_lines:
			while size_px>22 and font.get_multiline_string_size(words,HORIZONTAL_ALIGNMENT_LEFT,1240,size_px).y>96:size_px-=1
			draw_multiline_string(font,Vector2(68,739),fragment,HORIZONTAL_ALIGNMENT_LEFT,1240,size_px,2,PALE)
		else:_text(68,751 if who!="" else 740,1250,fragment,34)
	if revealed>=words.length():
		var tip:=Vector2(1362,743+3.*sin(age*4.))
		draw_colored_polygon(PackedVector2Array([tip+Vector2(-10,-6),tip+Vector2(10,-6),tip+Vector2(0,6)]),GOLD)

func _draw_log():
	draw_rect(SCREEN,Color("020914fa"))
	_text(95,99,600,"대화 기록",36,GOLD)
	_button("close",1210,55,130,"닫기")
	var end:=history.size()-page*ROWS
	var start:=maxi(0,end-ROWS)
	if end==0:_text(96,217,1100,"아직 기록된 대화가 없습니다.",26)
	for i in range(start,end):
		var line:Dictionary=library.lines.get(history[i],{})
		if line.is_empty():continue
		var y:=182+(i-start)*74
		draw_line(Vector2(96,y-41),Vector2(1340,y-41),Color("30435a"))
		_text(98,y,214,library.speakers[line.speaker].name,23,ICE)
		_text(315,y,1024,line.text.replace("\n"," "),26)
	_button("older",457,682,178,"이전 기록",page+1<_pages())
	_button("newer",805,682,178,"다음 기록",page>0)
	_text(635,719,170,"%d / %d"%[_pages()-page,_pages()],22,PALE,HORIZONTAL_ALIGNMENT_CENTER)

func _draw_radio():
	var line:Dictionary=library.lines[messages.front()]
	var r:=Rect2(18,163,426,110)
	if game.story.fx.running and game.story.fx.kind in ["charge","volley"]:return
	if not game.busy and game.dialog=="":
		for car in game.state.cars.values():
			if not car.arrived and r.grow(76).has_point(game.board_pos(car)):
				r.position.x=996
		var focus=game.aim if game.aim.has("x") else game.state.units.get(game.state.selected)
		if focus and r.grow(50).has_point(game.board_pos(focus)):r.position.x=18 if r.position.x>500 else 996
	draw_rect(r,Color("071528e8"))
	draw_rect(Rect2(r.position,Vector2(4,110)),ICE)
	var p:=r.position
	var picture:=_portrait(line,Rect2(p+Vector2(10,12),Vector2(86,86)))
	var x:=p.x+(109 if picture else 18)
	if not picture:_waves(p+Vector2(370,28),radio_age,1.)
	_text(x,p.y+36,230,library.speakers[line.speaker].name,21,ICE)
	draw_multiline_string(font,Vector2(x,p.y+67),line.text,HORIZONTAL_ALIGNMENT_LEFT,r.end.x-x-8,21,2,PALE)

func _draw_cutin():
	var line:Dictionary=library.lines[flash]
	var slide:=smoothstep(0.,.12,flash_age)-smoothstep(.48,.66,flash_age)
	draw_set_transform(Vector2((slide-1.)*700.,0),0.,Vector2.ONE)
	draw_colored_polygon(PackedVector2Array([Vector2(0,94),Vector2(660,94),Vector2(555,260),Vector2(0,260)]),Color("08172df7"))
	var image:=_image("02-father")
	if image:
		var size_px:=image.get_size()
		draw_texture_rect_region(image,Rect2(0,94,318,166),Rect2(Vector2(.17,.14)*size_px,Vector2(.68,.236)*size_px))
	draw_line(Vector2(0,260),Vector2(555,260),GOLD,4)
	draw_line(Vector2(555,260),Vector2(660,94),GOLD,4)
	_text(340,157,206,library.speakers[line.speaker].name,22,GOLD)
	_text(340,209,220,line.text,32)
	draw_set_transform(Vector2.ZERO,0,Vector2.ONE)

func _draw():
	buttons.clear()
	radio_visible=false
	if scene!="":_draw_scene()
	elif flash!="":_draw_cutin()
	elif not messages.is_empty() and not game.hangar.visible and game.dialog in ["","end","result"]:
		radio_visible=true
		_draw_radio()
	if modal=="log":
		buttons.clear()
		_draw_log()
	elif modal=="skip":
		buttons.clear()
		draw_rect(SCREEN,Color("030d1dda"))
		_text(0,354,1440,"이 장면을 건너뛸까요?",36,PALE,HORIZONTAL_ALIGNMENT_CENTER)
		_button("close",510,442,198,"계속 보기")
		_button("confirm",732,442,198,"건너뛰기",true,true)
