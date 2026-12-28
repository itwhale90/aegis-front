extends Control
const CYAN=Color("81edfa")
const TEAL=Color("ff792b")
const RED=Color("ff7568")
const GOLD=Color("ff771c")
const TEXT=Color("ebe7df")
const DIM=Color("c4ccd1")
const DARK=Color("111418")
const LINE=Color("535a62")
const PAGE=8
const WALK=Color("39bfff")
const JUMP=Color("ffcb32")
const SELECTED=Color("ffdb39")
const FIRE=Color("ff4545")
const DANGER=Color("cd92ff")
const DANGER_SOFT=Color("bd8df5bd")
const ASSIST=Color("45efd2")
var mission:=preload("res://story/mission_hud.gd").new()
var FONT:=FontVariation.new()
var roster:Dictionary
var game
var settings:=false
var hits:={}
var faces:={}
func _ready():
	FONT.base_font=preload("res://font/NotoSansKR.ttf")
	FONT.variation_opentype={TextServerManager.get_primary_interface().name_to_tag("weight"):680}
	FONT.variation_embolden=.35
	mouse_filter=Control.MOUSE_FILTER_IGNORE
	roster=game.hangar.roster
	for k in roster:
		faces[k]=load("res://models/"+k+".png")

func text(x:float,y:float,w:float,label:String,c:=TEXT,sz:=17,align:=HORIZONTAL_ALIGNMENT_LEFT):
	draw_string(FONT,Vector2(x,y),label,align,w,sz,c)
func center(x,y,w,label,c:=TEXT,sz:=17):text(x,y,w,label,c,sz,HORIZONTAL_ALIGNMENT_CENTER)
func panel(x,y,w,h,stroke:=LINE,fill:=DARK):
	var r:=Rect2(x,y,w,h)
	draw_rect(r,fill)
	draw_rect(r,stroke,false,1)
func slab(r:Rect2,fill:Color,cut:=12.0):
	var a:=r.position
	var b:=r.end
	draw_colored_polygon(PackedVector2Array([a+Vector2(cut,0),Vector2(b.x,a.y),b-Vector2(cut,0),Vector2(a.x,b.y)]),fill)

func button(k:String,x,y,w,h,label:String,c:=TEXT,on:=false):
	var r:=Rect2(x,y,w,h)
	hits[k]=r
	var hot:bool=not game.web and r.has_point(get_local_mouse_position())
	var primary:bool=k in ["fire","friendly","confirm"] or on or (game.story.running and k in ["attack","salvo"] and game.mode=="move")
	var action:bool=y>=700 and not game.busy and not k.begins_with("pick/")
	var fill:=GOLD if primary else TEXT if action else Color("323941") if hot else DARK
	var ink:=DARK if primary or action else c
	var cut:=minf(16 if action else 9,w*.11)
	slab(r,Color("ff9442") if hot else LINE,cut)
	slab(r.grow(-1),fill,cut)
	var arrow:bool=k in ["fire","friendly"] and w>=165
	var usable:float=w-cut*2-4-(29 if arrow else 0)
	var sz:=26 if action or primary else 23
	while sz>14 and FONT.get_string_size(label,HORIZONTAL_ALIGNMENT_LEFT,-1,sz).x>usable:sz-=1
	center(x+cut+2,y+h*.5+sz*.36,usable,label,ink,sz)
	if arrow:
		for j in 2:
			var p:=Vector2(x+w-cut-26+j*9,y+h*.5)
			draw_polyline(PackedVector2Array([p+Vector2(-5,-8),p+Vector2(2,0),p+Vector2(-5,8)]),ink,3,true)

