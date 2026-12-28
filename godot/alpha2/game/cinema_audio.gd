extends "res://v5/audio.gd"

var bed:=AudioStreamPlayer.new()

var score:=AudioStreamPlayer.new()
var mix_levels:Dictionary={}
var theme:=""
var ramp:Tween

func _ready():
	super()
	add_child(bed)
	add_child(score)
	var catalog=JSON.parse_string(FileAccess.get_file_as_string("res://sfx/catalog.json"))
	for entry in catalog.items:
		mix_levels[entry.id]=float(entry.base)+float(entry.db)
	for id in ["rain","sync","hailen","slam","punch","boots","tune","cinders","salute","column","switch"]:
		samples[id]=load("res://sfx/"+id+".wav")
	var bus:=AudioServer.bus_count
	AudioServer.add_bus()
	AudioServer.set_bus_name(bus,"AlphaEffects")
	var limiter:=AudioEffectHardLimiter.new()
	limiter.ceiling_db=-1.5
	AudioServer.add_bus_effect(bus,limiter)
	for player in voices:player.bus="AlphaEffects"
	bed.bus="AlphaEffects"
	score.bus="AlphaEffects"

func stop_all():
	super()
	bed.stop()
	bed.stream_paused=false

func pause_all(active:bool):
	super(active)
	bed.stream_paused=active
	score.stream_paused=active

func extra(id:String,level:float,pitch:=1.0):
	if muted or DisplayServer.get_name()=="headless":return
	level=mix_levels.get(id,level)
	if id in ["rain","hailen","sync","boots","cinders","salute","column"]:
		bed.stream=samples[id]
		bed.volume_db=level
		bed.play()
		return
	var hit:=id.begins_with("impact") or id=="crash"
	super(id,level-2.5 if hit else level,pitch)
	if hit and level>=-14.:
		_weight(id=="crash" or id=="impact2" or pitch<.9,level)

func _weight(heavy:bool,level:float):
	super.extra("slam" if heavy else "punch",level-1.5,1./sqrt(speed))

func cue(kind:String,h:Dictionary,variant:int,guard:bool):
	super(kind,h,variant,guard)
	if kind=="impact":
		_weight(guard or h.power>=1. or variant==2,-8. if h.power<.8 else -5.)

func score_cue(id:String):
	if id==theme:return
	if ramp and ramp.is_valid():ramp.kill()
	theme=id
	score.stop()
	score.stream_paused=false
	if id=="" or muted or DisplayServer.get_name()=="headless":return
	var clip:=load("res://sfx/"+id+".wav") as AudioStreamWAV
	clip.loop_mode=AudioStreamWAV.LOOP_FORWARD
	clip.loop_begin=0
	clip.loop_end=roundi(clip.get_length()*clip.mix_rate)
	score.stream=clip
	score.volume_db=-60.
	score.play()
	ramp=create_tween()
	ramp.tween_property(score,"volume_db",float(mix_levels[id]),.72).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_OUT)
