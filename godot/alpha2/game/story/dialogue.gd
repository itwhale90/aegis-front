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
var promise_hold:=0.
var shots:Array=[]
var line_ids:Array=[]
var modal:=""
var page:=0
var concealed:=false
var automatic:=false
var speed:=1
var age:=0.
var speech_clip:AudioStreamWAV
var speech_started:=false
var speech_gap:=0.
var shot_age:=0.
var revealed:=0.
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
	_resolve_script()

# Keep the stored shot indices stable for Studio. Resolve once so that direct
# scene entry, checkpoints and normal playback all see the same line order.
func _resolve_script():
	var inserts:={}
	for shot in cues.get("inserts",[]):
		if not inserts.has(shot.before):inserts[shot.before]=[]
		inserts[shot.before].append(shot)
	for scene_id in cues.scenes:
		var resolved:=[]
		for base in cues.scenes[scene_id]:
			var group:Array=inserts.get(base.lines[0],[]).duplicate()
			group.append(base)
			for shot in group:
				var enabled:=[]
				for key in shot.lines:
					var line:Dictionary=library.lines.get(key,{})
					if line.is_empty() or (line.get("optional",false) and line.text.strip_edges().is_empty()):continue
					enabled.append(key)
				if enabled.is_empty():continue
				shot.lines=enabled
				resolved.append(shot)
		cues.scenes[scene_id]=resolved
	if not library.lines.get("01_realm",{}).get("text","").strip_edges().is_empty():
		var ending:Array=cues.scenes.ending
		var loss:=ending.find_custom(func(shot):return shot.lines.has("11_loss"))
		if loss>=0:
			var card=ending.pop_at(loss)
			var after:=ending.find_custom(func(shot):return shot.lines.has("11_shoes"))
			ending.insert(after+1 if after>=0 else loss,card)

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

func _stop_voice():
	game.sound.stop_speech()
	speech_clip=null
	speech_started=false
	speech_gap=0.

func reset():
	_stop_voice()
	game.sound.score_cue("")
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
	var key:String=line_ids[index]
	var track:=""
	if key in ["01_ruins","01_peace","01_lead","01_chorus","01_realm"]:
		track="empire"
	elif (scene=="intro" and (key.begins_with("01_") or key.begins_with("02_")) and key not in ["01_border","01_watch","02_west","02_duty","02_again","02_back"]) or key in ["11_pin","11_fix","11_wrong","11_keep","11_lib","11_loud","11_reply","11_dinner","11_all","11_try","11_last","11_brake"]:
		track="roen"
	_stop_voice()
	speech_clip=game.sound.speech_clip(key,library.lines[key].text)
	game.sound.score_cue(track)
	if game.sound.bed.stream in [game.sound.samples.boots,game.sound.samples.cinders,game.sound.samples.salute,game.sound.samples.column]:game.sound.bed.stop()
	promise_hold=0.
	age=0.
	revealed=0.
	if not library.lines[line_ids[index]].text.is_empty():_remember(line_ids[index])
	checkpoint.emit(scene,index)
	queue_redraw()

func _finish():
	_stop_voice()
	game.sound.score_cue("")
	promise_hold=0.
	game.sound.bed.stop()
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
	if line_ids[index]=="06_promise":
		if promise_hold==0.:
			promise_hold=.001
			game.sound.extra("rain",-5.)
			queue_redraw()
			return
		game.sound.bed.stop()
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
		"skip":
			if scene!="summary":modal="skip"
		"next":
			# A tap that completes the text must not also discard the gesture.
			if shots[index].mode=="hailen":return
			if shots[index].mode=="link" and age<3.55:
				revealed=library.lines[line_ids[index]].text.length()
				return
			_advance()

