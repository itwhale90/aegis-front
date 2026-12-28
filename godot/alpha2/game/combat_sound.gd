extends RefCounted
# Timeline lives only for this playback. No timers survive an undo, skip or scene change.
const PRIORITY={"blast":5,"block":4,"bash":4,"beam":4,"sniper":4,"cannon":4,"pierce":3,"blades":3,"shield":3,"hit":2,"rifle":2,"support":1,"missile":2,"detonate":2,"boost":1,"brake":1,"charged":2}
const BANKS=["기존","A","B","C"]
var slot:=3
var bank:={}
var levels:Dictionary
var events:Array=[]
var cursor:=0
var trace:="--trace-sfx" in OS.get_cmdline_user_args()

func select(index:int):
	slot=index
	bank.clear()
	if slot==0:return
	var root:="res://sfx/combat/"
	var config=JSON.parse_string(FileAccess.get_file_as_string(root+"levels.json"))
	if not config is Dictionary or not config.has_all(PRIORITY.keys()):
		push_warning("Combat mix missing, using original sounds")
		select(0)
		return
	levels=config
	for key in PRIORITY:
		var path:String=root+BANKS[slot]+"/"+str(key)+".wav"
		if not ResourceLoader.exists(path):
			push_warning("Missing combat sample "+path)
			select(0)
			return
		var stream:=load(path) as AudioStreamWAV
		if not stream:
			select(0)
			return
		bank[key]=stream

func add(at:float,key:String,db:=0.,pitch:=1.):
	events.append([clampf(at,0.,.99),key,db,pitch])

func plan(d,frame:Dictionary,moving:bool):
	events.clear()
	cursor=0
	if not slot:return
	var e:Dictionary=frame.event
	var span:float=maxf(.01,d.clip_seconds)
	var contact:float=d.contact
	var weapon:String=d.style
	var at:float=d.beats[0] if not d.beats.is_empty() else contact
	if moving:
		add(.07,"boost")
		add(.78 if weapon=="move" else .88,"brake")
	elif weapon=="shield":add(.18,"shield")
	elif weapon=="beam":
		var charged:bool=frame.before.units[e.id].get("charged",false)
		add(at-.35/span,"charged" if charged else "boost",0. if charged else -5.)
		add(at,"beam",2. if charged else 0.)
	elif weapon=="melee":
		add(at-.25/span,"boost")
		add(at-.042/span,"blades")
		if d.pass_through:add(.73,"brake")
	elif weapon=="bash":
		add(.12,"boost")
		add(contact,"bash")
	elif weapon=="salvo":
		for i in range(0,d.beats.size(),2):
			add(d.beats[i],"missile",0. if i==0 else -2.,1.+.017*(i%5))
			add(contact+d.beats[i]-at,"detonate",3. if i==0 or i+2>=d.beats.size() else -2.,.93+.025*(i%5))
	elif weapon=="burst":
		for i in d.beats.size():
			add(d.beats[i],"rifle",0. if i==0 else -1.,1.+.018*((i*3)%5-2))
			if i>0 and i%2==0:add(d.beats[i]+.06,"hit",-4.,1.13)
	elif weapon in ["shot","sniper"]:add(at,"sniper" if weapon=="sniper" else "cannon")
	for helper in d.assists.values():add(helper.fire,"support")
	var heavy:=weapon in ["sniper","shot","beam","melee"]
	for change in frame.changes:
		var victim:String=change.id
		var tick:float=d.damage_clock.get(victim,contact)
		var blocked:bool=change.shield>change.left or frame.before.units[victim].guarding or ((e.has("protectedId") or e.get("parried",false)) and victim==e.get("targetId",""))
		if blocked:add(tick,"block")
		elif weapon!="salvo":add(tick,"pierce" if heavy else "hit")
		if change.after==0:add(tick+.12*(1.-tick),"blast")
	if not e.get("structures",[]).is_empty():
		if frame.changes.is_empty() and weapon!="salvo":add(contact,"pierce" if heavy else "hit")
		if e.structures.any(func(w):return w.after==0):add(contact,"blast",-2.)
	events.sort_custom(func(a,b):return a[0]<b[0])
	# One report for simultaneous victims. Preserve the leading edge of the next volley.
	var last:={}
	var compact:Array=[]
	for cue in events:
		if (cue[0]-last.get(cue[1],-10.))*span<.052:continue
		last[cue[1]]=cue[0]
		compact.append(cue)
	events=compact

func advance(sound,t:float):
	while cursor<events.size() and events[cursor][0]<=t:
		var cue:Array=events[cursor]
		cursor+=1
		if trace:print("SFX ",cue[1]," due=",cue[0]," actual=",t," slot=",slot)
		fire(sound,cue[1],cue[2],cue[3])

func fire(sound,key:String,delta:=0.,pitch:=1.):
	if sound.muted or not bank.has(key) or DisplayServer.get_name()=="headless":return
	var priority:int=PRIORITY[key]
	var chosen:AudioStreamPlayer
	var lowest:=100
	var count:=0
	var active:=0
	for voice in sound.voices:
		if not voice.playing:
			if lowest>0:
				chosen=voice
				lowest=0
			continue
		active+=1
		if voice.stream==bank[key]:count+=1
		var rank:int=voice.get_meta("sfx_rank",3)
		if rank<lowest:
			chosen=voice
			lowest=rank
	if count>=(3 if key=="detonate" else 2) or not chosen or lowest>priority or (active>=6 and priority<3):return
	chosen.stop()
	chosen.stream=bank[key]
	chosen.set_meta("sfx_rank",priority)
	chosen.volume_db=float(levels[key])+delta-minf(4.,active*.85)
	chosen.pitch_scale=pitch*sqrt(sound.speed)
	chosen.play()
	sound.furnace.duck(key)