func lock_target(g):
	var e:Dictionary=g.aim.event
	var source:Dictionary=g.unit() if g.plan.is_empty() else g.plan
	var contact:Dictionary=g.aim
	if e.get("protectedId","")!="" and g.state.units.has(e.targetId):contact=g.state.units[e.targetId]
	if e.kind=="beam" and not e.get("cells",[]).is_empty():contact=e.cells.back()
	var target:Vector2=g.board_pos(contact)
	var start:Vector2=g.board_pos(source)
	var radius:=clampf(1620./g.distance,27,54)
	start.y-=radius*.66
	target.y-=radius*.66
	var dir:=start.direction_to(target)
	if target.distance_to(start)>radius*2:
		var a:=start+dir*radius*.55
		var b:=target-dir*radius
		if e.kind in ["salvo","focus"]:
			var prev:=a
			for i in range(1,21):
				var t:=i*.05
				var next:=a.lerp(b,t)+Vector2.UP*4.*t*(1.-t)*minf(104.,a.distance_to(b)*.28)
				edge(prev,next,GOLD,2.)
				prev=next
		elif source.get("type",g.unit().type)=="sniper":
			draw_dashed_line(a,b,TEXT,2.2,9.,true,true)
			draw_arc(target,radius*.62,0,TAU,48,GOLD,1.8,true)
		else:edge(a,b,GOLD,3.4 if e.kind=="beam" else 2.3)
	draw_arc(target,radius,0,TAU,64,Color("101215a0"),4,true)
	draw_arc(target,radius,0,TAU,64,TEXT,1.4,true)
	for j in 4:
		var a:=j*PI*.5
		var v:=Vector2.from_angle(a)
		edge(target+v*(radius-6),target+v*(radius+8),TEXT,1.7)
		draw_arc(target,radius+6,a+.2,a+1.05,18,GOLD,3.6,true)

func bar(x:float,y:float,u:Dictionary,c:Color,width:float,change:Dictionary={}):
	var step:=width/int(u.max)
	var after:int=change.get("after",u.hp)
	var shield:int=change.get("left",u.get("shieldHp",0))
	for i in int(u.max):
		var loss:bool=i>=after and i<u.hp
		draw_rect(Rect2(x+i*step,y,step-1,7),GOLD if loss else c if i<u.hp else LINE)
		if loss:draw_line(Vector2(x+i*step,y+7),Vector2(x+(i+1)*step-1,y),DARK,1.6)
	for i in int(u.get("shieldHp",0)):
		draw_rect(Rect2(x+i*step,y-5,step-1,4),GOLD if i>=shield else Color("78abff"))

func edge(p:Vector2,q:Vector2,c:Color,size:float):
	draw_line(p,q,Color(0,.03,.1,.64),size+1.8,true)
	draw_line(p,q,c,size,true)
func ring(p:Vector2,r:float,c:Color):
	var path:=PackedVector2Array()
	for i in 21:path.append(p+Vector2(cos(i*PI/10)*r,sin(i*PI/10)*r*.43))
	draw_polyline(path,Color(0,.03,.1,.64),3.5,true)
	draw_polyline(path,c,1.7,true)
func boundary(cells:Array,c:Color,dashed:=false,opacity:=0.0,underlay:Dictionary={}):
	var region:={}
	for tile in cells:region[Vector2i(tile.x,tile.y)]=tile
	for cell in region:
		var v:PackedVector2Array=game.poly(cell.x,cell.y)
		var shared:=underlay.has(cell)
		if opacity>0:
			var mid:=v[0].lerp(v[2],.5)
			var face:=PackedVector2Array()
			for corner in v:face.append(corner.lerp(mid,.28 if shared else .055))
			draw_colored_polygon(face,Color(c,opacity))
		var dirs:=[Vector2i.UP,Vector2i.RIGHT,Vector2i.DOWN,Vector2i.LEFT]
		for i in 4:
			if region.has(cell+dirs[i]):continue
			# Offset only coincident edges so both outlines remain readable.
			if shared and not underlay.has(cell+dirs[i]):
				var offset:=v[(i+3)%4].lerp(v[(i+2)%4],.5)-v[i].lerp(v[(i+1)%4],.5)
				offset=offset.normalized()*3.5
				edge(v[i]+offset,v[(i+1)%4]+offset,c,2.)
			elif dashed:draw_dashed_line(v[i],v[(i+1)%4],c,2.,6.,true,true)
			else:edge(v[i],v[(i+1)%4],c,2. if opacity>0 else 1.55)
		if c==CYAN:draw_circle(game.board_pos(region[cell]),2.2,CYAN)
