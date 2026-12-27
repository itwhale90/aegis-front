extends RefCounted

const ID="ST-01-01"
const CREW=["S","L","K"]
const PANEL=Color("091928f5")
const MINT=Color("69f3cb")
const BLUE=Color("78dfff")
const RED=Color("ff8176")
const GOLD=Color("ffd169")
const BRIEF={
	"S":"이동 2   ·   무장 잠금   ·   방어 시 사격 피해 1 감소",
	"L":"이동 5   ·   인접 베기 2   ·   출발점에서 2칸 이상 이동 시 3",
	"K":"이동 3   ·   방패 타격 2   ·   밀어내며 장애물 충돌 시 1 추가",
}
var arrival_time:=-1.

func board(h,g,ui):
	var s:Dictionary=g.state
	if s.outcome:return
	if s.phase=="escape":
		exits(h,g,ui)
	else:
		rescue(h,g,ui)
	if g.busy:return
	# Ending a turn never commits a pending attack or shield preview.
	var pred:Dictionary=ui.forecast(g) if g.dialog=="" else s
	var loss:={}
	var shields:={}
	for shot in pred.shots:
		var a:Vector2=g.board_pos(shot.from)
		var b:Vector2=g.board_pos(shot.to)
		var victim:String=shot.targetId
		if victim=="":
			h.draw_dashed_line(a,b,Color(RED,.65),2.,7.,true,true)
			ui.arrow(h,a.lerp(b,.78),b,Color(RED,.8))
			continue
		var c:=RED if shot.damage>0 else BLUE
		if shot.protectedId!="":
			var covered:Vector2=g.board_pos(shot.aim)
			ui.arrow(h,a,covered,c)
			h.edge(covered,b,BLUE,3.)
			h.ring(covered,31.,BLUE)
			ui.tag(h,covered+Vector2(0,27),"엄호",BLUE)
		else:
			ui.arrow(h,a,b,c)
		if victim in CREW:
			loss[victim]=loss.get(victim,0)+shot.damage
			shields[victim]=shields.get(victim,0)+shot.shieldLoss
	for id in loss:
		var u:Dictionary=s.units[id]
		var label:="HP %d → %d"%[u.hp,maxi(0,u.hp-loss[id])] if loss[id] else "방어  ·  0"
		if shields[id]:
			label="실드 %d → %d"%[u.shieldHp,maxi(0,u.shieldHp-shields[id])]+("   "+label if loss[id] else "")
		ui.tag(h,g.board_pos(u)+Vector2(0,28),label,RED if loss[id] else BLUE)
	if s.phase=="escape" and g.dialog=="" and g.mode=="shield" and s.selected=="K":
		# Bruno guards the two adjacent map columns, even after rotating the camera.
		for dx in [-1,1]:
			var x:int=s.units.K.x+dx
			if x>=0 and x<g.yard.width:h.mark({"x":x,"y":s.units.K.y},BLUE)

func rescue(h,g,ui):
	var s:Dictionary=g.state
	var first:bool=s.phase=="clear"
	if first:arrival_time=-1.
	elif arrival_time<0:arrival_time=g.clock
	var safe:Vector2=g.board_pos(s.stretcher)
	var gate:Vector2=g.board_pos({"x":s.stretcher.x-1,"y":s.stretcher.y})
	var p:=gate.lerp(safe,.45 if first else lerpf(.45,1.,smoothstep(0.,.5,g.clock-arrival_time)))
	var risk:=MINT if first else RED
	h.ring(p,27.,risk)
	# A small cot with two rails, hand grips, a pillow and a medical cross.
	for dy in [-7,7]:h.edge(p+Vector2(-22,dy),p+Vector2(22,dy),h.TEXT,2.)
	h.panel(p.x-16,p.y-7,32,14,risk,PANEL)
	h.draw_circle(p+Vector2(-9,0),4.,h.TEXT)
	h.draw_rect(Rect2(p.x+1,p.y-1.5,10,3),risk)
	h.draw_rect(Rect2(p.x+4.5,p.y-5,3,10),risk)
	if g.busy or g.packet.menu.is_empty() or g.dialog!="":return
	ui.tag(h,p+Vector2(0,32),"들것" if first else "들것 노출",risk)
	var move:Dictionary=g.packet.menu.moves[0]
	var dest:Vector2=g.board_pos(move)
	var target:=BLUE if first else GOLD
	h.draw_colored_polygon(g.poly(move.x,move.y),Color(target,.21))
	h.mark(move,target)
	h.ring(dest,21.+sin(g.clock*5.)*4.,target)
	ui.arrow(h,g.board_pos(s.units.S),dest,target)
	# Keep the callout clear of the selectable tile and the stretcher.
	var aside:=Vector2(-91 if dest.x<p.x else 91,0)
	ui.tag(h,dest+aside,ui.cell(move)+("  이동" if first else "  엄호"),target,19)

