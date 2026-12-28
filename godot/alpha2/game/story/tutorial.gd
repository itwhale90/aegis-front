extends RefCounted
const BLUE=Color("81edfa")
const RED=Color("ff8176")
const MINT=Color("69f3cb")
const GOLD=Color("ff9944")

func danger(s)->bool:
	return s.shots.any(func(r):return r.targetId in ["C","G"])

func hint(g)->String:
	var s:Dictionary=g.state
	var rifle:bool=s.selected=="S"
	if not g.plan.is_empty():return "주황색 칸으로 이동한 뒤 공격합니다"
	if g.preview_locked:return "이동 확정 후 적을 선택하세요" if s.turn==1 else "이동 확정 후 사선을 확인하세요"
	if not g.aim.is_empty():
		if g.mode=="shield":return "엄폐 확정   ·   이번 턴 첫 피격 피해 2 감소"
		var e:Dictionary=g.aim.event
		var label:="사격 2" if rifle else "밀치기 2 + 잔해 충돌 1" if e.has("collision") else "밀치기 2"
		return label+"    ·    예상 체력 확인 후 공격 확정"
	if g.packet.menu.is_empty():return "두 기체 행동 완료   ·   턴 종료"
	var valid:bool=g.packet.menu.attack.any(func(a):return a.has("cmd"))
	if g.mode=="attack" and not valid:return "사거리 밖입니다   ·   취소 후 적에게 더 가까이 이동하세요"
	if valid:
		if rifle and s.turn>1:return "적을 선택해 사격하거나 엄폐로 피해를 줄이세요"
		return "조준할 적을 누르세요   ·   "+("직선 두 칸까지 사격" if rifle else "뒤에 잔해가 있으면 충돌 피해 +1")
	if s.turn==1:
		if s.units.e1.hp==0:return "다음 턴, 두 횡단보도에 시민이 진입합니다"
		return "금색 칸으로 이동하거나 적을 눌러 이동 공격" if rifle else "적 바로 왼쪽으로 이동해 잔해 쪽으로 밀어내세요"
	if danger(s):return "붉은 사선 위에 서서 시민을 보호하세요   ·   3턴까지 생존"
	return "횡단보도 엄호 중   ·   "+("엄폐로 사격을 막으세요" if rifle else "대기로 이 위치를 지키세요")

func board(h,g,ui,pred):
	var s:Dictionary=g.state
	for crossing in s.crossings:
		var pt:Vector2=g.board_pos(crossing)
		var unsafe:bool=pred.shots.any(func(r):return r.targetId==crossing.id)
		var color:=RED if unsafe else MINT
		h.mark(crossing,color)
		if s.turn>1:
			for j in 3:
				var pos:=pt+Vector2(fmod(g.clock*13.+j*18.,54.)-27.,j%2*6.-5.)
				h.draw_circle(pos+Vector2.UP*7.,4.,Color("142538"))
				h.draw_circle(pos+Vector2.UP*7.,3.,Color("ffdaa8"))
				h.edge(pos+Vector2.UP*3.,pos+Vector2.DOWN*4.,GOLD if j==1 else BLUE,5.)
				for side in [-1,1]:h.edge(pos+Vector2.DOWN*4.,pos+Vector2(side*(2.+sin(g.clock*8.)),9.),Color("273047"),2.)
		ui.tag(h,pt+Vector2(0,26),"횡단 예정" if s.turn==1 else "시민 위험" if unsafe else "안전",color)
	if g.preview_locked or not g.story.hints or g.dialog!="" or g.packet.menu.is_empty() or not g.aim.is_empty():return
	var rifle:bool=s.selected=="S"
	var dest:={"x":4,"y":4} if rifle else {"x":3,"y":2}
	if s.turn>1:dest={"x":6,"y":2} if rifle else {"x":2,"y":1}
	if s.turn==1 and s.units.e1.hp==0:return
	for opt in g.packet.menu.attack:
		if opt.has("cmd"):
			h.mark(opt,RED)
			h.ring(g.board_pos(opt),29.+sin(g.clock*5.)*3.,GOLD)
			return
	if g.mode!="move":return
	for m in g.packet.menu.moves:
		if m.x!=dest.x or m.y!=dest.y:continue
		h.mark(dest,GOLD)
		var q:Vector2=g.board_pos(dest)
		h.ring(q,19.+sin(g.clock*5.)*3.,GOLD)
		ui.tag(h,q+Vector2(78,1),ui.cell(dest)+" 이동",GOLD)

func bar(h,g):
	var s:Dictionary=g.state
	var rifle:bool=s.selected=="S"
	h.button("tips",331,92,122,50,"힌트 끄기" if g.story.hints else "힌트 켜기",BLUE)
	if danger(s) and g.aim.is_empty():h.center(389,765,316,"턴 종료 시 시민 피격",RED,19)
	if g.preview_locked:
		h.move_buttons(g)
	elif g.aim.is_empty():
		h.button("attack",725,730,128,58,"소총 사격" if rifle else "밀치기",RED,g.mode=="attack")
		if rifle:h.button("shield",861,730,148,58,"엄폐",BLUE)
		h.button("wait",1017,730,86,58,"대기")
		if g.mode!="move" or s.pending!="":h.button("back",1111,730,108,58,"취소")
	else:
		h.button("fire",865,730,202,58,"엄폐 확정" if g.mode=="shield" else ("공격 확정" if g.plan.is_empty() else "이동 공격"),GOLD,true)
		h.button("back",1075,730,130,58,"조준 취소")
