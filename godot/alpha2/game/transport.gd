extends RefCounted
# Single owner, one JSON request at a time. Only the transport knows the runtime.
var web:=OS.has_feature("web")
var worker:Dictionary={}
var thread:Thread
var browser

func start(node:String):
	if web:
		browser=JavaScriptBridge.get_interface("window")
	elif worker.is_empty():
		var script:=ProjectSettings.globalize_path("res://../runtime/rules.cjs")
		worker=OS.execute_with_pipe(node,[script],true)
		thread=Thread.new()

func exchange(raw:String)->String:
	var pipe:FileAccess=worker.stdio
	pipe.store_line(raw)
	pipe.flush()
	var data:=PackedByteArray()
	var length:=pipe.get_32()
	if length==0 or length>67108864:return ""
	while data.size()<length:
		var chunk:=pipe.get_buffer(length-data.size())
		if chunk.is_empty():return ""
		data.append_array(chunk)
	return data.get_string_from_utf8()

func send(tree:SceneTree,node:String,payload:String)->Dictionary:
	start(node)
	var response:=""
	if web:
		browser.sendOrder(payload)
		var deadline:=Time.get_ticks_msec()+30000
		while browser.battleResult=="":
			if Time.get_ticks_msec()>deadline:
				browser.cancelOrder()
				return {}
			await tree.process_frame
		response=browser.battleResult
		browser.battleResult=""
	else:
		if not worker.has("stdio"):return {}
		if thread.start(exchange.bind(payload))!=OK:return {}
		var deadline:=Time.get_ticks_msec()+30000
		while thread.is_alive():
			if Time.get_ticks_msec()>deadline:
				stop()
				return {}
			await tree.process_frame
		response=thread.wait_to_finish()
		if response.is_empty():stop()
	var data=JSON.parse_string(response)
	return data if data is Dictionary else {}

func stop():
	if worker.has("pid") and OS.is_process_running(worker.pid):OS.kill(worker.pid)
	if thread and thread.is_started():thread.wait_to_finish()
	worker.clear()
