extends RefCounted
var tutorial:=preload("res://story/tutorial.gd").new()
var sortie:=preload("res://story/sortie_hud.gd").new()
const GATE="ST-P00"
const LAST="ST-P02"
const MINT=Color("69f3cb")
const GOLD=Color("ffd169")
const BLUE=Color("78dfff")
const RED=Color("ff8176")
const PAPER=Color("f3f7ff")
const PANEL=Color("091928ee")

func tag(h,p:Vector2,label:String,c:Color,sz:=16):
	var w:float=h.FONT.get_string_size(label,HORIZONTAL_ALIGNMENT_LEFT,-1,sz).x+18.
	h.panel(p.x-w*.5,p.y-14,w,28,c,PANEL)
	h.center(p.x-w*.5,p.y+6,w,label,c,sz)

func cell(p)->String:
	return String.chr(65+int(p.x))+str(int(p.y)+1)

func arrow(h,a:Vector2,b:Vector2,c:Color):
	if a.distance_to(b)<12:return
	var d:=(b-a).normalized()
	b-=d*10.
	h.edge(a,b,c,2.)
	h.draw_colored_polygon(PackedVector2Array([b+d*4.,b-d*10.+d.orthogonal()*6.,b-d*10.-d.orthogonal()*6.]),c)

func forecast(g):
	if not g.aim.is_empty():return g.aim
	return g.state

func warning(g)->String:
	var s:Dictionary=g.state
	if s.scenario==GATE:return "사선이 열려 있습니다. 시민이 피격됩니다." if tutorial.danger(s) else ""
	for shot in s.shots:
		if s.cars.has(shot.targetId):
			return "피난차 %s 피격 예상    ·    사선을 막거나 사수를 격파하세요"%shot.targetId
	for id in s.stops:
		if s.stops[id].blockedBy in ["L","R"]:return "아군이 피난차 %s의 길을 막고 있습니다"%id
	return ""

