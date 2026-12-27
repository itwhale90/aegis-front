extends Control
# The field routes both mouse and touch through tap() in viewport coordinates.
const INK = Color("07121f")
const PAPER = Color("f1f6ff")
const DIM = Color("a1b5c9")
const EDGE = Color("324a61")
const BLUE = Color("63deff")
const RED = Color("ff796b")
const GOLD = Color("ffc856")
const PANEL = Color("102134f2")
const PAGE = 8
const CARD_COUNT = 9
const STANDARD = {
	"line":{"name":"워든","role":"전열형","weapon":"5연사","loadout":"소총 5연사"},
	"scout":{"name":"스트라이더","role":"기동형","weapon":"빔 검","loadout":"빔 검 · 도약"},
	"shield":{"name":"아이기스","role":"방어형","weapon":"방패 밀치기","loadout":"방패 밀치기 · 방어"},
	"cannon":{"name":"랜서","role":"관통형","weapon":"기본 사격","loadout":"기본 사격 · 관통 빔"},
	"tempest":{"name":"템페스트","role":"포격형","weapon":"소총 사격","loadout":"소총 · 미사일 일제사격"},
	"sniper":{"name":"워든 S","role":"저격형","weapon":"정밀 사격","loadout":"장거리 저격"}
}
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
var squads:Dictionary={}
var slot:=0
var roster:Dictionary={}
var card_page:=0
var screen:="title"
var saved:=false
var confirm:=false
var notice:=""

func load_roster(catalog:Dictionary):
	# The first row features packaged models. Keep both standard rows in place
	# when additional packages introduce a second page.
	for key in catalog.models:
		if roster.size()==3:roster.merge(STANDARD)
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
		if model.type=="cannon":loadout+=" · 관통 빔"
		if model.action=="tactical" and model.type=="scout":loadout+=" · 도약"
		roster[key]={"name":model.name,"role":"전열형" if role=="기본형" else role,"weapon":weapon,"loadout":loadout}
	roster.merge(STANDARD)

func setup(host,stages:Array,has_save:bool):
	game=host
	missions=stages.duplicate()
	font.base_font=preload("res://font/NotoSansKR.ttf")
	font.variation_opentype={TextServerManager.get_primary_interface().name_to_tag("weight"):780}
	mouse_filter=Control.MOUSE_FILTER_IGNORE
	size=Vector2(1440,810)
	texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR
	for id in roster:
		art[id]=load("res://art/%s.png"%("line" if id=="sniper" else id))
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
		"map":
			selected=index
			slot=0
		"restore":
			squads[m.id]=m.allies.duplicate()
			slot=0
			card_page=0
		"slot":slot=index
		"page":card_page=index
		"unit":team[slot]=roster.keys()[index]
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
	var tex:Texture2D=art[id]
	var scale_by:=minf(rect.size.x/tex.get_width(),rect.size.y/tex.get_height())
	var extent:=tex.get_size()*scale_by
	draw_texture_rect(tex,Rect2(rect.get_center()-extent*.5,extent),false)

func box(area:Rect2,active:=false):
	draw_rect(area,Color("243748") if active else PANEL)
	draw_rect(area,GOLD if active else EDGE,false,2)
	if active:draw_rect(Rect2(area.position,Vector2(5,area.size.y)),GOLD)

func button(key:String,r:Rect2,caption:String,primary:=false):
	hits[key]=r
	if primary:
		draw_rect(r,GOLD)
		for i in 3:stripe(r.end.x-60+i*13,r.position.y+18,7,r.size.y-36,Color("b88021"))
		center(r.position.x,r.get_center().y+9,r.size.x-35,caption,26,INK)
	else:
		box(r)
		center(r.position.x,r.get_center().y+8,r.size.x,caption,23)