# Superseded tactical instructions should not play after the situation changes.
func radio(id:String):
	if scene!="" or not cues.radio.has(id):return
	if id.begins_with("sortie_") or id in ["behind","enemy","knight","rescue_ask","rescue_yes","rescue_go","last_clear"]:
		messages.clear()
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
	game.sound.speech.stream_paused=modal!="" or concealed
	game.sound.bed.stream_paused=modal!="" or concealed
	game.sound.score.stream_paused=modal!="" or concealed
	if modal!="" or concealed:return
	if scene!="" and promise_hold>0.:
		promise_hold+=dt
		if promise_hold>=2.:_advance()
		queue_redraw()
		return
	if scene!="":
		var before:=shot_age
		age+=dt
		shot_age+=dt
		var beat:Dictionary=shots[index]
		for cue in beat.get("sounds",[]):
			if before<=cue[0] and shot_age>cue[0]:game.sound.extra(cue[1],cue[2],cue[3])
		if line_ids[index]=="01_border" and age<1.1:
			queue_redraw()
			return
		var count:int=library.lines[line_ids[index]].text.length()
		if speech_clip and game.sound.muted:_stop_voice()
		if speech_clip:
			_spoken_line(line_ids[index],count,dt)
			queue_redraw()
			return
		revealed=count if RATES[speed]==0 or shots[index].mode in ["title","call","reply"] else minf(count,revealed+dt*RATES[speed])
		var hold:=float(beat.get("seconds",0.))
		if hold>0.:
			if age>=hold:_advance()
		elif automatic and revealed>=count and age>maxf(float(beat.get("min",2.4)),count*.107+1.35):_advance()
	elif flash!="":
		flash_age+=dt*game.pace()
		if flash_age>.66:flash=""
	elif not messages.is_empty() and not game.hangar.visible and game.dialog in ["","end","result"]:
		if radio_age==0.:_remember(messages.front())
		radio_age+=dt*(game.pace()*1.16 if game.story.fx.kind=="invasion" else 1.)
		var n:int=library.lines[messages.front()].text.length()
		if radio_age>=clampf(1.25+.09*n,2.45,4.4):
			messages.pop_front()
			radio_age=0.
	elif not radio_visible:return
	queue_redraw()

func _spoken_line(id:String,count:int,dt:float):
	if not speech_started:
		speech_started=true
		game.sound.speak(id,speech_clip)
	var duration:=speech_clip.get_length()
	var elapsed:=age-(1.1 if id=="01_border" else 0.)
	if game.sound.speech.playing:
		elapsed=game.sound.speech.get_playback_position()
	# Keep manual reveal and instant mode. A silent review uses the same clip clock.
	var progress:=clampf((elapsed+.12)/maxf(.01,duration-.12),0.,1.)
	revealed=count if RATES[speed]==0 else maxf(revealed,ceilf(count*progress))
	if game.sound.speech.playing or elapsed<duration:return
	speech_gap+=dt
	var pause:=.38 if id=="01_lead" else 1.15 if id=="01_chorus" else .8
	if automatic and speech_gap>=pause:_advance()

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

func _draw_garage(shot:Dictionary,active_line:Dictionary):
	# Rear plane, 01 on the service bay floor, then the two foreground busts.
	draw_texture_rect(preload("res://art/hangar.png"),Rect2(0,-604,1440,1440),false)
	draw_rect(SCREEN,Color("07111c85") if shot.get("recovery",false) else Color("200e1b66"))
	if shot.mode=="record":
		# Show only the reflection of the diagnostic screen. Its contents stay private.
		var light:=smoothstep(.45,1.2,shot_age)
		draw_rect(SCREEN,Color("051224aa"))
		var mentor:=_image(library.speakers.mentor.portraits.neutral.image)
		if mentor:
			draw_texture_rect(mentor,Rect2(0,-113,1440,2160),false,Color("756d79").lerp(Color("ceeaff"),light))
		draw_colored_polygon(PackedVector2Array([Vector2(773,810),Vector2(925,695),Vector2(1440,619),Vector2(1440,810)]),INK)
		draw_line(Vector2(925,695),Vector2(1440,619),Color(ICE,light*.75),3.,true)
		var end_time:=float(shot.seconds)
		draw_rect(SCREEN,Color(0.,0.,0.,smoothstep(end_time-.5,end_time,shot_age)))
		return
	draw_texture_rect(preload("res://art/line.png"),Rect2(375,118,622,622),false,Color("a3b6d8"))
	for i in shot.pair.size():
		var person:Dictionary=library.lines[shot.pair[i]]
		var speaking:bool=person.speaker==active_line.speaker
		var tint:=Color.WHITE if speaking else Color("7f8ca7")
		var image:=_image(library.speakers[person.speaker].portraits.neutral.image)
		if not image:continue
		if i==1 and shot.get("comms",false):
			var r:=Rect2(80,129,396,457)
			draw_rect(r,INK)
			draw_texture_rect_region(image,r,Rect2(Vector2.ZERO,r.size*image.get_size().x/r.size.x),tint)
			draw_rect(r,ICE if speaking else Color("547185"),false,2.)
			draw_rect(Rect2(80,586,396,44),INK)
			_waves(Vector2(278,608),shot_age if speaking else 0.,1.4)
		else:
			# Liber's portrait has a closer crop than the mentor's and Bruno's.
			var frame:=Rect2(976,87,464,696) if i==0 else Rect2(0,111,658,987)
			draw_texture_rect(image,frame,false,tint)

