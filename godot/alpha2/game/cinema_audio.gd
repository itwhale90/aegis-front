extends "res://v5/audio.gd"

var combat:=preload("res://combat_sound.gd").new()
var furnace:=preload("res://furnace_score.gd").new()
var bed:=AudioStreamPlayer.new()

var score:=AudioStreamPlayer.new()
var mix_levels:Dictionary={}
var theme:=""
var ramp:Tween
var speech:=AudioStreamPlayer.new()
var voice_mix:Dictionary
var transcripts:={}
var background_bus:int
var speech_bus:int

func _channel(label:String)->int:
	var slot:=AudioServer.bus_count
	AudioServer.add_bus()
	AudioServer.set_bus_name(slot,label)
	AudioServer.set_bus_send(slot,"AlphaEffects")
	return slot

func _ready():
	super()
	var bank:=3
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--sfx="):bank=maxi(0,combat.BANKS.find(arg.trim_prefix("--sfx=")))
	combat.select(bank)
	add_child(bed)
	add_child(score)
	var catalog=JSON.parse_string(FileAccess.get_file_as_string("res://sfx/catalog.json"))
	for entry in catalog.items:
		mix_levels[entry.id]=float(entry.base)+float(entry.db)
	for id in ["rain","sync","hailen","slam","punch","boots","tune","cinders","salute","column","switch"]:
		samples[id]=load("res://sfx/"+id+".wav")
	for id in ["sonic_boom_1","impact_lightning_1","impact_seismic_1"]:
		samples["eteru_"+id]=load("res://sfx/eteru/"+id+".ogg")
	var bus:=AudioServer.bus_count
	AudioServer.add_bus()
	AudioServer.set_bus_name(bus,"AlphaEffects")
	var limiter:=AudioEffectHardLimiter.new()
	limiter.ceiling_db=-1.5
	AudioServer.add_bus_effect(bus,limiter)
	background_bus=_channel("AlphaBackground")
	add_child(furnace)
	speech_bus=_channel("AlphaSpeech")
	for player in voices:player.bus="AlphaBackground"
	bed.bus="AlphaBackground"
	score.bus="AlphaBackground"
	add_child(speech)
	speech.bus="AlphaSpeech"
	voice_mix=JSON.parse_string(FileAccess.get_file_as_string("res://sfx/voice.json"))
	for line in voice_mix.lines:transcripts[line.id]=line.text
	speech.finished.connect(_restore_background)

func speech_clip(id:String,words:String)->AudioStreamWAV:
	if muted or transcripts.get(id)!=words:return null
	var path:="res://sfx/"+id+".wav"
	return load(path) as AudioStreamWAV if ResourceLoader.exists(path) else null

func speak(id:String,clip:AudioStreamWAV):
	if muted or not clip or DisplayServer.get_name()=="headless":return
	if voice_mix.space:
		if id in ["01_lead","01_chorus"]:
			var plaza:=AudioEffectReverb.new()
			plaza.room_size=.78
			plaza.predelay_msec=55.
			plaza.wet=.19
			plaza.dry=1.
			AudioServer.add_bus_effect(speech_bus,plaza)
		else:
			var high:=AudioEffectHighPassFilter.new()
			high.cutoff_hz=180.
			var low:=AudioEffectLowPassFilter.new()
			low.cutoff_hz=4300.
			AudioServer.add_bus_effect(speech_bus,high)
			AudioServer.add_bus_effect(speech_bus,low)
	AudioServer.set_bus_volume_db(background_bus,-8.)
	speech.stream=clip
	speech.volume_db=-3.+float(voice_mix.crowdDb if id=="01_chorus" else voice_mix.voiceDb)
	speech.play()

func _restore_background():
	AudioServer.set_bus_volume_db(background_bus,0.)

func stop_speech():
	speech.stop()
	speech.stream_paused=false
	_restore_background()
	while AudioServer.get_bus_effect_count(speech_bus)>0:
		AudioServer.remove_bus_effect(speech_bus,0)

func finish_action():
	# Let only short combat reports decay between orders. Always stop on scene changes.
	var tails:=combat.bank.values()
	for v in voices:
		if not tails.has(v.stream):v.stop()
	stop_speech()
	bed.stop()
	bed.stream_paused=false

func stop_all():
	super()
	stop_speech()
	if muted:
		score_cue("")
		furnace.clear()
	bed.stop()
	bed.stream_paused=false

func pause_all(active:bool):
	super(active)
	furnace.suspend(active)
	speech.stream_paused=active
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
	var hit:=id.begins_with("impact") or id.begins_with("eteru_impact") or id=="crash"
	super(id,level-2.5 if hit else level,pitch)
	if hit and level>=-14.:
		_weight(id=="crash" or id=="impact2" or pitch<.9,level)

func _weight(heavy:bool,level:float):
	super.extra("slam" if heavy else "punch",level-1.5,1./sqrt(speed))

func cue(kind:String,h:Dictionary,variant:int,guard:bool):
	super(kind,h,variant,guard)
	if kind=="impact":
		furnace.duck("block" if guard else "blades")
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
