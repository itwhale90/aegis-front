extends Control
# The field routes both mouse and touch through tap() in viewport coordinates.
const INK = Color("111418")
const PAPER = Color("ebe7df")
const DIM = Color("b6bec7")
const EDGE = Color("49505a")
const BLUE = Color("81edfa")
const RED = Color("ff796b")
const ORANGE = Color("ff741c")
const PANEL = Color("22272efc")
const PAGE = 8
const CARD_COUNT = 9
const TILES = {
	"road":Color("637997"), "high":Color("7795a9"), "cover":Color("859599"),
	"stairs":Color("728598"), "rubble":Color("6a615b"), "furnace":Color("f87a26"),
	"fire":Color("eeaa44"), "tank":Color("9b493d"), "grate":Color("465169"),
	"wreck":INK,"depot":INK,"silo":INK,"relay":INK
}
var game
var font:=FontVariation.new()
var art:Dictionary={}
var hits:Dictionary={}
var missions:Array=[]
var selected:=0
var ai_level:=1
var ai_style:=0
const LEVELS:=["easy","normal","hard"]
const STYLES:=["doctrine","assault","defense","flank","battery","survival","lastStand"]

func enemy_options()->Dictionary:
	return {"difficulty":LEVELS[ai_level],"stance":STYLES[ai_style]}

var squads:Dictionary={}
var slot:=0
var roster:Dictionary={}
var cards:Array=[]
var service:Dictionary={}

func unit_name(u:Dictionary)->String:
	return roster[issued(u.type,u.team=="enemy")].name

func issued(key:String,enemy:=false)->String:
	# Resolve class names and already issued IDs identically across snapshots.
	var type:String=game.fight.catalog.models[key].type if game.fight.catalog.models.has(key) else key
	if not service.issue.has(type):type="line"
	return service.issue[type][int(enemy)]

var card_page:=0
var screen:="title"
var saved:=false
var confirm:=false
var notice:=""

func load_roster(catalog:Dictionary):
	service=catalog.service
	for key in catalog.models:
		var model:Dictionary=catalog.models[key]
		var weapon:String=model.weapon if model.action=="tactical" else catalog.actions[model.actions["default"]].title
		var role:String=catalog.traits[key].name
		var loadout:=weapon
		if model.motion.get("drive")=="roller":loadout+=" · 롤러 대시"
		elif model.motion.get("drive")=="air":loadout+=" · 부유 이동"
		if model.actions.has("bonus"):
			var bonus:Dictionary=catalog.actions[model.actions.bonus]
			loadout+=" · "+("돌진" if bonus.motion=="pass" else bonus.title)
		if model.type=="shield":loadout+=" · 방어"
		if model.type=="tempest":loadout="즉응 포격 · 집중 포격" + loadout.trim_prefix(weapon)
		if model.type=="cannon":loadout+=" · 관통 빔"
		if model.action=="tactical" and model.type=="scout":loadout+=" · 도약"
		roster[key]={"name":model.name,"role":"전열형" if role=="기본형" else role,"weapon":weapon,"loadout":loadout}
	for pair in service.issue.values():cards.append(pair[0])

func setup(host,stages:Array,has_save:bool):
	game=host
	missions=stages.filter(func(m):return m.id!="red-company")
	font.base_font=preload("res://font/NotoSansKR.ttf")
	font.variation_opentype={TextServerManager.get_primary_interface().name_to_tag("weight"):780}
	mouse_filter=Control.MOUSE_FILTER_IGNORE
	size=Vector2(1440,810)
	texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR
	for id in roster:
		art[id]=load("res://art/%s.png"%id)
	for m in missions:squads[m.id]=m.allies.duplicate()
	open(has_save)

func open(has_save:bool):
	saved=has_save
	visible=true
	show_screen("title")

func show_screen(next:String):
	screen=next
	if screen=="edit":card_page=0
	confirm=false
	notice=""
	hits.clear()
	queue_redraw()

func imported(mission:Dictionary):
	for i in missions.size():
		if missions[i].id==mission.id:
			missions.remove_at(i)
			break
	missions.append(mission)
	selected=missions.size()-1
	squads[mission.id]=mission.allies.duplicate()
	slot=0
	show_screen("maps")

func message(value:String):
	notice=value
	confirm=false
	queue_redraw()

func back():
	if confirm or notice!="":
		show_screen(screen)
	elif screen=="edit":
		show_screen("maps")
	else:
		show_screen("title")

func tap(pos:Vector2):
	for key in hits.keys():
		if hits[key].has_point(pos):
			activate(key)
			return

