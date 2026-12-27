extends Control

const GOLD=Color("ffcb71")
const MINT=Color("76e5db")
const PAPER=Color("f2f6ff")
const DIM=Color("9bb3cc")
const LINE=Color("304662")
var g
var hits:Dictionary={}

func tap(pos:Vector2):
	for id in hits:
		if not hits[id].has_point(pos):continue
		g.clear_touch()
		if id=="practice":g.story.practice()
		else:g.lobby()
		return

func label(x:float,y:float,width:float,value:String,size:int,color:=PAPER,align:=HORIZONTAL_ALIGNMENT_LEFT):
	draw_string(g.story.talk.font,Vector2(x,y),value,align,width,size,color)

func action(id:String,x:float,value:String,primary:bool):
	var r:=Rect2(x,697,232,66)
	hits[id]=r
	draw_rect(r,MINT if primary else Color("152537"))
	draw_rect(r,MINT if primary else LINE,false,2.)
	label(x,739,232,value,24,Color("061921") if primary else PAPER,HORIZONTAL_ALIGNMENT_CENTER)

func _draw():
	if not visible or not g:return
	var story=g.story
	var data:Dictionary=story.slot.results[story.SORTIE]
	var stats:Dictionary=data.stats
	hits.clear()
	draw_rect(Rect2(0,0,1440,810),Color("071221"))
	draw_texture_rect(preload("res://art/hangar.png"),Rect2(352,-190,1110,1110),false,Color(1,1,1,.17))
	draw_colored_polygon(PackedVector2Array([Vector2.ZERO,Vector2(690,0),Vector2(500,810),Vector2(0,810)]),Color("081221df"))
	draw_rect(Rect2(74,55,6,101),GOLD)
	label(102,82,580,"ST  01–01     /     첫 출격" + ("     ·     연습" if story.preview else ""),24,GOLD)
	label(98,149,800,"오늘 저녁은 내가 함",51)
	label(850,129,506,"작전 성공",44,MINT,HORIZONTAL_ALIGNMENT_RIGHT)
	draw_rect(Rect2(76,195,1284,2),LINE)
	label(80,250,496,"후송 보고",27)
	label(80,309,520,"부상자 구조 완료" if stats.rescued else "구조 미완료",36,MINT)
	label(81,354,526,"세 기 전원 집결" if data.arrivals.size()==3 else "추격대 전멸로 퇴로 확보",24)
	for i in 3:
		var x:int=80+166*i
		label(x,438,160,["소요 턴","적 격파","대신 방어"][i],21,DIM)
		label(x,493,158,"%02d"%int([data.turn,stats.defeated,stats.blocks][i]),38)
	draw_rect(Rect2(80,542,488,99),Color("172b3c"))
	draw_rect(Rect2(80,542,4,99),GOLD)
	label(101,580,465,"01   /   추가 피격 없음" if stats.clean else "01   /   전투 피해  %d"%stats.damage,23,GOLD)
	label(101,618,465,"외장 정비 단축  ·  04 회수 작업 참관 가능" if stats.clean else "외장 수리 필요  ·  제동부 별도 점검",20)
	label(649,250,500,"귀환 인원",27)
	label(1154,250,203,"기체 내구도",20,DIM,HORIZONTAL_ALIGNMENT_RIGHT)
	var row:=0
	for id in story.pilots:
		var p:Dictionary=story.pilots[id]
		var u:Dictionary=data.allies[id]
		var y:int=278+125*row
		draw_rect(Rect2(646,y,714,114),Color("112338f4"))
		var tex:Texture2D=story.talk._image(p.portrait)
		draw_texture_rect_region(tex,Rect2(646,y,114,114),Rect2(tex.get_size()*Vector2(.07,.032),tex.get_size()*Vector2(.86,.574)))
		draw_rect(Rect2(646,y,3,114),MINT)
		label(784,y+46,340,p.full,26)
		label(784,y+83,368,p.mech+"    /    "+p.role,20,DIM)
		label(1110,y+52,222,"%d   /   %d"%[u.hp,u.max],26,PAPER,HORIZONTAL_ALIGNMENT_RIGHT)
		for j in int(u.max):
			var width:float=170./u.max
			draw_rect(Rect2(1162+width*j,y+72,width-4,10),MINT if j<u.hp else LINE)
		row+=1
	if story.failed_save:label(80,740,680,"진행 기록을 저장하지 못했습니다.",22,GOLD)
	elif story.preview:label(80,740,680,"연습 결과는 이야기 진행 기록에 저장되지 않습니다.",21,DIM)
	elif story.slot.results.size()==4:label(80,740,680,"프롤로그   /   로엔 피난로 확보     ·     1부   /   첫 출격 완료",21,DIM)
	action("practice",878,"첫 출격 연습",false)
	action("title",1128,"타이틀로",true)
