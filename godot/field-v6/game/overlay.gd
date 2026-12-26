extends Control
const CYAN=Color("72e4ff")
const TEAL=Color("62ead3")
const RED=Color("ff7568")
const GOLD=Color("ffc75e")
const TEXT=Color("eff6ff")
const DIM=Color("a0b9d3")
const DARK=Color("0a1726")
const LINE=Color("395169")
var FONT:=FontVariation.new()
const NAMES={"regulus":"레귤루스","fenrir":"펜리르","rampart":"램파트","line":"워든","scout":"스트라이더","shield":"아이기스","tempest":"템페스트","cannon":"랜서"}
const WEAPONS={"regulus":"창 찌르기","fenrir":"클로 3연격","rampart":"실드 배시","line":"5연사","scout":"빔 검","shield":"방패 밀치기","tempest":"소총 사격","cannon":"기본 사격"}
var game
var hits:={}
var faces:={}
func _ready():
	FONT.base_font=preload("res://font/NotoSansKR.ttf")
	FONT.variation_opentype={TextServerManager.get_primary_interface().name_to_tag("weight"):680}
	FONT.variation_embolden=.35
	mouse_filter=Control.MOUSE_FILTER_IGNORE
	for k in game.fight.models:faces[k]=load("res://models/"+k+".png")

func text(x:float,y:float,w:float,label:String,c:=TEXT,sz:=17,align:=HORIZONTAL_ALIGNMENT_LEFT):
	draw_string(FONT,Vector2(x,y),label,align,w,sz,c)
func center(x,y,w,label,c:=TEXT,sz:=17):text(x,y,w,label,c,sz,HORIZONTAL_ALIGNMENT_CENTER)
func panel(x,y,w,h,stroke:=LINE,fill:=DARK):
	var r:=Rect2(x,y,w,h)
	draw_rect(r,fill)
	draw_rect(r,stroke,false,1)
func button(k:String,x,y,w,h,label:String,c:=TEXT,on:=false):
	var r:=Rect2(x,y,w,h)
	hits[k]=r
	var hot:=r.has_point(get_local_mouse_position())
	panel(x,y,w,h,c if hot or on else LINE,c if on else Color("263f56") if hot else Color("112235"))
	center(x,y+h*.5+6,w,label,DARK if on else c,16)
func bar(x:float,y:float,u:Dictionary,c:Color,width:float):
	var step:=width/int(u.max)
	for i in int(u.max):
		draw_rect(Rect2(x+i*step,y,step-1,7),c if i<u.hp else LINE)
	for i in int(u.get("shieldHp",0)):
		draw_rect(Rect2(x+i*step,y-5,step-1,4),Color("78abff"))

func edge(p:Vector2,q:Vector2,c:Color,size:float):
	draw_line(p,q,Color(0,.03,.1,.64),size+1.8,true)
	draw_line(p,q,c,size,true)
func ring(p:Vector2,r:float,c:Color):
	var last:=p+Vector2(r,0)
	for i in range(1,21):
		var q:=p+Vector2(cos(i*PI/10)*r,sin(i*PI/10)*r*.43)
		edge(last,q,c,1.7)
		last=q
func boundary(cells:Array,c:Color):
	var region:={}
	for tile in cells:region[Vector2i(tile.x,tile.y)]=tile
	for cell in region:
		var v:PackedVector2Array=game.poly(cell.x,cell.y)
		var dirs:=[Vector2i.UP,Vector2i.RIGHT,Vector2i.DOWN,Vector2i.LEFT]
		for i in 4:
			if not region.has(cell+dirs[i]):edge(v[i],v[(i+1)%4],c,1.55)
		if c==CYAN:draw_circle(game.board_pos(region[cell]),2.2,CYAN)
func mark(p,c:Color):
	var v:PackedVector2Array=game.poly(p.x,p.y)
	for i in 4:
		for j in [-1,1]:edge(v[i],v[i].lerp(v[(i+j)%4],.26),c,3.5)