func _draw_scene():
	if promise_hold>0.:
		draw_texture_rect(_image("CG-05C"),SCREEN,false)
		return
	var shot:Dictionary=shots[index]
	var line:Dictionary=library.lines[line_ids[index]]
	var who:String=library.speakers[line.speaker].name
	var words:String=line.text
	var fragment:=words.left(int(revealed))
	var image:=_image(shot.get("image",""))
	if shot.get("live",false):
		game.story.finale.draw(self)
		if shot.mode=="lock":
			_draw_locks(words.split("\n"))
		if shot.mode=="black":
			var r:=Rect2(52,126,356,356)
			draw_rect(r.grow(5.),INK)
			_portrait(library.lines["08_answer"],r)
			draw_rect(r,Color("ae6167"),false,2.)
			draw_rect(Rect2(47,487,366,56),Color("0a0e19ed"))
			_text(48,524,364,"흑기사  ·  "+library.speakers.black.name,27,PALE,HORIZONTAL_ALIGNMENT_CENTER)
	elif image and shot.mode in ["ruins","call","reply","march"]:
		var p:=smoothstep(0.,4.1,shot_age)
		var zoom:=1.17
		var focus:=Vector2(.15+.7*p,.46)
		var shake:=0.
		if shot.mode=="march":
			zoom=lerpf(1.83,1.04,p)
			focus=Vector2(.12+.42*p,.86)
			shake=sin(shot_age*66.)*8.*exp(-12.*fmod(shot_age,.94))*maxf(0.,1.-shot_age/4.)
		elif shot.mode=="call":
			zoom=lerpf(1.45,1.15,p)
			focus=Vector2(.5,.68-.55*p)
		elif shot.mode=="reply":
			zoom=1.015
			focus=Vector2(.5,.5)
		draw_texture_rect(image,Rect2((1.-zoom)*SCREEN.size*focus+Vector2(0,shake),SCREEN.size*zoom),false)
		if shot.mode=="ruins":
			_draw_atlas("ruins")
		if shot.mode in ["call","reply"] and not concealed:_motto(shot.mode,fragment)
	elif shot.mode in ["conquest","paper","worn"]:
		_draw_atlas(shot.mode)
	elif shot.mode=="hailen":
		_draw_hailen(words)
	elif image:
		draw_rect(SCREEN,INK)
		var zoom:=lerpf(float(shot.get("zoom",1.)),float(shot.get("zoom",1.))+.055,smoothstep(0.,10.,shot_age))
		if shot.mode=="window":zoom=lerpf(2.55,1.,smoothstep(0.,5.,shot_age))
		var focus:=Vector2(shot.focus[0],shot.focus[1])
		var origin:Vector2=SCREEN.size*(1.-zoom)*focus
		draw_texture_rect(image,Rect2(origin,SCREEN.size*zoom),false)
		if shot.mode=="link":
			var pulse:=sin(PI*smoothstep(.18,1.2,age))
			var at:=origin+SCREEN.size*Vector2(.215,.756)*zoom
			for i in 12:draw_circle(at,float(i+1)*9,Color(.16,1.,1.,pulse*.044))
			_draw_link()
		if shot.mode=="window":
			draw_rect(SCREEN,Color(1.,.82,.62,.94*(1.-smoothstep(0.,.84,shot_age))))
	else:
		draw_rect(SCREEN,Color("071323"))
		if shot.mode=="portrait":_draw_pair(shot,line)
		elif shot.mode in ["garage","record"]:_draw_garage(shot,line)
		elif shot.mode=="rail":_draw_rail(shot.get("west",false))
		elif shot.mode=="shoes":_draw_shoes()
	# The relay continues the close-up already shown during the link pulse.
	var continued:bool=line_ids[index]=="02_echo" and index>0 and line_ids[index-1]=="02_link"
	if not continued and not shot.get("live",false) and shot.mode!="window":draw_rect(SCREEN,Color(0,0,0,1.-smoothstep(0.,.42,shot_age)))
	if concealed:return
	draw_rect(Rect2(0,0,1440,84),Color("030c1bc0"))
	if shot.label!="":
		draw_rect(Rect2(44,32,6,23),GOLD)
		_text(64,52,380 if game.web else 620,shot.label,23,GOLD)
	_button("log",778,13,100,"기록")
	_button("speed",886,13,100,SPEED_LABEL[speed])
	_button("auto",994,13,100,"자동",true,automatic)
	_button("hide",1102,13,116,"창 숨김")
	if scene!="summary":_button("skip",1226,13,170,"건너뛰기")
	if shot.mode in ["lock","hailen","call","reply"] or words.is_empty():return
	if shot.mode=="title":
		var lines:=fragment.split("\n")
		var center_y:=405-(lines.size()-1)*36
		for j in lines.size():
			var highlight:bool=j==0 and line_ids[index]!="11_loss"
			var sz:=88 if line_ids[index]=="11_title" else 52 if highlight else 36
			_text(50,center_y+j*72+sz*.36,1340,lines[j],sz,GOLD if highlight else PALE,HORIZONTAL_ALIGNMENT_CENTER)
	else:
		var x:=506 if shot.get("inset",false) else 0
		draw_rect(Rect2(x,648,1440-x,162),Color("040e1af1"))
		draw_line(Vector2(x,648),Vector2(1440,648),Color("859bb1"),1.)
		draw_rect(Rect2(68+x,647,116,3),GOLD)
		if who!="":_text(69+x,697,880,who,26,GOLD)
		var size_px:=34
		var two_lines:=font.get_string_size(words,HORIZONTAL_ALIGNMENT_LEFT,-1,size_px).x>1250-x or words.contains("\n")
		if two_lines:
			while size_px>22 and font.get_multiline_string_size(words,HORIZONTAL_ALIGNMENT_LEFT,1240-x,size_px).y>96:size_px-=1
			draw_multiline_string(font,Vector2(68+x,739),fragment,HORIZONTAL_ALIGNMENT_LEFT,1240-x,size_px,2,PALE)
		else:_text(68+x,751 if who!="" else 740,1250-x,fragment,34)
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
	if game.story.fx.kind in ["invasion","entry"]:r.position.y=631
	if game.story.fx.running and game.story.fx.kind in ["charge","volley"]:return
	if game.state.scenario=="ST-01-01":
		r.position=Vector2(996,84)
	elif not game.busy and game.dialog=="":
		for car in game.state.cars.values():
			if not car.arrived and r.grow(76).has_point(game.board_pos(car)):
				r.position.x=996
		var focus=game.aim if game.aim.has("x") else game.state.units.get(game.state.selected)
		if focus and r.grow(50).has_point(game.board_pos(focus)):r.position.x=18 if r.position.x>500 else 996
	if (game.state.scenario=="ST-P00" and not game.story.fx.running) or (game.story.fx.kind=="entry" and game.story.fx.age<2.8):r.position=Vector2(1004,106)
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