func mark(p,c:Color):
	var v:PackedVector2Array=game.poly(p.x,p.y)
	for i in 4:
		for j in [-1,1]:edge(v[i],v[i].lerp(v[(i+j)%4],.26),c,3.5)
func barrage_mark(order:Dictionary):
	var color:=CYAN if order.team=="ally" else DANGER
	boundary(order.cells,color,true)
	for p in order.cells:
		var v:PackedVector2Array=game.poly(p.x,p.y)
		draw_colored_polygon(v,Color(color,.12))
		draw_line(v[0],v[2],Color(color,.62),2.,true)
		draw_line(v[1],v[3],Color(color,.62),2.,true)
	mark(order,color)

func selected_tile(g):
	var corners:PackedVector2Array=g.poly(g.unit().x,g.unit().y)
	var pulse:=sin(Time.get_ticks_msec()*TAU/1600.)
	draw_colored_polygon(corners,Color(SELECTED,.255+.045*pulse))
	for i in 4:
		var a:=corners[i]
		var b:=corners[(i+1)%4]
		edge(a,b,SELECTED,3.4)
		for side in [-1,1]:draw_line(a,a.lerp(corners[(i+side+4)%4],.27),SELECTED,5.,true)

func ranges(g):
	var m:Dictionary=g.packet.menu
	var firing:bool=g.show_fire_range()
	var pending:bool=g.state.get("pending","")!="" and firing
	var destinations:={}
	if not firing or pending:
		var walks:Array=m.moves.filter(func(p):return not p.jump)
		var jumps:Array=m.moves.filter(func(p):return p.jump)
		if pending:
			for p in m.moves:destinations[Vector2i(p.x,p.y)]=true
		var dimmed:bool=pending and not g.aim.is_empty()
		if not jumps.is_empty():boundary(jumps,Color(JUMP,.65 if dimmed else 1.),true,.08 if dimmed else .14)
		boundary(walks,Color(WALK,.60 if dimmed else 1.),false,.07 if dimmed else .16)
	if firing and g.mode!="shield" and g.plan.is_empty():
		var options:Array=m.get(g.target_mode(),[])
		var aiming:bool=not g.aim.is_empty()
		boundary(options,Color(FIRE,.64 if aiming else 1.),false,.075 if aiming else .16,destinations)
		if not aiming:
			var enemies:={}
			for p in options:
				if not p.has("cmd"):continue
				for change in p.get("forecast",p.get("changes",[])):
					if g.state.units[change.id].team=="enemy":enemies[change.id]=true
			for id in enemies:mark(g.state.units[id],FIRE)