func render_field():
	var g=game
	var s:Dictionary=g.state
	var ready:bool=not g.busy and not g.packet.menu.is_empty() and g.dialog==""
	if ready:
		if g.mode=="move" and g.aim.is_empty():
			var walks:Array=g.packet.menu.moves.filter(func(m):return not m.jump)
			var jumps:Array=g.packet.menu.moves.filter(func(m):return m.jump)
			if not jumps.is_empty():boundary(jumps+walks,Color("dbb670ad"))
			boundary(walks,CYAN)
		if g.mode!="move" or not g.aim.is_empty():boundary(g.packet.menu.get("attack" if g.mode=="move" else g.mode,[]),RED)
		mark(g.unit(),GOLD)
		if not g.aim.is_empty():
			var e:Dictionary=g.aim.event
			for p in e.get("cells",[g.aim]):
				draw_colored_polygon(g.poly(p.x,p.y),Color(1,.24,.1,.28))
			mark(g.aim,RED)
			if e.has("pushTo"):mark(e.pushTo,GOLD)
		elif g.hovered.x>=0:mark(g.hovered,TEAL)
	var goal:Vector2=g.board_pos(s.objective)
	center(goal.x-24,goal.y-19,48,"◆",GOLD,21)
	for id in g.units:
		var n:Node3D=g.units[id]
		if not n.visible or g.cam.is_position_behind(n.position):continue
		var u:Dictionary=s.units[id]
		var team:=CYAN if u.team=="ally" else RED
		var c:Color=DIM if u.acted and u.team=="ally" else team
		var base:Vector2=g.cam.unproject_position(n.position-Vector3.UP*.27)
		ring(base,840./g.distance,c)
		var pos:Vector2=g.cam.unproject_position(n.position+Vector3.UP*1.7)
		panel(pos.x-18,pos.y-6,36,11,DARK)
		bar(pos.x-16,pos.y-4,u,c,33)
		if u.guarding:text(pos.x+19,pos.y+4,55,"방어",CYAN,13)
		if u.acted and u.team=="ally":text(pos.x+19,pos.y+5,18,"•",TEXT,15)
	if g.busy and not g.active.is_empty():draw_action()
	if ready and not g.aim.is_empty():
		for change in g.aim.changes:
			var pos:Vector2=g.board_pos(s.units[change.id])
			var label:="HP %d → %d"%[change.hp,change.after]
			if change.shield!=change.left:label="실드 %d → %d   "%[change.shield,change.left]+label
			var w:=FONT.get_string_size(label,HORIZONTAL_ALIGNMENT_LEFT,-1,15).x+16
			panel(pos.x-w/2,pos.y+11,w,27,GOLD)
			center(pos.x-w/2,pos.y+30,w,label,GOLD,15)

func draw_action():
	var g=game
	var e:Dictionary=g.active.event
	var t:float=g.progress
	var start:Vector2=g.cam.unproject_position(g.units[e.id].position+Vector3.UP*.63)
	if e.kind in ["move","jump"]:
		var aft:Vector3=-g.units[e.id].basis.z
		for side in [-1,1]:
			var p:Vector3=g.units[e.id].position+Vector3.UP*.71+g.units[e.id].basis.x*side*.26
			var q:Vector2=g.cam.unproject_position(p+aft*(.45+1.25*sin(PI*t))-Vector3.UP*.29)
			draw_line(g.cam.unproject_position(p),q,CYAN,4,true)
			draw_line(g.cam.unproject_position(p),q,TEXT,1.7,true)
	elif e.kind=="shield":
		draw_arc(start,31,-PI*t,PI*t,30,CYAN,3,true)
	elif t>.11 and t<.74:
		var p:Vector2=g.board_pos(e.to) if e.has("to") else start
		if e.kind=="beam" and not e.cells.is_empty():p=g.board_pos(e.cells.back())
		if e.kind=="salvo":
			for i in 5:
				var f:=clampf((t-.11-i*.04)*2.5,0,1)
				var tip:=start.lerp(p,f)-Vector2(0,144*sin(PI*f))
				draw_line(tip,tip+Vector2(-5,14-28*f),GOLD,4,true)
		elif e.kind in ["beam","shot"]:
			p.y-=17
			draw_line(start,p,Color("9b68fd") if e.kind=="beam" else GOLD,9 if e.kind=="beam" else 3,true)
			draw_line(start,p,TEXT,2,true)
	for change in g.active.changes:
		if t<.45:continue
		var pos:Vector2=g.board_pos(g.state.units[change.id])
		var d:float=(t-.45)/.55
		draw_arc(pos,4+32*d,0,TAU,22,Color(GOLD,1-d),3,true)
		panel(pos.x-25,pos.y-72-d*22,50,27,RED)
		center(pos.x-25,pos.y-53-d*22,50,"−%d"%(change.hp-change.after+change.shield-change.left),GOLD,17)