func exits(h,g,ui):
	var s:Dictionary=g.state
	for tile in s.exits:
		h.draw_colored_polygon(g.poly(tile.x,tile.y),Color(MINT,.22))
	h.boundary(s.exits,MINT)
	# Two escape routes, with labels projected outside the board.
	for route in [{"x":0,"y":4,"dx":1,"dy":0,"label":"서쪽 집결"},{"x":3,"y":7,"dx":0,"dy":-1,"label":"남쪽 집결"}]:
		var edge:Vector2=g.board_pos(route)
		var inner:Vector2=g.board_pos({"x":route.x+route.dx,"y":route.y+route.dy})
		var dir:=inner.direction_to(edge)
		var end:=edge+dir*clampf(edge.distance_to(inner)*.7,29.,59.)
		ui.arrow(h,edge,end,MINT)
		ui.tag(h,end+Vector2(dir.x*43,dir.y*20),route.label,MINT)

func portrait(h,g,pilot:Dictionary,r:Rect2):
	var texture:Texture2D=g.story.talk._image(pilot.portrait)
	if texture:
		var size:=texture.get_size()
		h.draw_texture_rect_region(texture,r,Rect2(Vector2(.07,0)*size,Vector2(.86,.574)*size))

func card(h,g,id:String,x:int):
	var s:Dictionary=g.state
	var u:Dictionary=s.units[id]
	var pilot:Dictionary=g.story.pilots[id]
	var active:bool=s.selected==id and not u.acted
	var c:Color=GOLD if active else h.DIM if u.acted else BLUE
	var r:=Rect2(x,730,213,58)
	h.panel(x,730,213,58,c,Color("393023") if active else PANEL)
	portrait(h,g,pilot,Rect2(x+2,732,54,54))
	if u.acted:h.draw_rect(Rect2(x+2,732,54,54),Color("09192880"))
	h.text(x+63,750,80,pilot.name,c,18)
	if id in s.arrived:h.center(x+143,750,68,"집결",MINT,16)
	elif u.acted:h.center(x+143,750,68,"완료",h.DIM,16)
	else:h.center(x+143,750,68,pilot.role,h.TEXT,16)
	h.text(x+63,769,144,pilot.mech,h.DIM,15)
	h.bar(x+63,777,u,c,143.)
	if not u.acted and s.phase=="escape":h.hits["pick/"+id]=r

func hint(g)->String:
	var s:Dictionary=g.state
	if g.story.failed_save:return "저장 공간을 확인하세요"
	if g.status!="":return g.status
	if not g.story.hints:return ""
	if g.packet.menu.is_empty():return "전원 행동 완료   ·   사선을 확인하고 턴을 종료하세요"
	if not g.aim.is_empty():
		if g.mode=="shield":return "좌우 인접 아군 대신 피격   ·   사격 피해 2 감소" if s.selected=="K" else "방어   ·   사격 피해 1 감소"
		if g.aim.event.get("bonus",false):return "사선 절단 발동   ·   베기 피해 2 → 3"
		if g.aim.event.has("collision"):return "충돌 피해 +1   ·   방패 타격 피해 2 → 3"
		return "같은 적을 한 번 더 누르면 공격합니다"
	if g.mode=="attack":
		return "인접한 적을 눌러 조준" if g.packet.menu.attack.any(func(t):return t.has("event")) else "인접한 적이 없습니다   ·   취소 후 이동하세요"
	if s.pending!="":return "현재 칸을 다시 누르면 대기   ·   취소로 이동 복귀"
	if s.selected=="L":return "2칸 이상 이동하면 베기 피해가 3으로 증가합니다"
	if s.selected=="K":return "방패를 펼치면 좌우 한 칸의 아군을 대신 지킵니다"
	if s.turn==1:return "01은 이동과 방어만 가능합니다   ·   집결선으로 철수"
	if s.turn==s.turnLimit:return "마지막 턴   ·   전원 집결하거나 남은 적을 모두 격파하세요"
	return "먼저 도착한 기체도 집결선에서 아군을 엄호할 수 있습니다"