func _draw_link():
	if age>=2.68:
		var z:=1.+.065*smoothstep(2.68,4.35,age)
		draw_texture_rect(_image("CG-02B"),Rect2(SCREEN.size*(1.-z)*.55,SCREEN.size*z),false)
		return
	if age<.28:return
	var t:=smoothstep(.32,3.27,age)
	var a:=smoothstep(.28,.53,age)
	draw_rect(Rect2(80,182,538,130),Color(.015,.06,.095,.93*a))
	draw_rect(Rect2(80,182,5,130),Color(ICE,a))
	_text(112,231,430,"동기화율",26,Color(ICE,a))
	for i in 32:
		var power:=smoothstep(i-.7,i+.3,t*27.)
		var r:=Rect2(113+15*i,253,12,27)
		draw_rect(r.grow(5),Color(.12,1.,1.,.12*power*a))
		draw_rect(r,Color(Color("243d4a").lerp(ICE,power),a))

func _draw_hailen(words:String):
	var reveal:=smoothstep(4.50,5.,age)
	var zoom:=1.+.23*smoothstep(4.85,7.35,age)
	draw_texture_rect(_image("CG-03A"),SCREEN,false)
	draw_rect(SCREEN,Color(.012,.027,.08,.64*smoothstep(3.,4.72,age)))
	var ship:=_image("CG-03B")
	draw_texture_rect(ship,Rect2(SCREEN.size*(1.-zoom)*Vector2(.63,.14),SCREEN.size*zoom),false,Color(1,1,1,reveal))
	var a:=smoothstep(.26,.77,age)*(1.-smoothstep(2.86,3.48,age))
	if a>0. and not concealed:
		var lines:=words.split("\n")
		draw_rect(Rect2(0,569,530,143),Color(.012,.035,.08,.82*a))
		draw_rect(Rect2(53,597,4,84),Color(GOLD,a))
		_text(83,621,420,lines[0],24,Color(GOLD,a))
		_text(82,675,440,lines[1],37,Color(PALE,a))