func draw_fight():
	var g=game
	var f=g.fight
	var p:Dictionary=f.plan
	var done:bool=f.player.hits==f.marks.size()
	var y:float=-85*(1-g.blend)
	panel(0,y,1440,84)
	for i in 2:
		var u:Dictionary=g.state.units[p.event.id] if i==0 else p.after if done else p.before
		var x:int=21 if i==0 else 1090
		var c:=CYAN if u.team=="ally" else RED
		if faces.has(u.model):draw_texture_rect(faces[u.model],Rect2(x,y+4,76,76),false)
		text(x+86,y+34,156,NAMES[u.model],TEXT,21)
		text(x+251,y+34,95,"HP  %d"%u.hp,c)
		bar(x+86,y+55,u,c,237)
	center(400,y+34,640,f.move.title,TEXT,22)
	var phase:String="방어 차단" if p.guard else "공중 추격" if f.aerial and f.player.hits==2 else "지면 충돌" if f.aerial and done else "용광로 격파" if f.furnace and done else "충돌" if f.collision and done else "지면 제동" if f.braking and done else "적중" if done else "첫 타격" if f.player.hits else "공격 준비"
	center(400,y+62,640,phase+"    %d / %d"%[f.player.hits,f.marks.size()],GOLD,16)
	if done and g.blend>.99:
		var msg:="%d 피해"%p.event.damage
		if p.event.has("anchored"):msg+="    ·    밀치기 무효"
		elif f.collision:
			msg+="    ·    충돌"
			if g.third!="":msg+="    /    "+NAMES[g.state.units[g.third].model]+"  −1"
		elif p.fatal:msg+="    ·    격파"
		elif f.push>0:msg+="    ·    한 칸 밀침"
		panel(546,692,348,42,Color("55697e"),Color("091323eb"))
		center(546,720,348,msg,GOLD,19)
	panel(0,766,1440,44)
	draw_rect(Rect2(0,764,g.progress*1440,3),TEAL)
	text(22,795,650,"06    /    AEGIS FRONT      +      폐쇄된 군수 산업단지",DIM,15)
	button("speed",1186,771,90,33,str(g.pace())+"×",CYAN)
	button("skip",1286,771,135,33,"건너뛰기",TEAL)