func activate(key:String):
	var m:Dictionary=missions[selected]
	var team:Array=squads[m.id]
	var index:=int(key.get_slice("/",1)) if "/" in key else 0
	notice=""
	match key.get_slice("/",0):
		"back":back()
		"resume":game.resume_game()
		"story":game.story.enter()
		"practice":game.story.practice()
		"restart":show_screen("restart")
		"story_new":game.story.begin()
		"maps":show_screen("maps")
		"edit":show_screen("edit")
		"import":game.import_map()
		"ai_level":ai_level=(ai_level+1)%LEVELS.size()
		"ai_style":ai_style=(ai_style+1)%STYLES.size()
		"map":
			selected=index
			slot=0
		"restore":
			squads[m.id]=m.allies.duplicate()
			slot=0
			card_page=0
		"slot":slot=index
		"page":card_page=index
		"unit":team[slot]=cards[index]
		"deploy":
			if saved:
				confirm=true
				hits.clear()
			else:
				game.deploy(m.id,team.duplicate())
		"replace":
			confirm=false
			hits.clear()
			game.deploy(m.id,team.duplicate())
	queue_redraw()

func label(x:float,y:float,w:float,value:String,px:int=22,c:Color=PAPER,align:int=HORIZONTAL_ALIGNMENT_LEFT):
	while px>14 and font.get_string_size(value,HORIZONTAL_ALIGNMENT_LEFT,-1,px).x>w:
		px-=1
	draw_string(font,Vector2(x,y),value,align,w,px,c)

func center(x,y,w,value:String,px:=22,c:=PAPER):
	label(x,y,w,value,px,c,HORIZONTAL_ALIGNMENT_CENTER)

func stripe(x:float,y:float,w:float,h:float,c:Color):
	var slant:=h*.27
	draw_colored_polygon(PackedVector2Array([Vector2(x+slant,y),Vector2(x+w+slant,y),Vector2(x+w,y+h),Vector2(x,y+h)]),c)

func image_at(id:String,rect:Rect2):
	var tex:Texture2D=art[issued(id)]
	var scale_by:=minf(rect.size.x/tex.get_width(),rect.size.y/tex.get_height())
	var extent:=tex.get_size()*scale_by
	draw_texture_rect(tex,Rect2(rect.get_center()-extent*.5,extent),false)

func slab(r:Rect2,c:Color,cut:float):
	var lo:=r.position
	var hi:=r.end
	draw_colored_polygon(PackedVector2Array([lo+Vector2(cut,0),Vector2(hi.x,lo.y),hi-Vector2(cut,0),Vector2(lo.x,hi.y)]),c)

func chevrons(x:float,y:float):
	for dx in [0,14]:
		var p:=Vector2(x+dx,y)
		draw_polyline(PackedVector2Array([p+Vector2(-9,-11),p,p+Vector2(-9,11)]),INK,5,true)

func box(area:Rect2):
	draw_rect(area,PANEL)
	draw_rect(area,EDGE,false,2)
	draw_rect(Rect2(area.position,Vector2(86,4)),ORANGE)

func button(key:String,r:Rect2,caption:String,primary:=false):
	hits[key]=r
	var cut:=minf(31,r.size.y*.34)
	slab(r,ORANGE if primary else PAPER,cut)
	if primary:
		chevrons(r.end.x-cut-33,r.get_center().y)
		center(r.position.x+cut,r.get_center().y+10,r.size.x-2*cut-55,caption,29,INK)
	else:
		center(r.position.x+cut,r.get_center().y+9,r.size.x-2*cut,caption,26,INK)

func banner(caption:String):
	slab(Rect2(-52,0,464,89),PAPER,42)
	for i in 2:stripe(35+i*24,25,15,39,ORANGE)
	draw_set_transform_matrix(Transform2D(Vector2.RIGHT,Vector2(-.14,1),Vector2(112,59)))
	label(0,0,246,caption,41,INK)
	draw_set_transform_matrix(Transform2D.IDENTITY)