func render_field():
	var g=game
	var s:Dictionary=g.state
	var ready:bool=not g.busy and not g.packet.menu.is_empty() and g.dialog==""
	var losses:={}
	var forecast:Array=g.aim.get("forecast",g.aim.get("changes",[]))
	for order in s.get("barrages",[]):barrage_mark(order)
	if ready:
		ranges(g)
		g.draw_navigation(self)
		selected_tile(g)
		if not g.aim.is_empty():
			var e:Dictionary=g.aim.event
			for change in forecast:losses[change.id]=change
			var impact:Dictionary=s.units[e.targetId] if e.get("protectedId","")!="" else g.aim
			for p in e.get("cells",[impact]):
				draw_colored_polygon(g.poly(p.x,p.y),Color(FIRE,.38))
			if g.mode!="shield":
				var aim_tile:Dictionary=g.aim if g.aim.has("x") else impact
				if aim_tile.has("x"):
					draw_colored_polygon(g.poly(aim_tile.x,aim_tile.y),Color(GOLD,.24))
					mark(aim_tile,GOLD)
				mark(impact,FIRE)
			if e.has("landing"):
				mark(e.landing,CYAN)
				mission.arrow(self,g.board_pos(g.aim),g.board_pos(e.landing),CYAN)
			if e.get("protectedId","")!="":
				mark(s.units[e.protectedId],TEXT)
				mission.arrow(self,g.board_pos(s.units[e.protectedId]),g.board_pos(impact),TEXT)
			for helper in e.get("support",[]):
				var ally:Dictionary=s.units[helper.id]
				mark(ally,ASSIST)
				draw_dashed_line(g.board_pos(ally),g.board_pos(impact),CYAN,2.2,7.,true,true)
			if e.has("pushTo"):
				mark(e.pushTo,GOLD)
				mission.arrow(self,g.board_pos(impact),g.board_pos(e.pushTo),GOLD)
		elif g.hovered.x>=0 and g.preview_tile.x<0:mark(g.hovered,TEAL)
	if g.story.running:mission.board(self,g)
	else:
		var goal:Vector2=g.board_pos(s.objective)
		center(goal.x-24,goal.y-19,48,"◆",GOLD,21)
	for id in g.units:
		var n:Node3D=g.units[id]
		if not n.visible or g.cam.is_position_behind(n.position):continue
		var u:Dictionary=s.units[id]
		var team:=CYAN if u.team=="ally" else RED
		var c:Color=DIM if u.acted and u.team=="ally" else team
		var base:Vector2=g.cam.unproject_position(n.position+Vector3.UP*(.04-g.lift(id)))
		if g.lift(id)<.1:
			# Keep the center clear so the wheels stay visible against the road.
			var r:float=1000./g.distance
			for side in [-1,1]:
				var arc:=PackedVector2Array()
				for i in range(-4,5):
					arc.append(base+Vector2(side*cos(.23*i),.46*sin(.23*i))*r)
				draw_polyline(arc,Color(0,.03,.1,.64),3.5,true)
				draw_polyline(arc,c,1.7,true)
		else:ring(base,840./g.distance,c)
		var pos:Vector2=g.cam.unproject_position(n.position+Vector3.UP*1.7)
		if ready and id==s.selected:
			var tip:=pos+Vector2(0,-11)
			var tri:=PackedVector2Array([tip+Vector2(-10,-13),tip+Vector2(10,-13),tip])
			draw_colored_polygon(tri,SELECTED)
			draw_polyline(PackedVector2Array([tri[0],tri[1],tri[2],tri[0]]),DARK,1.6,true)
		var half:=32 if losses.has(id) else 18
		panel(pos.x-half,pos.y-6,half*2,11,DARK)
		bar(pos.x-half+2,pos.y-4,u,c,half*2-3,losses.get(id,{}))
		if u.guarding:text(pos.x+19,pos.y+4,55,"방어",CYAN,13)
		elif u.get("charged",false):
			slab(Rect2(pos.x+half,pos.y-12,51,23),DARK,5)
			center(pos.x+half,pos.y+5,51,"충전",GOLD,16)
		elif u.get("bladeGuard",false):text(pos.x+19,pos.y+4,64,"검방",GOLD,13)
		elif u.acted and u.team=="ally":text(pos.x+19,pos.y+5,18,"•",TEXT,15)
	if g.busy and not g.active.is_empty():draw_action()
	if ready and not g.aim.is_empty() and g.mode!="charge":
		if g.mode!="shield" and g.aim.has("x") and g.aim.has("y") and (not forecast.is_empty() or g.mode=="focus"):lock_target(g)
		var labels:Array[Rect2]=[]
		var tags:=[]
		if g.aim.event.has("landing"):
			for cell in [g.aim,g.aim.event.landing]:
				labels.append(Rect2(g.board_pos(cell)-Vector2(33,43),Vector2(66,65)))
		# Keep the impact centre and occupied tiles readable beneath stacked tags.
		if g.mode in ["focus","salvo"]:
			for cell in g.aim.event.get("cells",[]):
				labels.append(Rect2(g.board_pos(cell)-Vector2(33,43),Vector2(66,65)))
		for change in forecast:
			var hit_point:Dictionary=g.aim.event.get("landing",s.units[change.id]) if change.id==s.selected else s.units[change.id]
			var pos:Vector2=g.board_pos(hit_point)
			var friendly:bool=s.units[change.id].team=="ally"
			var label:="체력 %d → %d"%[change.hp,change.after]
			if change.after<=0:label+="  격파"
			if friendly:label=("착지  " if change.id==s.selected and g.aim.event.has("landing") else "아군  ")+label
			if g.aim.event.get("protectedId","")!="" and change.id==g.aim.event.targetId:label="호위  "+label
			if change.shield!=change.left:label="실드 %d → %d   "%[change.shield,change.left]+label
			if g.mode=="focus":label="예상  "+label
			tags.append(forecast_tag(pos,label,labels,RED if friendly else GOLD,25))
		if not g.story.running:
			for wall in g.aim.event.get("structures",[]):
				var label:="구조물  %d → %d"%[wall.hp,wall.after]
				tags.append(forecast_tag(g.board_pos(wall),("예상  " if g.mode=="focus" else "")+label,labels,TEXT,20))
		for tag in tags:
			var box:Rect2=tag.box
			slab(box,DARK)
			center(box.position.x,box.position.y+19+tag.sz*.36,box.size.x,tag.label,tag.ink,tag.sz)

