extends RefCounted
# All entries are display cues. Only the supplied snapshots are authoritative.
var data:Dictionary
var move:Dictionary
var clock:=0.0
var freeze:=0.0
var hits:=0
var cues:={}
var done:=false
var carry:=0.0

func setup(result:Dictionary,action:Dictionary):
	data=result
	move=action
	seek(0)

func seek(t:float):
	clock=clampf(t,0,move.duration)
	done=clock>=move.duration
	freeze=0
	carry=0.0
	cues.clear()
	hits=0
	for i in move.hits.size():
		var h:Dictionary=move.hits[i]
		if clock>=h.time:hits+=1
		if clock>=h.time-.24:cues[i]=true
	if clock>=move.hits[0].time-.67:cues[-1]=true

func snapshot()->Dictionary:
	return data.after if hits==move.hits.size() else data.before

func advance(seconds:float)->Array:
	var emit:=[]
	if done:return emit
	seconds+=carry
	carry=0.0
	if freeze>0:
		var elapsed:=minf(freeze,seconds)
		freeze-=elapsed
		seconds-=elapsed
		if seconds<=0:return emit
	var previous:=clock
	clock+=seconds
	# Always show contact at least once, even if the frame crosses a marker.
	if hits<move.hits.size():
		var h:Dictionary=move.hits[hits]
		if not cues.has(-1) and clock>=move.hits[0].time-.67:
			cues[-1]=true
			emit.append(["jet",0])
		if not cues.has(hits) and clock>=h.time-.24:
			cues[hits]=true
			emit.append(["weapon",hits])
		if clock>=h.time:
			carry=clock-h.time
			clock=h.time
			freeze=h.stop
			emit.append(["impact",hits])
			hits+=1
	# Process landing after all earlier contacts. A long frame can cross
	# both the last strike and the landing; keep the entire remainder.
	elif move.motion=="air" and not data.guard:
		var landing:float=move.hits.back().time+move.landing
		if previous<landing and clock>=landing:
			carry=clock-landing
			clock=landing
			freeze=.086
	clock=minf(clock,move.duration)
	done=clock>=move.duration
	return emit