func _draw():
	if not game:return
	var g=game
	var s:Dictionary=g.state
	hits={}
	if g.fighting:draw_fight();return
	render_field()
	panel(17,15,295,59)
	draw_rect(Rect2(17,15,4,59),TEAL)
	text(33,39,270,"폐쇄된 군수 산업단지",TEXT,18)
	text(33,62,276,"거점 점령  /  적 전멸     ·     %02d / 10 턴"%int(s.turn),CYAN,14)
	if g.web:
		for side in [-1,1]:
			var x:=550 if side<0 else 693
			button("zoom_out" if side<0 else "zoom_in",x,15,74,57,"",CYAN)
			draw_rect(Rect2(x+25,42,24,3),CYAN)
			if side>0:draw_rect(Rect2(x+35.5,31.5,3,24),CYAN)
		panel(624,15,69,57)
		center(624,50,69,"%d%%"%roundi(5500./g.desired),TEXT,18)
		button("left",794,16,64,40,"좌회전")
		button("right",862,16,64,40,"우회전")
	else:
		button("left",836,16,44,40,"↶")
		button("right",884,16,44,40,"↷")
	button("camera",932,16,84,40,"전체 보기")
	button("mute",1020,16,89,40,"소리 끔" if g.sound.muted else "소리 켬")
	button("fx",1113,16,118,40,"근접 연출" if g.cinematic else "전술 연출",CYAN)
	button("speed",1235,16,76,40,str(g.pace())+"×")
	button("reset",1315,16,108,40,"배치 변경")
	if g.busy:
		hits={}
		button("skip",1273,742,150,47,"건너뛰기",TEAL)
		return
	panel(17,724,1406,72)
	var x:=29
	for u in s.units.values():
		if u.team!="ally":continue
		var chosen:bool=u.id==s.selected
		var c:=GOLD if chosen else DIM if u.acted or u.hp<=0 else CYAN
		var k:String="pick/"+u.id
		panel(x,732,112,56,c if chosen else LINE,Color("393023") if chosen else Color("102339"))
		hits[k]=Rect2(x,732,112,56)
		center(x,756,112,NAMES[u.model],c,16)
		if u.hp<=0 or u.acted:center(x,778,112,"격파" if u.hp<=0 else "완료",DIM,13)
		else:bar(x+15,771,u,c,82)
		x+=116
	if not g.packet.menu.is_empty():
		var u:Dictionary=g.unit()
		if not g.aim.is_empty():
			button("fire",855,733,217,54,"공격 확정",RED,true)
			button("back",1081,733,106,54,"조준 취소")
		else:
			if not u.get("withdraw",false):
				button("attack",852,733,119,54,WEAPONS[u.model],RED,g.mode=="attack")
				match u.type:
					"shield":button("shield",979,733,93,54,"방어",CYAN)
					"cannon":button("beam",979,733,93,54,"관통 빔",CYAN,g.mode=="beam")
					"tempest":button("salvo",979,733,93,54,"일제사격",CYAN,g.mode=="salvo")
			else:center(850,765,218,"이탈할 칸 선택",CYAN)
			button("wait",1080,733,83,54,"대기")
			if s.pending!="" or g.mode!="move":button("back",1171,733,98,54,"취소")
	button("end",1281,733,130,54,"턴 종료",TEAL,true)
	if not g.aim.is_empty():
		var hint:String=g.fight.catalog.actions[g.aim.action].title if g.fight.catalog.actions.has(g.aim.action) else "공격"
		var e:Dictionary=g.aim.event
		if e.has("collision"):hint+="   /   충돌"
		elif e.has("pushTo"):hint+="   /   용광로" if s.tiles[e.pushTo.y][e.pushTo.x]=="furnace" else "   /   한 칸 밀침"
		elif e.has("anchored"):hint+="   /   밀치기 무효"
		elif e.has("targetId") and s.units[e.targetId].guarding:hint+="   /   방어"
		if e.has("structures"):hint+="   /   구조물 피격"
		panel(542,662,356,43,RED)
		center(542,690,356,hint,TEXT,18)
	if g.status!="":center(370,54,460,g.status,RED,17)
	if g.dialog!="":
		hits={}
		draw_rect(Rect2(0,0,1440,810),Color(0,.02,.06,.65))
		panel(478,287,484,228,LINE)
		if g.dialog=="friendly":
			center(480,355,480,"아군도 피해를 받습니다",RED,23)
			center(480,388,480,"이대로 공격할까요?",DIM)
			button("close",527,428,176,51,"돌아가기")
			button("friendly",737,428,176,51,"공격 확정",RED,true)
		elif g.dialog=="reset" or g.dialog=="result":
			center(480,334,480,("작전 성공" if s.outcome=="victory" else "작전 실패") if s.outcome else "초기 배치 선택",TEXT,23)
			center(480,367,480,"선택한 배치로 전투를 다시 시작합니다",DIM,15)
			button("reset/factory",509,397,132,48,"기본 배치",TEAL,true)
			button("reset/run",654,397,132,48,"돌진 · 제동",CYAN)
			button("reset/guard",799,397,132,48,"방어 차단",CYAN)
			if not s.outcome:button("close",652,462,136,36,"돌아가기")
		else:
			center(480,355,480,"아군 턴을 종료할까요?",TEXT,23)
			center(480,388,480,"미확정 이동은 취소됩니다" if s.pending!="" else "다음 차례에 적이 행동합니다",DIM)
			button("close",527,428,176,51,"돌아가기")
			button("confirm",737,428,176,51,"턴 종료",TEAL,true)
