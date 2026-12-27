extends "res://v5/audio.gd"

var bed:=AudioStreamPlayer.new()

func _ready():
	super()
	add_child(bed)
	for id in ["rain","sync","hailen","slam","punch"]:
		samples[id]=load("res://sfx/"+id+".wav")
	var bus:=AudioServer.bus_count
	AudioServer.add_bus()
	AudioServer.set_bus_name(bus,"AlphaEffects")
	var limiter:=AudioEffectHardLimiter.new()
	limiter.ceiling_db=-1.5
	AudioServer.add_bus_effect(bus,limiter)
	for player in voices:player.bus="AlphaEffects"
	bed.bus="AlphaEffects"

func stop_all():
	super()
	bed.stop()
	bed.stream_paused=false

func pause_all(active:bool):
	super(active)
	bed.stream_paused=active

func extra(id:String,level:float,pitch:=1.0):
	if muted or DisplayServer.get_name()=="headless":return
	if id in ["rain","hailen","sync"]:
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
