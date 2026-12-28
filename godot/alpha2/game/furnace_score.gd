extends Node

# Stream one continuous score and reuse a single second player for accents.
# D, danger and offense are phase-aligned 32-bar renders at 120 BPM.
const DUCK={"rifle":1.5,"blades":2.5,"sniper":3.,"cannon":4.,"beam":4.,"charged":5.,"blast":4.,"bash":2.5,"block":2.5,"missile":1.5,"detonate":3.}
const LEVEL=-6.
var base:=AudioStreamPlayer.new()
var accent:=AudioStreamPlayer.new()
var active:=false
var layer:=""
var wanted:=""
var result:=""
var depth:=0.
var hold:=0.
var reduction:=0.
var gain:=0.
var blend:=0.
var paused:=false
var trace:="--trace-sfx" in OS.get_cmdline_user_args()

func _ready():
	for player in [base,accent]:
		add_child(player)
		player.bus="AlphaBackground"
		# Web's default sample mode decodes a whole loop into memory.
		player.playback_type=AudioServer.PLAYBACK_TYPE_STREAM
	set_process(false)

func _start(player:AudioStreamPlayer,id:String,looped:bool)->bool:
	var path:="res://sfx/furnace/"+id+".ogg"
	if not ResourceLoader.exists(path):return false
	var clip:=load(path) as AudioStreamOggVorbis
	if not clip:return false
	clip.loop=looped
	player.pitch_scale=1.
	player.stream=clip
	player.volume_db=-70. if looped else -7.
	# Sample the transport after loading and assigning the stream.
	var at:=base.get_playback_position()+AudioServer.get_time_since_last_mix() if looped and player==accent else 0.
	player.play(fposmod(at,clip.get_length()))
	if trace:print("SCORE ",id," at=",at)
	return true

func clear():
	set_process(false)
	active=false
	paused=false
	result=""
	wanted=""
	layer=""
	hold=0.
	reduction=0.
	depth=0.
	gain=0.
	blend=0.
	for player in [base,accent]:
		player.stop()
		player.stream_paused=false
		player.stream=null

func suspend(value:bool):
	paused=value
	for player in [base,accent]:
		if player.stream:player.stream_paused=value

func update_battle(state:Dictionary,launch:=false,sortie:=false):
	if launch:clear()
	if state.scenario!="frontier" or DisplayServer.get_name()=="headless":
		if active:clear()
		return
	if state.outcome:
		if active and result=="":
			result="victory" if state.outcome=="win" else "defeat"
			set_process(true)
		return
	if not active:
		if not _start(base,"D",true):return
		active=true
		set_process(true)
		if sortie and _start(accent,"sortie",false):layer="sortie"
	wanted=intensity(state)
	if wanted!=layer:set_process(true)

# Read only committed positions. A preview, relocation or undo must not
# switch the arrangement. Losses count against each team's starting HP.
func intensity(state:Dictionary)->String:
	var ours:=0.
	var theirs:=0.
	var allies:=0.
	var enemies:=0.
	var crossed:=false
	for u in state.units.values():
		if u.team=="ally":
			ours+=u.hp
			allies+=u.max
			if u.hp>0 and u.x>=14:crossed=true
		else:
			theirs+=u.hp
			enemies+=u.max
	if ours<=allies*.48:return "danger"
	if crossed or theirs<=enemies*.55:return "offense"
	return ""

func duck(key:String):
	if not active or not DUCK.has(key):return
	depth=maxf(depth if hold>0. else 0.,DUCK[key])
	hold=.20
	set_process(true)

func _process(dt:float):
	if paused:return
	if result!="":
		gain=move_toward(gain,0.,dt/.36)
		if gain<=0.:
			base.stop()
			base.stream=null
			accent.stop()
			active=false
			_start(accent,result,false)
			set_process(false)
			return
	else:
		gain=move_toward(gain,1.,dt/.68)
	hold=maxf(0.,hold-dt)
	var target:=depth if hold>0. else 0.
	reduction=move_toward(reduction,target,depth*dt/(.028 if target>reduction else .35))
	base.volume_db=LEVEL+linear_to_db(maxf(.001,gain))-reduction
	if layer=="sortie":
		if accent.playing:
			accent.volume_db=-7.-reduction
			return
		layer=""
		accent.stream=null
	if layer!=wanted and result=="":
		accent.pitch_scale=1.
		blend=move_toward(blend,0.,dt/.32)
		if blend<=0.:
			accent.stop()
			accent.stream=null
			layer=wanted
			if layer!="":
				if not _start(accent,layer,true):
					layer=""
					wanted=""
	elif layer!="":
		# Correct decoder startup latency only while fading in.
		if blend<1.:
			var lag:=wrapf(base.get_playback_position()-accent.get_playback_position(),-32.,32.)
			accent.pitch_scale=1.+clampf(lag*6.,-.15,.15) if absf(lag)>.005 else 1.
			blend=move_toward(blend,1.,dt/.95)
			if blend==1.:accent.pitch_scale=1.
	if layer!="":accent.volume_db=base.volume_db+linear_to_db(maxf(.001,blend))
	# Leave steady loops entirely to the mixer while the player plans.
	if gain==1. and result=="" and reduction==0. and hold==0. and layer==wanted and (layer=="" or blend==1.):
		set_process(false)