func _draw():
	hits.clear()
	if missions.is_empty():return
	draw_rect(Rect2(0,0,1440,810),INK)
	if screen in ["title","restart"]:
		title()
		if screen=="restart":
			hits.clear()
			draw_rect(Rect2(0,0,1440,810),Color("080a0ce0"))
			box(Rect2(388,255,664,300))
			center(408,339,624,"처음부터 다시 볼까요?",32)
			center(408,394,624,"프롤로그와 첫 출격의 진행 기록을 교체합니다.",23,DIM)
			button("back",Rect2(464,450,238,72),"취소")
			button("story_new",Rect2(736,450,240,72),"시작",true)
	else:
		var m:Dictionary=missions[selected]
		var team:Array=squads[m.id]
		banner("전장 선택" if screen=="maps" else "기체 편성")
		button("ai_style",Rect2(582,10,300,77),"적 전술 · "+["교범","강습","수비","포위","화력","생존","결사"][ai_style])
		button("ai_level",Rect2(900,10,304,77),"난이도 · "+["쉬움","보통","어려움"][ai_level])
		button("back",Rect2(1224,10,178,77),"뒤로")
		draw_line(Vector2(38,100),Vector2(1402,100),EDGE,2)
		if screen=="maps":maps(m,team)
		else:formation(m,team)
		button("deploy",Rect2(1108,682,294,79),"출격",true)
	if confirm:
		hits.clear()
		draw_rect(Rect2(0,0,1440,810),Color("080a0ce0"))
		box(Rect2(388,255,664,300))
		center(410,330,620,"새 작전을 시작할까요?",32)
		center(410,392,620,"진행 중인 전투의 저장 기록이 교체됩니다.",23,DIM)
		button("back",Rect2(464,450,238,72),"취소")
		button("replace",Rect2(736,450,240,72),"새 작전",true)
	elif not notice.is_empty():
		draw_rect(Rect2(228,107,984,67),Color("451f26"))
		center(244,149,952,notice,22,PAPER)

func title():
	draw_texture_rect(preload("res://art/hangar.png"),Rect2(538,-88,902,902),false)
	draw_rect(Rect2(538,0,902,810),Color("1014184e"))
	draw_colored_polygon(PackedVector2Array([Vector2.ZERO,Vector2(702,0),Vector2(544,810),Vector2(0,810)]),INK)
	draw_line(Vector2(701,0),Vector2(543,810),ORANGE,6)
	stripe(72,91,15,43,ORANGE)
	stripe(98,91,15,43,ORANGE)
	draw_set_transform_matrix(Transform2D(Vector2.RIGHT,Vector2(-.135,1),Vector2(64,289)))
	label(0,0,514,"AEGIS",136)
	label(0,127,548,"FRONT",136,ORANGE)
	draw_set_transform_matrix(Transform2D.IDENTITY)
	var lead:String=issued("line")
	image_at(lead,Rect2(594,-8,848,767))
	var resume_story:bool=game.story.can_resume()
	button("story",Rect2(56,435,475,82),game.story.resume_title() if resume_story else "프롤로그 · 공국의 마지막 날",true)
	button("practice",Rect2(56,699 if saved else 613,243,76),"첫 출격 연습")
	if resume_story:button("restart",Rect2(303,699 if saved else 613,228,76),"처음부터")
	button("maps",Rect2(56,527,475,76),"자유 작전")
	if saved:button("resume",Rect2(56,613,475,76),"자유 작전 이어하기")
	slab(Rect2(929,710,535,70),INK,25)
	label(984,754,410,"로엔 공국군     /     "+roster[lead].name,26)

func maps(m:Dictionary,team:Array):
	var pitch:=minf(88.,512./missions.size())
	for i in missions.size():
		var item:Dictionary=missions[i]
		var ry:=129+pitch*i
		var r:=Rect2(38,ry,435,pitch-10)
		hits["map/%d"%i]=r
		slab(r,ORANGE if i==selected else PANEL,22)
		var baseline:=r.get_center().y+9
		label(68,baseline,45,"%02d"%(i+1),24,INK if i==selected else DIM)
		label(119,baseline,237,item.name,26,INK if i==selected else PAPER)
		label(358,baseline-1,88,"%d×%d"%[item.width,item.height],21,INK if i==selected else DIM,HORIZONTAL_ALIGNMENT_CENTER)
	button("import",Rect2(38,682,435,79),"맵 불러오기")
	box(Rect2(502,129,900,523))
	label(535,183,628,m.name,32)
	var bounds:=Rect2(531,212,543,406)
	draw_rect(bounds,INK)
	minimap(m,bounds.grow(-17))
	label(1112,257,245,"아군     %d기"%team.size(),25,BLUE)
	label(1112,305,245,"적군     %d기"%m.enemies,25,RED)
	draw_line(Vector2(1112,345),Vector2(1367,345),EDGE,2)
	label(1112,399,245,"승리 조건",24,ORANGE)
	label(1112,446,245,"10턴 이내",22)
	label(1112,485,245,"거점 점령 또는",22)
	label(1112,524,245,"적 전멸",22)
	draw_colored_polygon(PackedVector2Array([Vector2(1128,563),Vector2(1144,579),Vector2(1128,595),Vector2(1112,579)]),ORANGE)
	label(1170,586,205,"목표 거점",18,DIM)
	for i in mini(team.size(),6):image_at(team[i],Rect2(502+i*51,693,50,58))
	if team.size()>6:label(807,729,31,"+%d"%(team.size()-6),16,BLUE)
	button("edit",Rect2(838,682,250,79),"기체 편성")

