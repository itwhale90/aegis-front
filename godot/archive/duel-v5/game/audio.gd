extends Node
var voices:=[]
var samples:={}
var muted:=false
var speed:=1.0
var next:=0

func _ready():
	for id in ["pass","skid","crash"]:
		samples[id]=load("res://sfx/"+id+".wav")
	for i in 12:
		var v:=AudioStreamPlayer.new()
		add_child(v)
		voices.append(v)
	for index in 3:
		for kind in ["jet","weapon","impact"]:
			var key:String=kind+str(index)
			samples[key]=load("res://sfx/"+key+".wav")

func stop_all():
	for v in voices:
		v.stop()
		v.stream_paused=false

func pause_all(active:bool):
	for v in voices:v.stream_paused=active

func extra(id:String,level:float,pitch:=1.0):
	if muted or DisplayServer.get_name()=="headless":return
	var voice:AudioStreamPlayer=voices[next]
	next=(next+1)%voices.size()
	voice.stream=samples[id]
	voice.volume_db=level
	voice.pitch_scale=pitch*sqrt(speed)
	voice.play()

func cue(kind:String,h:Dictionary,variant:int,guard:bool):
	if muted or DisplayServer.get_name()=="headless":return
	var v:AudioStreamPlayer=voices[next]
	next=(next+1)%voices.size()
	var shield:=kind=="impact" and guard
	v.stream=samples[kind+str(2 if shield else variant)]
	v.pitch_scale=clampf((.92 if shield else 1.0)*h.pitch*sqrt(speed),.52,1.65)
	v.volume_db=-5.5 if h.power<.8 else -3.0
	v.play()