func board(h,g):
	var s:Dictionary=g.state
	if s.scenario==sortie.ID:
		sortie.board(h,g,self)
		return
	var pred:Dictionary=forecast(g)
	var live:bool=not s.outcome and not g.busy
	for id in s.cars:
		var car:Dictionary=s.cars[id]
		if car.arrived or car.hp<=0:continue
		var p:Vector2=g.board_pos(car)
		var q:Vector2=g.board_pos(car.exit)
		if live and (s.scenario=="ST-P01" or id=="1"):
			h.mark(car.exit,MINT)
			tag(h,q+Vector2(0,-21),"승강장" if id=="A" else "대피로",MINT)
		if live:
			var stop:Dictionary=pred.stops[id]
			var z:Vector2=g.board_pos(stop)
			var prior:=p
			for i in range(int(car.index)+1,car.route.size()):
				var dest:Vector2=g.board_pos(car.route[i])
				h.draw_dashed_line(prior,dest,Color(MINT,.62),2.,7.,true,true)
				prior=dest
			var loss:=0
			for ray in pred.shots:
				if ray.targetId==id:loss+=int(ray.damage)
			if z.distance_to(p)>5 and not stop.arrived:
				h.ring(z,18.,RED if loss else MINT)
				if loss:tag(h,z+Vector2(0,-19),"%s  %d → %d"%[id,car.hp,maxi(0,car.hp-loss)],RED)
				elif pred.shots.any(func(shot):return shot.protectedId==id):tag(h,z+Vector2(40,-19),"%s  보호"%id,MINT)
		if not g.busy:
			h.panel(p.x-33,p.y-46,66,22,h.LINE)
			h.center(p.x-31,p.y-30,20,id,MINT,14)
			h.bar(p.x-9,p.y-38,car,MINT,37.)
	if not live:return
	if s.scenario==GATE:tutorial.board(h,g,self,pred)
	for e in s.wave:
		var v:Vector2=g.board_pos(e)
		if s.scenario==LAST:
			var end:Vector2=g.board_pos({"x":e.x,"y":4})
			h.draw_dashed_line(v,end,Color(GOLD,.75),2.,5.)
		h.draw_arc(v,12.,0.,TAU,5,Color(GOLD,.85),2.,true)
		var delta:Vector2i={"N":Vector2i.UP,"E":Vector2i.RIGHT,"S":Vector2i.DOWN,"W":Vector2i.LEFT}[e.facing]
		var facing:Vector2=v.direction_to(g.board_pos({"x":e.x+delta.x,"y":e.y+delta.y}))
		h.draw_colored_polygon(PackedVector2Array([v+facing*8.,v-facing*5.+facing.orthogonal()*4.,v-facing*5.-facing.orthogonal()*4.]),GOLD)
	for shot in pred.shots:
		var a:Vector2=g.board_pos(shot.from)
		var b:Vector2=g.board_pos(shot.to)
		if shot.targetId=="":
			h.draw_dashed_line(a,b,Color(RED,.43),1.6,6.,true,true)
			continue
		var c:=BLUE if shot.damage==0 else RED
		arrow(h,a,b,c)
		if shot.targetId in ["S","K"]:
			var u:Dictionary=s.units[shot.targetId]
			var label:="HP %d → %d"%[u.hp,maxi(0,u.hp-shot.damage)]
			if shot.shieldLoss:label="실드 %d → %d   HP %d"%[u.shieldHp,u.shieldHp-shot.shieldLoss,u.hp]
			elif not shot.damage:label="엄폐  ·  피해 0"
			tag(h,b+Vector2(86 if shot.targetId=="K" else -92,-5),label,c)
		if shot.targetId in ["R","L"]:
			var u:Dictionary=s.units[shot.targetId]
			if shot.protectedId!="":h.ring(b,33.,BLUE)
			var first:bool=true
			var total:=0
			for other in pred.shots:
				if other.targetId==shot.targetId:
					if other.id<shot.id:first=false
					total+=int(other.damage)
			if first:tag(h,b+Vector2(0,25),"차단  ·  0" if total==0 else "HP %d → %d"%[u.hp,maxi(0,u.hp-total)],c)
	if g.dialog!="" or g.packet.menu.is_empty():return
	var aim:Dictionary=g.aim
	if s.scenario==GATE:return
	if s.scenario==LAST and s.turn==2 and g.mode=="charge" and aim.has("x") and aim.x==5:
		var d:int=absi(aim.y-3)+1
		tag(h,g.board_pos({"x":6,"y":3})+Vector2(0,-16),"G4까지 %d칸 / 이동 5"%d,MINT if d<=5 else RED)
	if g.mode=="charge":
		var opening:="D1" if s.scenario==LAST else "F4"
		for m in g.packet.menu.charge:
			h.mark(m,GOLD)
			if aim.is_empty() and s.turn==1 and cell(m)==opening:
				var b:Vector2=g.board_pos(m)
				h.ring(b,21.+4.*sin(g.clock*5),GOLD)
				tag(h,b+Vector2(109 if s.scenario==LAST else -107,0),"‹  D1 정지" if s.scenario==LAST else "추천 정지점  ›",GOLD)
		if aim.is_empty() and s.turn==1:
			guideline(h,g,opening)
	if not aim.is_empty() and g.mode=="charge":
		arrow(h,g.board_pos(g.unit()),g.board_pos(aim),GOLD)
		h.mark(aim,GOLD)
		for hit in aim.changes:
			tag(h,g.board_pos(s.units[hit.id])+Vector2(42,2),"격파",GOLD,15)
	if g.mode=="move" and s.turn==1 and s.selected=="L" and s.pending=="" and s.units.e4.hp>0:
		var tile:={"x":3,"y":6}
		h.mark(tile,BLUE)
		tag(h,g.board_pos(tile)+Vector2(-54,13),"엄호",BLUE)

func guideline(h,g,opening:String):
	for m in g.packet.menu.charge:
		if cell(m)==opening:h.draw_dashed_line(g.board_pos(g.unit()),g.board_pos(m),GOLD,2.3,9.,true,true)