func forecast_tag(point:Vector2,label:String,labels:Array[Rect2],ink:Color,sz:int)->Dictionary:
	var w:=FONT.get_string_size(label,HORIZONTAL_ALIGNMENT_LEFT,-1,sz).x+42
	var top:=151 if settings else 84
	var floor_y:=617 if game.story.running else 664
	var box:=Rect2(clampf(point.x-w/2,4,1436-w),clampf(point.y+14,top,floor_y),w,39)
	var rest:=box.position.y
	for i in 28:
		if not overlaps_label(box,labels):break
		var dy:=41.*(1+floori(i*.5))*(1 if i%2==0 else -1)
		box.position.y=clampf(rest+dy,top,floor_y)
	# Leader lines preserve the association when nearby targets share a row.
	if box.get_center().distance_to(point)>65:
		edge(point,point.clamp(box.position,box.end),ink,1.2)
	labels.append(box)
	return {"box":box,"label":label,"ink":ink,"sz":sz}

func overlaps_label(box:Rect2,labels:Array[Rect2])->bool:
	for other in labels:
		if box.intersects(other):return true
	return false

func draw_action():
	game.director.draw(self,game)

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
		text(x+86,y+34,156,g.hangar.unit_name(u),TEXT,16)
		text(x+251,y+34,95,"체력 %d"%u.hp,c)
		bar(x+86,y+55,u,c,237)
	center(400,y+34,640,f.move.title,TEXT,22)
	var phase:String="방어 차단" if p.guard else "공중 추격" if f.aerial and f.player.hits==2 else "지면 충돌" if f.aerial and done else "용광로 격파" if f.furnace and done else "충돌" if f.collision and done else "지면 제동" if f.braking and done else "적중" if done else "첫 타격" if f.player.hits else "공격 준비"
	if p.event.get("parried",false):phase="검방 연계  ·  피해 −1"
	elif f.move.clip=="combo" and f.player.hits>0:
		phase=["방패 타격","올려베기","내려찍기"][f.player.hits-1]
	center(400,y+62,640,phase+"    %d / %d"%[f.player.hits,f.marks.size()],GOLD,16)
	if done and g.blend>.99:
		var msg:="%d 피해"%p.event.damage
		if p.event.has("anchored"):msg+="    ·    밀치기 무효"
		elif f.collision:
			msg+="    ·    충돌"
			if g.third!="":msg+="    /    "+g.hangar.unit_name(g.state.units[g.third])+"  −1"
		elif p.fatal:msg+="    ·    격파"
		elif f.push>0:msg+="    ·    한 칸 밀침"
		panel(546,692,348,42,Color("55697e"),Color("091323eb"))
		center(546,720,348,msg,GOLD,19)
	panel(0,766,1440,44)
	draw_rect(Rect2(0,764,g.progress*1440,3),TEAL)
	text(22,795,650,g.state.title,DIM,15)
	button("speed",1186,771,90,33,str(g.pace())+"×",CYAN)
	button("skip",1286,771,135,33,"건너뛰기",TEAL)