func _draw_locks(labels:PackedStringArray):
	var times:=[0.,1.1,2.4,4.]
	for j in mini(labels.size(),times.size()):
		if age<times[j]:continue
		var y:=184+j*83
		draw_rect(Rect2(487,y,466,67),Color("0b0e15ef"))
		draw_rect(Rect2(487,y,6,67),Color("ededec"))
		_text(501,y+45,438,labels[j],29,Color("edf1fa"),HORIZONTAL_ALIGNMENT_CENTER)

func _draw_rail(west:bool):
	for y in 14:draw_line(Vector2(0,100+38*y),Vector2(1440,100+38*y),Color("122336"))
	for x in 38:draw_line(Vector2(x*38,84),Vector2(x*38,647),Color("122336"))
	var route:=PackedVector2Array([Vector2(158,366),Vector2(334,366),Vector2(468,232),Vector2(692,232),Vector2(858,398),Vector2(1030,398),Vector2(1194,234),Vector2(1288,234)])
	draw_polyline(route,Color("56738c"),9.,true)
	for j in route.size():
		var p:=route[j]
		var active:=west or age>(7.-j)*.36
		var c:=Color("ff695a") if active else ICE
		if active and not west:
			var pulse:=fmod(age-(7.-j)*.36,1.68)/1.68
			draw_arc(p,25.+pulse*41.,0.,TAU,40,Color(c,.8-.8*pulse),2.,true)
		draw_circle(p,19,INK)
		draw_circle(p,14,c)
		draw_circle(p,7,INK)
	_text(70,428,194,"서부 전선",26,GOLD if west else PALE,HORIZONTAL_ALIGNMENT_CENTER)
	_text(1175,191,229,"하일렌 중앙역",26,PALE,HORIZONTAL_ALIGNMENT_CENTER)
	_waves(Vector2(720,535),age,3.5)
	if west:
		_portrait(library.lines["03_go"],Rect2(80,140,167,167))
		draw_rect(Rect2(80,140,167,167),GOLD,false,1.5)

func _draw_shoes():
	# A silent insert of two pairs left together in the light of the door.
	draw_rect(SCREEN,Color("0e1420"))
	draw_rect(Rect2(474,84,524,341),Color("201e24"))
	draw_rect(Rect2(525,84,18,341),Color("ffc083"))
	draw_rect(Rect2(525,420,440,5),Color("ffc083"))
	draw_colored_polygon(PackedVector2Array([Vector2(525,425),Vector2(967,425),Vector2(1430,810),Vector2(212,810)]),Color("433031"))
	for j in 4:
		var adult:=j>1
		var t:=smoothstep(1.1+(j-2)*.66,2.+(j-2)*.66,age)
		if adult and t<=0.:continue
		var p:=Vector2(544+j*102+(44 if adult else 0),614)
		if adult:p+=Vector2(269,-542)*(1.-t)
		var height:=176 if adult else 78
		draw_set_transform(p,-.08 if j%2==0 else .03,Vector2.ONE*(1. if adult else .73))
		draw_circle(Vector2(-6,0),47,Color("17111bcc"))
		draw_rect(Rect2(-46,-height,87,height),Color("15111d"))
		draw_rect(Rect2(-42,-height+5,79,7),Color("995e45"))
		draw_rect(Rect2(-37,-height+12,13,height-16),Color("503437"))
		draw_circle(Vector2(-4,-8),45,Color("15111d"))
		draw_circle(Vector2(-4,-15),40,Color("37272f"))
		draw_arc(Vector2(-4,-13),39,PI,PI*1.55,20,Color("b96a45"),5.,true)
		for k in 3:
			var y:=-57+13*k
			draw_line(Vector2(-18,y),Vector2(20,y-10),Color("ab7956"),4.)
			draw_line(Vector2(20,y),Vector2(-18,y-10),Color("805247"),4.)
	draw_set_transform(Vector2.ZERO,0.,Vector2.ONE)
	draw_rect(SCREEN,Color(0,0,0,smoothstep(4.75,5.95,age)))