func tip(g)->String:
	var s:Dictionary=g.state
	var m:Dictionary=g.packet.menu
	if g.story.failed_save:return "저장 공간을 확인하세요"
	if g.status!="":return g.status
	if s.scenario==GATE:return tutorial.hint(g) if g.story.hints else ""
	if m.is_empty():return "모든 기사가 행동했습니다   ·   턴 종료로 피난차 이동"
	if not g.aim.is_empty():
		if g.mode=="shield":return "방패 전개   ·   이번 턴 사격 피해 −2"
		if g.mode=="charge":return "격파 %d기   /   %s 정지     ·     같은 칸을 다시 눌러 돌진"%[g.aim.changes.size(),cell(g.aim)]
		return "같은 적을 다시 눌러 공격"
	if g.mode=="charge":return "적을 관통한 뒤 멈출 금색 칸을 선택하세요" if m.charge.size() else "경로에 적과 빈 정지점이 필요합니다   ·   취소 후 이동"
	if g.mode=="attack":return "표시된 적을 눌러 조준" if m.attack.size() else "사거리 안에 적이 없습니다   ·   취소 후 이동"
	if s.scenario==LAST:
		if m.charge.size():return "관통 돌진으로 차선을 확보하세요   ·   황색 점선은 다음 증원"
		return {2:"증원과 같은 열로 이동해 남쪽으로 돌진하세요",3:"도로 위 적 세 기와 같은 줄로 이동하세요",4:"남은 수송차의 진로를 확보하세요"}.get(int(s.turn),"수송차 앞을 비워 주세요")
	if s.selected=="L" and s.turn==1 and s.units.e4.hp:
		if s.shots.any(func(r):return r.targetId=="L" and r.protectedId!=""):return "차량 엄호 중   ·   방패를 펼치면 받는 피해도 줄어듭니다"
		if s.pending=="":return "파란 칸으로 이동해 피난차를 노리는 사선을 막으세요"
	if s.selected=="R" and s.turn==2:
		if not m.attack.is_empty():return "사거리 안의 적을 두 번 눌러 쌍날 베기"
		return "적과 일직선으로 1~2칸 거리에 이동하세요   ·   쌍날 베기 준비"
	if s.pending!="":return "다른 칸을 눌러 재이동   ·   현재 칸을 다시 누르면 대기"
	if s.turn==1:return "파란 선 안에서 이동   ·   공격 전까지 취소 가능"
	if warning(g)=="":return "피난차가 모두 도착하면 적이 남아 있어도 승리합니다"
	return warning(g)

func controls(h,g):
	if g.web:
		h.button("zoom_in",574,15,72,57,"＋")
		h.button("zoom_out",651,15,72,57,"－")
	h.button("left",740,15,76,57,"좌회전")
	h.button("right",820,15,76,57,"우회전")
	h.button("camera",900,15,103,57,"전체 보기")
	h.button("mute",1007,15,83,57,"소리 끔" if g.sound.muted else "소리 켬")
	h.button("fx",1094,15,131,57,"핵심 연출" if g.cinematic else "간편 연출",BLUE)
	h.button("speed",1229,15,76,57,str(g.pace())+"×")
	h.button("reset",1309,15,113,57,"작전 메뉴")
	if g.busy:
		h.hits.clear()
		h.button("skip",1256,738,164,54,"건너뛰기",MINT)

