extends RefCounted

const CLIP=preload("res://blade.wav")

static func play(sound)->AudioStreamPlayer:
	if sound.muted or DisplayServer.get_name()=="headless":return null
	# The whole 1.45 s attack is on one voice. Match the animation clock
	# exactly instead of the square-root pitch adjustment for one-shots.
	var voice:AudioStreamPlayer=sound.voices[sound.next]
	sound.next=(sound.next+1)%sound.voices.size()
	voice.stream=CLIP
	voice.volume_db=-5.
	voice.pitch_scale=sound.speed
	voice.play()
	return voice