func _draw():
	hits.clear()
	if missions.is_empty():return
	draw_rect(Rect2(0,0,1440,810),INK)
	if screen in ["title","restart"]:
		title()
		if screen=="restart":
			hits.clear()
			draw_rect(Rect2(0,0,1440,810),Color("020813dd"))
			box(Rect2(388,255,664,300))
			center(408,339,624,"처음부터 다시 볼까요?",32)
			center(408,394,624,"프롤로그와 첫 출격의 진행 기록을 교체합니다.",23,DIM)
			button("back",Rect2(464,450,238,72),"취소")
			button("story_new",Rect2(736,450,240,72),"시작",true)
	else:
		var m:Dictionary=missions[selected]
		var team:Array=squads[m.id]
		button("back",Rect2(38,18,145,61),"뒤로")
		label(205,59,130,"AEGIS",23,BLUE)
		label(568,61,396,"전장 선택" if screen=="maps" else "출격 편성",34)
		label(974,57,420,"01   /   작전 선택       02   /   편성       03   /   출격",19,DIM,HORIZONTAL_ALIGNMENT_RIGHT)
		draw_line(Vector2(38,100),Vector2(1402,100),EDGE,2)
		if screen=="maps":maps(m,team)
		else:formation(m,team)
		button("deploy",Rect2(1108,682,294,79),"출격",true)
	if confirm:
		hits.clear()
		draw_rect(Rect2(0,0,1440,810),Color("020813dd"))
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
	draw_rect(Rect2(538,0,902,810),Color("04112260"))
	draw_colored_polygon(PackedVector2Array([Vector2.ZERO,Vector2(702,0),Vector2(544,810),Vector2(0,810)]),INK)
	draw_line(Vector2(701,0),Vector2(543,810),BLUE,3)
	for i in 4:stripe(80+i*22,62,13,30,GOLD)
	label(194,87,148,"ALPHA  2",20,GOLD)
	label(82,161,480,"M E C H    /    T A C T I C S",19,BLUE)
	draw_set_transform_matrix(Transform2D(Vector2.RIGHT,Vector2(-.135,1),Vector2(64,289)))
	label(0,0,514,"AEGIS",136)
	label(0,127,548,"FRONT",136,GOLD)
	draw_set_transform_matrix(Transform2D.IDENTITY)
	var lead:String="regulus-royal" if roster.has("regulus-royal") else roster.keys()[0]
	var code:String=game.fight.catalog.models[lead].id.get_slice("-",0)
	image_at(lead,Rect2(594,12,848,743))
	var resume_story:bool=game.story.can_resume()
	button("story",Rect2(78,441,410,72),game.story.resume_title() if resume_story else "프롤로그 · 공국의 마지막 날",true)
	button("practice",Rect2(78,688 if saved else 607,196,58),"첫 출격 연습")
	if resume_story:button("restart",Rect2(284,688 if saved else 607,204,58),"처음부터")
	button("maps",Rect2(78,526,410,68),"자유 작전 선택")
	if saved:button("resume",Rect2(78,607,410,68),"자유 작전 이어하기")
	draw_rect(Rect2(961,718,428,59),Color("081525ec"))
	label(982,757,397,"%s     /     %s     ·     %s"%[code,"LEONIS" if lead=="regulus-royal" else lead.to_upper(),roster[lead].name],21)

func maps(m:Dictionary,team:Array):
	label(40,146,390,"작전 목록",23,DIM)
	var pitch:=minf(88.,468./missions.size())
	for i in missions.size():
		var item:Dictionary=missions[i]
		var ry:=174+pitch*i
		var r:=Rect2(38,ry,435,pitch-10)
		hits["map/%d"%i]=r
		box(r,i==selected)
		var baseline:=r.get_center().y+9
		label(55,baseline,48,"%02d"%(i+1),23,GOLD if i==selected else DIM)
		label(108,baseline,263,item.name,24)
		label(375,baseline-1,88,"%d×%d"%[item.width,item.height],18,DIM,HORIZONTAL_ALIGNMENT_CENTER)
	button("import",Rect2(38,648,435,71),"맵 파일 불러오기")
	box(Rect2(502,129,900,523))
	label(535,183,628,m.name,32)
	label(1110,180,256,"%d × %d"%[m.width,m.height],24,DIM,HORIZONTAL_ALIGNMENT_RIGHT)
	var bounds:=Rect2(531,212,543,406)
	draw_rect(bounds,INK)
	minimap(m,bounds.grow(-17))
	label(1112,257,245,"아군     %d기"%team.size(),25,BLUE)
	label(1112,305,245,"적군     %d기"%m.enemies,25,RED)
	draw_line(Vector2(1112,345),Vector2(1367,345),EDGE,2)
	label(1112,399,245,"승리 조건",24,GOLD)
	label(1112,446,245,"10턴 이내",22)
	label(1112,485,245,"거점 점령 또는",22)
	label(1112,524,245,"적 전멸",22)
	for i in 3:stripe(1112+i*13,569,7,19,GOLD)
	label(1170,586,205,"목표 거점",18,DIM)
	for i in mini(team.size(),5):image_at(team[i],Rect2(502+i*54,693,54,58))
	if team.size()>5:label(772,729,62,"+%d"%(team.size()-5),20,BLUE)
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
	draw_colored_polygon(PackedVector2Array([goal+Vector2.UP*d,goal+Vector2.RIGHT*d,goal+Vector2.DOWN*d,goal+Vector2.LEFT*d]),GOLD)