func draw(h,g):
	var s:Dictionary=g.state
	if g.story.fx.running:
		g.story.fx.draw(h)
		h.button("skip",1260,738,160,52,"건너뛰기",MINT)
		return
	if s.scenario==sortie.ID:
		sortie.draw(h,g,self)
		return
	h.panel(18,15,302,69,h.LINE,PANEL)
	h.draw_rect(Rect2(18,15,4,69),MINT)
	h.text(35,43,270,s.title,PAPER,21)
	if s.scenario!=GATE:h.text(181,43,136,"전원 생존",GOLD,17)
	var done:int=s.cars.values().filter(func(c):return c.arrived).size()
	var gate:bool=s.scenario==GATE
	var progress:="횡단로 보호   ·   %d / 3 턴"%s.turn if gate else ("후속차 " if s.scenario==LAST else "피난차 ")+"도착  %d / %d       ·       %02d 턴"%[done,s.cars.size(),s.turn]
	h.text(35,70,280,progress,MINT,18)
	h.button("log",18,92,119,50,"대화 기록")
	h.button("info",144,92,176,50,"전열형   +" if s.selected=="S" else "기동형   +" if s.selected=="R" else "방어형   +",BLUE)
	controls(h,g)
	if g.busy:return
	if g.dialog!="":
		modal(h,g)
		return
	h.panel(18,723,1404,72,h.LINE,PANEL)
	var x:=27
	for id in ["R","L","S","K"]:
		if not s.units.has(id):continue
		var u:Dictionary=s.units[id]
		var c:Color=h.DIM if u.acted else GOLD if s.selected==id else BLUE
		h.panel(x,730,175,58,c,Color("353126") if s.selected==id else PANEL)
		h.hits["pick/"+id]=Rect2(x,730,175,58)
		var pilot:Dictionary=g.story.pilots[id]
		var r:=Rect2(x+3,731,54,54)
		if pilot.portrait=="":h.draw_texture_rect(h.faces[u.model],r,false)
		else:sortie.portrait(h,g,pilot,r)
		h.text(x+60,754,110,pilot.mech if gate else pilot.name,c,18)
		if u.acted:h.text(x+60,778,96,"행동 완료",c,14)
		else:h.bar(x+60,771,u,c,99)
		x+=184
	if gate:tutorial.bar(h,g)
	elif not g.aim.is_empty():
		h.button("fire",865,730,202,58,"방패 전개 확정" if g.mode=="shield" else "공격 확정",BLUE if g.mode=="shield" else GOLD,true)
		h.button("back",1075,730,130,58,"조준 취소")
	else:
		var lead:bool=s.selected=="R"
		h.button("attack",725,730,128,58,"쌍날 베기" if lead else "방패 타격",RED,g.mode=="attack")
		h.button("charge" if lead else "shield",861,730,148,58,"관통 돌진" if lead else "방패 전개",GOLD if lead else BLUE,g.mode in ["charge","shield"])
		h.button("wait",1017,730,86,58,"대기")
		if g.mode!="move" or s.pending!="":h.button("back",1111,730,108,58,"취소")
	var alert:=warning(g)
	if not gate and g.aim.is_empty():
		if alert!="" and alert.begins_with("아군"):h.center(388,767,330,"차량 대기   ·   이동 경로 점유",GOLD,18)
		elif alert!="":h.center(388,767,330,"턴 종료 시 피난차 피격",RED,18)
		elif not s.wave.is_empty():h.center(388,767,330,"◇ 다음 턴 증원 방향",GOLD,18)
	h.button("end",1256,730,155,58,"턴 종료",MINT,true)
	var hint:=tip(g)
	if hint!="":
		var w:float=h.FONT.get_string_size(hint,HORIZONTAL_ALIGNMENT_LEFT,-1,20).x+48
		h.panel(720-w*.5,662,w,46,h.LINE,PANEL)
		h.center(720-w*.5,692,w,hint,GOLD,20)