# Coastlines follow the planning atlas. The former frontiers are illustrative.
var atlas_regions:Array=[]
var atlas_provinces:Array=[]

func _draw_atlas(mode:String):
	if atlas_regions.is_empty():
		atlas_regions=[PackedVector2Array([Vector2(68,248),Vector2(125,216),Vector2(102,177),Vector2(178,145),Vector2(239,167),Vector2(320,117),Vector2(388,128),Vector2(414,150),Vector2(507,116),Vector2(564,149),Vector2(625,119),Vector2(690,160),Vector2(789,130),Vector2(826,154),Vector2(906,127),Vector2(984,159),Vector2(1001,193),Vector2(1055,223),Vector2(1018,248),Vector2(962,239),Vector2(918,251),Vector2(891,224),Vector2(858,244),Vector2(822,234),Vector2(796,267),Vector2(808,303),Vector2(787,334),Vector2(816,358),Vector2(861,347),Vector2(909,365),Vector2(949,355),Vector2(982,369),Vector2(944,423),Vector2(896,415),Vector2(862,439),Vector2(803,426),Vector2(767,452),Vector2(726,432),Vector2(702,469),Vector2(723,509),Vector2(620,545),Vector2(563,522),Vector2(476,537),Vector2(419,512),Vector2(376,525),Vector2(296,479),Vector2(221,483),Vector2(195,445),Vector2(112,418),Vector2(119,386),Vector2(69,349),Vector2(102,300)]),
			PackedVector2Array([Vector2(918,251),Vector2(891,224),Vector2(858,244),Vector2(822,234),Vector2(796,267),Vector2(808,303),Vector2(787,334),Vector2(816,358),Vector2(861,347),Vector2(909,365),Vector2(899,334),Vector2(919,306),Vector2(904,279)]),
			PackedVector2Array([Vector2(918,251),Vector2(962,239),Vector2(1018,248),Vector2(1055,223),Vector2(1077,267),Vector2(1053,301),Vector2(1077,322),Vector2(1020,338),Vector2(982,369),Vector2(949,355),Vector2(909,365),Vector2(899,334),Vector2(919,306),Vector2(904,279)]),
			PackedVector2Array([Vector2(944,423),Vector2(896,415),Vector2(862,439),Vector2(803,426),Vector2(767,452),Vector2(726,432),Vector2(702,469),Vector2(723,509),Vector2(757,500),Vector2(803,525),Vector2(843,505),Vector2(896,509),Vector2(932,477),Vector2(907,457)])]
		for i in 4:
			var x:=float(i*270)
			var strip:=PackedVector2Array([Vector2(x,0),Vector2(x+270,0),Vector2(x+310,260),Vector2(x+250,390),Vector2(x+270,600),Vector2(x,600),Vector2(x-20,390),Vector2(x+40,260)])
			atlas_provinces.append(Geometry2D.intersect_polygons(atlas_regions[0],strip))
	var paper:=mode in ["paper","worn"]
	var ink:=Color("463c32") if paper else PALE
	var red:=Color("9e3643")
	if mode!="ruins":draw_rect(SCREEN,Color("201918") if paper else INK)
	draw_set_transform(Vector2(148,26))
	if paper:
		draw_rect(Rect2(-48,68,1240,530),Color("b99a71") if mode=="worn" else Color("dac49d"))
		if mode=="worn":draw_colored_polygon(PackedVector2Array([Vector2(1124,68),Vector2(1192,68),Vector2(1192,134)]),Color("201918"))
		for x in [-24,1168]:
			if mode=="worn" and x==1168:
				draw_circle(Vector2(1146,115),3,ink)
				draw_colored_polygon(PackedVector2Array([Vector2(1124,68),Vector2(1192,134),Vector2(1124,134)]),Color("edcf99"))
			else:draw_circle(Vector2(x,90),8,Color("743d2e"))
	if mode!="ruins":
		for x in range(-24,1192,38):
			draw_line(Vector2(x,80),Vector2(x,580),Color(ink,.075))
		for y in range(86,588,38):
			draw_line(Vector2(-36,y),Vector2(1180,y),Color(ink,.075))
	var t:=0.
	if mode=="conquest":t=1.25+.58*smoothstep(.1,1.4,age) if line_ids[index]=="01_peace" else .76*smoothstep(.7,2.35,age)
	if mode=="ruins":
		t=.76+.49*smoothstep(.1,3.6,age)
		var opacity:=.34*(1.-smoothstep(.4,1.55,age)+smoothstep(2.1,3.65,age))
		if opacity>.001:
			draw_colored_polygon(atlas_regions[0],Color(red,opacity))
			for i in range(1,4):
				var fade:=smoothstep(.26+(i-1)*.51,.75+(i-1)*.51,t)
				for region in atlas_provinces[i]:
					draw_colored_polygon(region,Color(INK,opacity*(1.-fade)))
					draw_polyline(region,Color(PALE,opacity*(1.-fade)),2.,true)
				draw_polyline(atlas_regions[i],Color(PALE,opacity),2.,true)
			draw_polyline(atlas_regions[0],Color(GOLD,opacity),2.,true)
		draw_set_transform(Vector2.ZERO)
		return
	draw_colored_polygon(atlas_regions[0],red)
	for i in range(1,4):
		var fade:=smoothstep(.26+(i-1)*.51,.75+(i-1)*.51,t)
		for poly in atlas_provinces[i]:
			draw_colored_polygon(poly,Color(["","57708a","528079","826388"][i]).lerp(red,fade))
			draw_polyline(poly,Color(ink,.48*(1.-fade)),2.)
		var pos:Vector2=[Vector2.ZERO,Vector2(397,399),Vector2(674,258),Vector2(876,193)][i]
		draw_line(pos,pos-Vector2(0,44),Color(PALE,1.-fade),3.)
		draw_colored_polygon(PackedVector2Array([pos+Vector2(0,-44),pos+Vector2(34,-35),pos+Vector2(0,-25)]),Color(GOLD,1.-fade))
	for i in 4:
		var poly:PackedVector2Array=atlas_regions[i]
		if i>0:draw_colored_polygon(poly,Color(["","2666a8","337568","976837"][i]))
		draw_polyline(poly+PackedVector2Array([poly[0]]),Color(ink,.62),2.,true)
	_text(49,283,272,"발테르 제국",26,PALE,HORIZONTAL_ALIGNMENT_CENTER)
	_text(788,305,130,"로엔",26,PALE,HORIZONTAL_ALIGNMENT_CENTER)
	if line_ids[index]=="01_peace" or paper:
		draw_circle(Vector2(855,292),85+3*sin(shot_age*3),Color("ffdd86"),false,3.,true)
	if paper:
		for x in [270,578,886]:
			draw_line(Vector2(x,68),Vector2(x,598),Color("47342835"),4.)
			draw_line(Vector2(x+3,68),Vector2(x+3,598),Color("fff3cd42"),2.)
	draw_set_transform(Vector2.ZERO)

func _motto(mode:String,words:String):
	if mode in ["call","reply"]:
		var red:=Color("d74948")
		var chorus:=mode=="reply"
		draw_rect(SCREEN,Color("11091785"))
		var size_px:=76 if chorus else 55
		while size_px>24 and font.get_string_size(words,HORIZONTAL_ALIGNMENT_LEFT,-1,size_px).x>1320:size_px-=1
		_text(40,493,1360,"제국군 전원" if chorus else "발테르 황제",28,GOLD,HORIZONTAL_ALIGNMENT_CENTER)
		_text(40,592,1360,words,size_px,PALE,HORIZONTAL_ALIGNMENT_CENTER)
		if chorus:
			for i in 3:
				var width:=460.*smoothstep(0.,.28,shot_age)
				draw_line(Vector2(720-width,624+i*7),Vector2(720+width,624+i*7),red,3.)