func _draw():
	if not game:return
	var g=game
	var s:Dictionary=g.state
	hits={}
	if g.story.running:
		if not g.story.fx.running:render_field()
		mission.draw(self,g)
		return
	if g.fighting:draw_fight();return
	render_field()
	slab(Rect2(-20,0,338,74),TEXT,30)
	for j in 2:slab(Rect2(10+15*j,15,25,43),GOLD,15)
	text(58,32,234,"아군 턴   %02d / 10"%int(s.turn) if not g.busy else "전투 중   %02d / 10"%int(s.turn),DARK,25)
	text(58,60,230,"거점 점령 또는 적 전멸",DARK,18)
	if not g.busy:
		toolbar(g)
		if not g.packet.menu.is_empty():button("info",12,82,155,60,g.fight.catalog.traits[g.unit().model].name+"  +",CYAN)
	if g.busy:
		hits={}
		button("skip",1273,742,150,47,"건너뛰기",TEAL)
		return
	draw_rect(Rect2(0,711,1440,99),DARK)
	var x:=10
	var allies:Array=s.units.values().filter(func(u):return u.team=="ally")
	var stride:=minf(126.,764./clampi(allies.size(),1,PAGE))
	if allies.size()>PAGE and g.aim.is_empty():
		if g.page>0:button("prev",17,671,90,44,"이전")
		if allies.size()>PAGE*(g.page+1):button("next",116,671,90,44,"다음")
	for u in allies.slice(g.page*PAGE,g.page*PAGE+PAGE) if g.aim.is_empty() else []:
		var chosen:bool=u.id==s.selected
		var c:=GOLD if chosen else DIM if u.acted or u.hp<=0 else CYAN
		var k:String="pick/"+u.id
		slab(Rect2(x,720,stride-2,80),GOLD if chosen else Color("262c32"),8)
		hits[k]=Rect2(x,715,stride-2,91)
		if faces.has(u.model):draw_texture_rect(faces[u.model],Rect2(x+4,727,43,43),false,Color.WHITE if not u.acted else DIM)
		var title:String=g.hangar.unit_name(u).trim_prefix("RN-01 ").replace(" · 부유","↑")
		center(x+43,758,stride-49,title,DARK if chosen else c,mini(24,int((stride-50)/maxi(1,title.length()))))
		if u.hp<=0 or u.acted:center(x,792,stride-4,"격파" if u.hp<=0 else "완료",DARK if chosen else DIM,18)
		else:bar(x+15,779,u,DARK if chosen else c,stride-34)
		x+=int(stride)
	if not g.packet.menu.is_empty():
		var u:Dictionary=g.unit()
		if not g.aim.is_empty():
			button("fire",995,720,256,80,"포격 예약" if g.mode=="focus" else "공격 확정" if g.plan.is_empty() else "이동 공격",GOLD,true)
			button("back",788,720,205,80,"조준 취소")
		elif g.preview_locked:
			move_buttons(g)
		else:
			var idle:bool=g.after_move() and g.mode=="move" and not g.packet.menu.get(g.target_mode(),[]).any(func(p):return p.has("cmd"))
			if not u.get("withdraw",false):
				var weapon:String=roster[u.model].weapon
				var active_weapon:String=g.target_mode() if g.show_fire_range() else ""
				if idle:active_weapon=""
				if s.pending!="":
					button("relocate",624,635,192,68,"공격 범위" if g.relocating else "위치 변경",WALK,g.relocating)
				if g.packet.menu.has("focus"):
					button("salvo",778,720,131,80,"즉응 포격",RED,active_weapon=="salvo")
					button("focus",910,720,131,80,"집중 포격",RED,g.mode=="focus")
				elif u.type=="tempest":button("salvo",778,720,262,80,weapon,RED,g.mode=="salvo")
				else:button("attack",778,720,145,80,weapon,RED,active_weapon=="attack")
				match u.type:
					"shield":button("shield",924,720,118,80,"방어",CYAN,idle)
					"cannon":button("beam",924,720,118,80,"강화 빔" if u.get("charged",false) else "관통 빔",RED,active_weapon=="beam")
			else:center(850,765,218,"이탈할 칸 선택",CYAN)
			button("wait",1044,720,102,80,"대기",TEXT,idle and u.type!="shield")
			if s.pending!="" or g.mode!="move":button("back",1148,720,102,80,"이동 취소" if g.mode=="move" else "취소")
	button("end",1252,720,181,80,"턴 종료")
	if not g.aim.is_empty():
		var hint:String=g.fight.catalog.actions[g.aim.action].title if g.fight.catalog.actions.has(g.aim.action) else {"beam":"관통 빔","salvo":"미사일 일제사격"}.get(g.mode,roster[g.unit().model].weapon)
		var e:Dictionary=g.aim.event
		if e.kind=="focus":hint="집중 포격   /   다음 아군 턴 착탄"
		elif e.kind=="salvo":hint="즉응 포격"
		elif e.kind=="beam" and g.unit().get("charged",false):hint="강화 관통 빔"
		if e.get("protectedId","")!="":hint+="   /   호위"
		if e.has("landing"):hint+="   /   통과 착지"
		if e.has("collision"):hint+="   /   충돌"
		elif e.has("pushTo"):hint+="   /   용광로" if s.tiles[e.pushTo.y][e.pushTo.x]=="furnace" else "   /   한 칸 밀침"
		elif e.has("anchored"):hint+="   /   밀치기 무효"
		elif e.has("targetId") and s.units[e.targetId].guarding:hint+="   /   방어"
		if not e.get("support",[]).is_empty():hint+="   /   지원 사격 ×%d"%e.support.size()
		if e.get("parried",false):hint+="   /   검방 −1"
		if e.get("stop"):hint+="   /   빔 차단"
		if e.get("kind","")=="salvo":hint+="   /   %d기 피격"%g.aim.changes.size()
		var model:String=g.unit().model
		if faces.has(model):draw_texture_rect(faces[model],Rect2(18,716,88,88),false)
		text(120,771,250,g.hangar.unit_name(g.unit()),GOLD,28)
		var sz:=23
		while sz>16 and FONT.get_string_size(hint,HORIZONTAL_ALIGNMENT_LEFT,-1,sz).x>397:sz-=1
		text(383,769,400,hint,TEXT,sz)
	if g.status!="" and not settings:
		panel(430,89,580,45,RED)
		center(430,119,580,g.status,RED,19)
	if g.dialog!="":
		hits={}
		draw_rect(Rect2(0,0,1440,810),Color(0,.02,.06,.65))
		if g.dialog=="info":
			var u:Dictionary=g.state.units.get(g.inspected,g.unit())
			var info:Dictionary=g.fight.catalog.traits[u.model]
			panel(265,217,910,376,LINE)
			draw_rect(Rect2(265,217,910,5),GOLD)
			draw_texture_rect(faces[u.model],Rect2(301,246,75,75),false)
			var title:String=("발테르 제국군" if u.team=="enemy" else "로엔 공국군")+"   "+g.hangar.unit_name(u)
			text(400,291,507,title,TEXT,27)
			text(920,291,220,"체력 %d / %d"%[u.hp,u.max],GOLD,26,HORIZONTAL_ALIGNMENT_RIGHT)
			text(304,352,830,"병종   +   "+info.trait,CYAN,21)
			text(304,388,830,info.effect,TEXT,18)
			text(304,441,830,"고유   +   "+info.unique,GOLD,21)
			text(304,477,830,info.extra,TEXT,18)
			if not g.story.running and u.team=="enemy" and g.packet.menu.has("immediate"):
				button("isolate",483,510,226,58,"이 적 범위",RED)
				button("close",731,510,226,58,"돌아가기",TEAL,true)
			else:button("close",607,510,226,58,"돌아가기",TEAL,true)
			return
		panel(478,287,484,228,LINE)
		if g.dialog=="friendly":
			center(480,371,480,"아군도 피해를 받습니다",RED,23)
			button("close",527,428,176,51,"돌아가기")
			button("friendly",737,428,176,51,"포격 예약" if g.mode=="focus" else "공격 확정",RED,true)
		elif g.dialog=="reset" or g.dialog=="result":
			center(480,334,480,("작전 성공" if s.outcome=="victory" else "작전 실패") if s.outcome else "작전 메뉴",TEXT,23)
			center(480,367,480,s.title+"    /    %d 턴"%int(s.turn),DIM,15)
			button("retry",526,397,182,48,"재도전",TEAL,true)
			button("lobby",732,397,182,48,"작전 선택",CYAN)
			if not s.outcome:button("close",652,462,136,36,"돌아가기")
		else:
			center(480,355 if s.pending!="" else 371,480,"턴을 종료할까요?",TEXT,23)
			if s.pending!="":center(480,388,480,"미확정 이동은 취소됩니다",DIM)
			button("close",527,428,176,51,"돌아가기")
			button("confirm",737,428,176,51,"턴 종료",TEAL,true)