func modal(h,g):
	h.hits.clear()
	var s:Dictionary=g.state
	var dialog:String=g.dialog
	var victory:bool=s.outcome=="win"
	h.draw_rect(Rect2(0,0,1440,810),Color("030b17a2"))
	h.panel(423,270,594,276,h.LINE,PANEL)
	var title:="작전 메뉴"
	var sub:="%s    /    %d 턴"%[s.title,s.turn]
	if dialog=="info" and s.scenario==GATE:
		var rifle:bool=s.selected=="S"
		title="공국 병사   /   전열형   ·   이동 4" if rifle else "공국 기사   /   방어형   ·   이동 3"
		sub="직선 1~2칸 사격   ·   피해 2" if rifle else "인접 밀치기   ·   피해 2 + 잔해 충돌 1"
		h.center(430,405,580,"엄폐하면 첫 사격 피해를 2 줄입니다." if rifle else "실드 2가 먼저 소모됩니다. 사선을 막아 시민을 보호하세요.",GOLD,18)
		h.button("close",604,463,232,56,"닫기",MINT,true)
	elif dialog=="info":
		var r:bool=s.selected=="R"
		var pilot:Dictionary=g.story.pilots[s.selected]
		title="%s  ·  %s   /   %s   ·   이동 %d"%[pilot.name,pilot.mech,pilot.role,5 if r else 3]
		sub="쌍날 베기   ·   직선 1~2칸의 첫 적을 격파" if r else "방패 타격   ·   인접한 적 한 기 격파"
		h.center(430,398,580,"전용 돌진   ·   2~6칸 사이의 적을 뚫고 빈칸에 정지" if r else "방패 전개   ·   다음 적 사격을 한 발당 2씩 경감",GOLD,19)
		h.center(430,435,580,"봉쇄대는 차량 이동 후 사선의 첫 대상에게 사격합니다.",h.DIM,18)
		h.button("close",604,463,232,56,"닫기",MINT,true)
	elif dialog in ["reset","result"]:
		if dialog=="result":
			title="수도 방어전 승리" if victory else s.reason
			sub=("피난 차량 2 / 2 도착    ·    "+("전 차량 무피해" if g.story.slot.result.intact else "전원 구출")) if victory else "피난차와 호위 기사를 모두 지켜야 합니다."
		if dialog=="result" and not victory:
			for id in s.cars:
				if s.cars[id].hp==0:sub="피난차 %s 파괴   ·   붉은 사선을 막아 주세요."%id
			for id in ["R","L"]:
				if s.units.has(id) and s.units[id].hp==0:sub=("기사단장기" if id=="R" else "방패 기사")+" 전투 불능   ·   두 기사를 모두 지키세요."
		if dialog=="result" and s.scenario==GATE:
			title="남문 대피로 확보" if victory else s.reason
			sub="1차 대피 완료" if victory else "두 기체와 양쪽 횡단로의 시민을 모두 지키세요."
		elif dialog=="result" and s.scenario==LAST:
			title="임무 달성   ·   민간인 대피 완료" if victory else "후속차 손실" if s.units.R.hp else "기사단장 전투 불능"
			if not victory:sub="기사단장기와 후속 수송차 세 대를 모두 지켜야 합니다."
			if victory:sub="후속 수송차 3 / 3   ·   "+("전 차량 무피해" if g.story.slot.result.intact else "안전선 통과")
		h.button("continue" if victory else "restart_story",464,407,244,56,"계속" if victory else "전투 재시도",MINT,true)
		h.button("lobby",732,407,244,56,"타이틀로")
		if not s.outcome:h.button("close",464,476,512,50,"돌아가기")
		else:h.button("log",464,476,512,50,"대화 기록")
	elif dialog=="pending":
		title="이동을 마칠까요?"
		sub="지금 위치에서 대기하거나 이동을 취소할 수 있습니다."
		h.button("stay",464,422,244,61,"이 위치에서 대기",MINT,true)
		h.button("close",732,422,244,61,"돌아가기")
	else:
		title="턴을 종료할까요?"
		sub=warning(g)
		if sub=="":sub="아군 행동 후 적이 남쪽으로 사격합니다." if s.scenario==GATE else "피난차 이동 후 봉쇄대가 사격합니다."
		if not g.packet.menu.is_empty():h.center(430,404,580,"아직 행동할 수 있는 기사가 있습니다.",GOLD,18)
		h.button("close",464,435,244,61,"돌아가기")
		h.button("confirm",732,435,244,61,"턴 종료",MINT,true)
	h.center(435,325,570,title,PAPER,28)
	h.center(435,366,570,sub,RED if s.outcome=="lose" else MINT,19)
