extends Control

# All coordinates share the tactical HUD's 1440 × 810 canvas.
func monitor_button()->Rect2:
	return Rect2(466,92,108,50) if host.story.running else Rect2(323,10,119,66)
const PANEL := Rect2(17,151,445,230)
const SAVE := Rect2(28,310,194,60)
const CLOSE := Rect2(230,310,220,60)
const MINT := Color("ebe7df")
const HEADER := "elapsed_ms,mode,target_fps,fps,p95_ms,draw_calls,triangles,gpu_mib,scale,eco"
var host
var enabled := false
var expanded := false
var target_fps := 0
var mode := ""
var previous_limit := 0
var background := false
var awake_until := 0
var started := 0
var sampled := 0
var last_tick := 0
var frames := PackedFloat32Array()
var history := PackedStringArray()
var fps := 0.0
var p95 := 0.0
var calls := 0
var triangles := 0
var gpu := ""
var scale_3d := 1.0
var feedback := ""
var feedback_until := 0

func setup(game):
	host = game
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	size = Vector2(1440,810)
	z_index = 100
	visible = false
	enabled = not host.review or "--monitor-test" in OS.get_cmdline_user_args()
	set_process(enabled)
	if not enabled:return
	previous_limit = Engine.max_fps
	started = Time.get_ticks_usec()
	reset_samples()
	interaction()

func _exit_tree():
	if enabled:Engine.max_fps = previous_limit

func reset_samples():
	sampled = Time.get_ticks_usec()
	last_tick = sampled
	frames.clear()

func interaction():
	if not enabled or background:return
	awake_until = Time.get_ticks_msec()+2200
	set_limit(60,"조작")

func _notification(what):
	if not enabled:return
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT:
		background = true
		set_limit(5,"백그라운드")
	elif what == NOTIFICATION_APPLICATION_FOCUS_IN:
		background = false
		reset_samples()
		interaction()

func set_limit(limit:int, label:String):
	if target_fps == limit and mode == label:return
	mode = label
	if target_fps != limit:
		target_fps = limit
		Engine.max_fps = limit
		reset_samples()
	queue_redraw()

func _process(_delta):
	if not enabled:return
	visible = not host.fighting and not host.story.fx.running and host.hud.visible and not host.hangar.visible and not host.story.report.visible and not host.story.talk.blocking and host.dialog == ""
	var now := Time.get_ticks_msec()
	if not background:
		if host.busy or host.fighting or not host.active.is_empty() or host.story.fx.running:
			awake_until = now+1200
			set_limit(60,"전투")
		elif now < awake_until or host.focus.distance_to(host.goal) > .04 or absf(host.distance-host.desired) > .04 or absf(host.angle-host.target_angle) > .002:
			set_limit(60,"조작")
		else:
			set_limit(30,"대기")
	var tick := Time.get_ticks_usec()
	frames.append((tick-last_tick)/1000.0)
	last_tick = tick
	if tick-sampled < 1000000:return
	fps = frames.size()*1000000.0/(tick-sampled)
	frames.sort()
	p95 = frames[ceili(frames.size()*.95)-1]
	calls = int(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME))
	triangles = int(Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME))
	var bytes := Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED)
	gpu = "%.1f"%(bytes/1048576.0) if bytes > 0 and not OS.has_feature("web") else ""
	scale_3d = get_viewport().scaling_3d_scale
	if history.size() >= 300:history.remove_at(0)
	history.append("%d,%s,%d,%.1f,%.2f,%d,%d,%s,%.2f,%d"%[int((tick-started)/1000.0),mode,target_fps,fps,p95,calls,triangles,gpu,scale_3d,int(host.yard.economy)])
	frames.clear()
	sampled = tick
	if now >= feedback_until:feedback = ""
	queue_redraw()

func tap(pos:Vector2)->bool:
	if not enabled or not visible:return false
	if monitor_button().has_point(pos):
		expanded = not expanded
	elif expanded and PANEL.has_point(pos):
		if SAVE.has_point(pos):save_log()
		if CLOSE.has_point(pos):expanded = false
	else:return false
	queue_redraw()
	return true

func save_log():
	var csv := HEADER+"\n"+"\n".join(history)+"\n"
	var path := "aegis-performance.csv"
	feedback_until = Time.get_ticks_msec()+3000
	if OS.has_feature("web"):
		JavaScriptBridge.download_buffer(csv.to_utf8_buffer(),path,"text/csv")
		feedback = "다운로드 요청"
	else:
		var file := FileAccess.open("user://"+path,FileAccess.WRITE)
		if file:
			file.store_string(csv)
			file.close()
			print(ProjectSettings.globalize_path("user://"+path))
		feedback = "저장 완료" if file else "저장 실패"

func button(rect:Rect2,label:String):
	var p:=rect.position
	var q:=rect.end
	draw_colored_polygon(PackedVector2Array([p+Vector2(9,0),Vector2(q.x,p.y),q-Vector2(9,0),Vector2(p.x,q.y)]),Color("252b32"))
	draw_string(host.hud.FONT,rect.position+Vector2(0,rect.size.y*.5+8),label,HORIZONTAL_ALIGNMENT_CENTER,rect.size.x,22,MINT)

func _draw():
	if not enabled:return
	button(monitor_button(),"성능")
	if not expanded:return
	draw_rect(PANEL,Color("111418fa"))
	draw_rect(PANEL,MINT,false,1)
	var rows := [
		"%s   %.1f / 목표 %d FPS"%[mode,fps,target_fps],
		"프레임 P95   %.1f ms    ·    배율 %d%%"%[p95,roundi(scale_3d*100)],
		"드로우 %d    ·    프리미티브 %d"%[calls,triangles],
		"GPU 메모리   "+(gpu+" MiB" if gpu else "측정 불가")]
	for i in rows.size():
		draw_string(host.hud.FONT,Vector2(32,184+i*36),rows[i],HORIZONTAL_ALIGNMENT_LEFT,417,22,Color.WHITE)
	button(SAVE,feedback if feedback else "CSV 저장")
	button(CLOSE,"닫기")