func actions(h,g):
	var s:Dictionary=g.state
	var menu:Dictionary=g.packet.menu
	h.panel(18,723,1404,72,h.LINE,PANEL)
	for i in CREW.size():
		if i==0 or s.phase=="escape":card(h,g,CREW[i],23+i*220)
	if s.phase!="escape":
		var first:bool=s.phase=="clear"
		h.text(268,767,970,"표시된 빈칸으로 두 걸음 옮겨 들것이 지나갈 자리를 만드세요." if first else "사선 위의 엄호 칸을 눌러 들것을 보호하세요.",h.TEXT,21)
		h.center(1008,767,185,"시간 제한 없음",BLUE,18)
		h.button("fire",1202,730,209,58,"D5  이동" if first else "G4  엄호",BLUE if first else GOLD,true)
		return
	if not g.aim.is_empty():
		var guard:bool=g.mode=="shield"
		h.button("fire",865,730,202,58,"방어 확정" if guard else "공격 확정",BLUE if guard else GOLD,true)
		h.button("back",1075,730,130,58,"취소")
	elif not menu.is_empty():
		if s.selected=="S":h.center(725,766,128,"무장 잠금",h.DIM,17)
		else:h.button("attack",725,730,128,58,"베기" if s.selected=="L" else "방패 타격",RED,g.mode=="attack")
		if menu.has("shield"):h.button("shield",861,730,148,58,"방패 전개" if s.selected=="K" else "방어",BLUE)
		h.button("wait",1017,730,86,58,"대기")
		if g.mode!="move" or s.pending!="":h.button("back",1111,730,108,58,"취소")
	h.button("end",1256,730,155,58,"턴 종료",MINT,true)
	var guide:=hint(g)
	if guide!="":
		var font_size:=clampi(int(480./maxi(1,guide.length())),16,19)
		var w:float=minf(514.,h.FONT.get_string_size(guide,HORIZONTAL_ALIGNMENT_LEFT,-1,font_size).x+38.)
		h.panel(725-w*.5,81,w,44,h.LINE,PANEL)
		h.center(725-w*.5,110,w,guide,GOLD,font_size)

func draw(h,g,ui):
	var s:Dictionary=g.state
	var free:bool=s.phase=="escape"
	var active:String=s.selected if s.selected in CREW else "S"
	var c:=RED if s.phase=="intercept" else MINT
	h.panel(18,15,435,69,h.LINE,PANEL)
	h.draw_rect(Rect2(18,15,4,69),c)
	h.text(35,43,250,s.title,h.TEXT,21)
	h.center(285,43,155,"%d / %d 턴"%[s.turn,s.turnLimit] if free else "구조 작전",GOLD,18)
	var objective:String="집결  %d / 3    ·    전원 집결 또는 적 전멸"%s.arrived.size() if free else s.goal
	h.text(35,70,403,objective,c,18)
	h.button("log",18,92,119,50,"대화 기록")
	h.button("info",144,92,176,50,g.story.pilots[active].trait+"  +",BLUE)
	if free:h.button("tips",331,92,122,50,"힌트 끄기" if g.story.hints else "힌트 켜기",BLUE)
	ui.controls(h,g)
	if g.busy:return
	if g.dialog=="":actions(h,g)
	elif g.dialog in ["pending","reset"]:ui.modal(h,g)
	else:modal(h,g,active)

func modal(h,g,id:String):
	var s:Dictionary=g.state
	h.hits.clear()
	h.draw_rect(Rect2(0,0,1440,810),Color("030b17b8"))
	if g.dialog=="info":
		var pilot:Dictionary=g.story.pilots[id]
		h.panel(349,249,742,312,h.LINE,PANEL)
		portrait(h,g,pilot,Rect2(370,273,125,125))
		h.text(520,307,550,"%s    /    %s    ·    %s"%[pilot.full,pilot.mech,pilot.role],h.TEXT,23)
		h.text(520,349,550,pilot.trait,BLUE,21)
		h.text(520,385,550,pilot.description,h.TEXT,17)
		h.center(365,445,710,BRIEF[id],GOLD,19)
		h.button("close",604,480,232,56,"닫기",MINT,true)
		return
	h.panel(423,270,594,276,h.LINE,PANEL)
	if g.dialog=="result":
		var win:bool=s.outcome=="win"
		var cause:String=s.reason
		if win:cause="세 기 모두 집결선 도착" if s.arrived.size()==CREW.size() else "적 전멸   ·   후송로 확보"
		h.center(435,325,570,"철수 성공" if win else "철수 실패",h.TEXT,28)
		h.center(435,366,570,cause,MINT if win else RED,19)
		h.button("continue" if win else "restart_story",464,407,244,56,"후송대 합류" if win else "전투 재시도",MINT,true)
		h.button("lobby",732,407,244,56,"타이틀로")
		h.button("log",464,476,512,50,"대화 기록")
		return
	var incoming:=0
	var absorbed:=0
	for shot in s.shots:
		if shot.targetId in CREW:
			incoming+=int(shot.damage)
			absorbed+=int(shot.shieldLoss)
	var sub:="적 사격으로 아군 HP %d 감소 예상"%incoming if incoming else "적 사격으로 인한 HP 감소 없음"
	if absorbed:sub+="   ·   실드 −%d"%absorbed
	h.center(435,325,570,"턴을 종료할까요?",h.TEXT,28)
	h.center(435,366,570,sub,RED if incoming else MINT,19)
	if not g.packet.menu.is_empty():h.center(430,404,580,"아직 행동할 수 있는 기체가 있습니다.",GOLD,18)
	h.button("close",464,435,244,61,"돌아가기")
	h.button("confirm",732,435,244,61,"턴 종료",MINT,true)