func minimap(m:Dictionary,r:Rect2):
	var pitch:=minf(r.size.x/m.width,r.size.y/m.height)
	var base:=r.get_center()-Vector2(m.width,m.height)*pitch*.5
	var span:=Vector2.ONE*(pitch-.85)
	for y in int(m.height):
		for x in int(m.width):
			var color:Color=TILES.get(m.tiles[y][x],Color("344961"))
			draw_rect(Rect2(base+Vector2(x,y)*pitch,span),color.lightened(float(m.heights[y][x])*.055))
	for k in ["enemyCells","allyCells"]:
		var tint:=RED if k=="enemyCells" else BLUE
		var number:=0
		for unit in m.get(k,[]):
			number+=1
			var xy:=base+Vector2(unit.x,unit.y)*pitch+span*.5
			if k=="allyCells" and pitch>=20 and number<100:
				draw_circle(xy,pitch*.48,INK)
				draw_circle(xy,pitch*.42,tint)
				center(xy.x-pitch*.5,xy.y+5,pitch,str(number),14,INK)
			else:
				draw_circle(xy,pitch*.4,INK)
				draw_circle(xy,pitch*.31,tint)
	var goal:=base+Vector2(m.objective.x,m.objective.y)*pitch+span*.5
	var d:=pitch*.58
	draw_colored_polygon(PackedVector2Array([goal+Vector2.UP*d,goal+Vector2.RIGHT*d,goal+Vector2.DOWN*d,goal+Vector2.LEFT*d]),ORANGE)

func formation(m:Dictionary,team:Array):
	var first:=slot-slot%PAGE
	label(49,142,342,"배치 순서",25,DIM)
	for i in mini(PAGE,team.size()-first):
		var n:=first+i
		var id:=issued(team[n])
		var step:=82 if team.size()<=6 else 65
		var ry:=160+i*step
		var r:=Rect2(38,ry,356,step-6)
		hits["slot/%d"%n]=r
		slab(r,ORANGE if n==slot else PANEL,24)
		var baseline:=r.get_center().y+10
		label(73,baseline,44,"%02d"%(n+1),25,INK if n==slot else DIM)
		image_at(id,Rect2(125,ry+1,79,step-8))
		label(218,baseline,144,roster[id].name.trim_prefix("RN-01 "),28,INK if n==slot else PAPER)
	if team.size()>PAGE:
		if first>0:button("slot/%d"%(first-PAGE),Rect2(38,682,110,74),"이전")
		var pages:=ceili(float(team.size())/PAGE)
		center(148,727,136,"%d / %d"%[1+floori(float(first)/PAGE),pages],20)
		if first+PAGE<team.size():button("slot/%d"%(first+PAGE),Rect2(284,682,110,74),"다음")
	var current:=issued(team[slot])
	var info:Dictionary=roster[current]
	var preview:=Rect2(414,155,535,507)
	draw_texture_rect(preload("res://art/hangar.png"),preview,false)
	draw_rect(preview,Color("10141858"))
	image_at(current,Rect2(426,139,510,456))
	draw_rect(Rect2(414,566,535,96),PANEL)
	draw_rect(Rect2(414,566,86,4),ORANGE)
	label(437,606,315,info.name,29,ORANGE)
	label(437,642,493,info.loadout,24,DIM)
	label(748,605,176,"로엔 공국군" if info.name.begins_with("RN-") else info.role,20,BLUE,HORIZONTAL_ALIGNMENT_RIGHT)
	label(416,142,529,m.name,25,DIM)
	var cell:Dictionary=m.allyCells[slot]
	label(975,142,425,"%02d번 기체   ·   (%d, %d)"%[slot+1,cell.x,cell.y],25,DIM)
	var offset:=card_page*CARD_COUNT
	for i in mini(CARD_COUNT,cards.size()-offset):
		var id:String=cards[offset+i]
		var x:=978+i%3*139
		var ry:=155+floori(i/3.)*143
		var r:=Rect2(x,ry,133,136)
		hits["unit/%d"%(offset+i)]=r
		slab(r,ORANGE if current==id else PANEL,11)
		image_at(id,Rect2(x+9,ry+2,115,98))
		center(x,ry+124,133,roster[id].name.trim_prefix("RN-01 ").replace(" · 부유","↑"),24,INK if current==id else PAPER)
	if cards.size()>CARD_COUNT:
		if card_page>0:button("page/%d"%(card_page-1),Rect2(978,593,133,69),"이전")
		center(1117,634,133,"%d / %d"%[card_page+1,ceili(float(cards.size())/CARD_COUNT)],20)
		if offset+CARD_COUNT<cards.size():button("page/%d"%(card_page+1),Rect2(1256,593,133,69),"다음")
	button("restore",Rect2(838,682,250,79),"기본 편성 복원")