func formation(m:Dictionary,team:Array):
	var first:=slot-slot%PAGE
	label(40,142,359,"배치 순서    /    %d기"%team.size(),22,DIM)
	for i in mini(PAGE,team.size()-first):
		var n:=first+i
		var id:String=team[n]
		var ry:=155+i*65
		var r:=Rect2(38,ry,356,59)
		hits["slot/%d"%n]=r
		box(r,n==slot)
		label(55,ry+37,44,"%02d"%(n+1),20,GOLD if n==slot else DIM)
		image_at(id,Rect2(100,ry+1,72,57))
		label(187,ry+37,188,roster[id].name,23)
	if team.size()>PAGE:
		if first>0:button("slot/%d"%(first-PAGE),Rect2(38,682,110,74),"이전")
		var pages:=ceili(float(team.size())/PAGE)
		center(148,727,136,"%d / %d"%[1+floori(float(first)/PAGE),pages],20)
		if first+PAGE<team.size():button("slot/%d"%(first+PAGE),Rect2(284,682,110,74),"다음")
	var current:String=team[slot]
	var info:Dictionary=roster[current]
	var preview:=Rect2(414,155,535,507)
	draw_texture_rect(preload("res://art/hangar.png"),preview,false)
	draw_rect(preview,Color("02102a60"))
	image_at(current,Rect2(431,171,500,407))
	draw_rect(Rect2(414,566,535,96),PANEL)
	label(437,606,300,info.name,28)
	label(437,642,476,info.loadout,21,DIM)
	label(748,605,176,info.role,20,BLUE,HORIZONTAL_ALIGNMENT_RIGHT)
	label(416,142,529,m.name,22,DIM)
	var cell:Dictionary=m.allyCells[slot]
	label(975,142,425,"%02d번 기체 교체    /    배치 (%d, %d)"%[slot+1,cell.x,cell.y],22,DIM)
	var cards:=roster.keys()
	var offset:=card_page*CARD_COUNT
	for i in mini(CARD_COUNT,cards.size()-offset):
		var id:String=cards[offset+i]
		var x:=978+i%3*139
		var ry:=155+floori(i/3.)*143
		var r:=Rect2(x,ry,133,136)
		hits["unit/%d"%(offset+i)]=r
		box(r,current==id)
		image_at(id,Rect2(x+9,ry+2,115,98))
		center(x,ry+124,133,roster[id].name,19,GOLD if current==id else PAPER)
	if cards.size()>CARD_COUNT:
		if card_page>0:button("page/%d"%(card_page-1),Rect2(978,593,133,69),"이전")
		center(1117,634,133,"%d / %d"%[card_page+1,ceili(float(cards.size())/CARD_COUNT)],20)
		if offset+CARD_COUNT<cards.size():button("page/%d"%(card_page+1),Rect2(1256,593,133,69),"다음")
	else:
		label(979,634,418,"슬롯을 고른 뒤 기체를 선택하세요.",20,DIM)
	button("restore",Rect2(838,682,250,79),"기본 편성 복원")