func move_buttons(g):
	var x:=785 if not g.story.running else 730
	var y:=720 if not g.story.running else 730
	var height:=80 if not g.story.running else 58
	var label:="이동 확정"
	for m in g.packet.menu.get("moves",[]):
		if Vector2i(m.x,m.y)==g.preview_tile and m.get("jump",false):label="도약 확정"
	button("back",x,y,178,height,"취소")
	button("move_confirm",x+188,y,257,height,label,CYAN,true)

func toolbar(g):
	if not g.story.running and g.packet.menu.has("threats"):
		button("threats",173,82,142,60,"전체 적" if g.threat_source!="" else "적 범위",DANGER,g.threats)
		if g.threats and not settings and g.aim.is_empty():
			slab(Rect2(322,86,360,50),DARK)
			edge(Vector2(342,111),Vector2(380,111),DANGER,2.5)
			text(387,119,60,"즉시",TEXT,21)
			draw_dashed_line(Vector2(455,111),Vector2(493,111),DANGER,2.,6.)
			text(500,119,88,"이동 후",TEXT,21)
			for i in 3:edge(Vector2(583+i*6,119),Vector2(591+i*6,103),DANGER,1.8)
			text(611,119,65,"중첩",TEXT,21)
	button("settings",548,10,117,66,"설정",TEXT,settings)
	button("left",672,10,96,66,"좌회전")
	button("right",773,10,96,66,"우회전")
	button("camera",874,10,128,66,"전체 보기")
	if not g.busy:
		button("zoom_out",1008,10,80,66,"－")
		button("zoom_in",1092,10,80,66,"＋")
	button("reset",1180,10,140,66,"작전 메뉴")
	button("speed",1324,10,105,66,str(g.pace())+"×")
	if settings:
		var quality:String=["자동","고화질","절전"][g.quality]
		if g.quality==0 and g.yard.economy:quality+=" 절전"
		button("sfx",384,82,194,68,"효과음 · "+g.sound.combat.BANKS[g.sound.combat.slot])
		button("quality",584,82,190,68,"화질 · "+quality)
		button("vfx",778,82,196,68,"효과 · "+["기존","원본","픽셀","혼합","픽셀+"][g.director.fx_index])
		button("mute",978,82,188,68,"소리 끔" if g.sound.muted else "소리 켬")
		button("fx",1170,82,256,68,"핵심 연출" if g.cinematic else ("연출 생략" if g.instant else "간편 연출"))
