extends RefCounted
class_name ComparisonBattleState

var spec: Dictionary
var cell: Vector2i
var target: Vector2i
var hp: int
var target_hp: int
var moved := false
var acted := false
var phase := "idle"
var resolved := false
var turn := 1
var history: Array = []

func _init(config: Dictionary = {}) -> void:
	if config.is_empty():
		config = JSON.parse_string(FileAccess.get_file_as_string("res://data/scenario.json"))
	spec = config
	reset()

func point(value: Array) -> Vector2i:
	return Vector2i(int(value[0]), int(value[1]))

func reset() -> void:
	cell = point(spec.start)
	target = point(spec.target)
	hp = int(spec.playerHp)
	target_hp = int(spec.targetHp)
	moved = false
	acted = false
	phase = "idle"
	resolved = false
	turn = 1
	history = []

func blocked(p: Vector2i) -> bool:
	if p.x < 0 or p.y < 0 or p.x >= int(spec.width) or p.y >= int(spec.height):
		return true
	if p == target:
		return true
	for obstacle in spec.obstacles:
		if p == point(obstacle):
			return true
	return false

func route(destination: Vector2i) -> Array[Vector2i]:
	if phase != "idle" or moved or acted or hp <= 0 or destination == cell or blocked(destination):
		return []
	var queue: Array[Vector2i] = [cell]
	var paths: Dictionary = {cell: [cell]}
	while not queue.is_empty():
		var p: Vector2i = queue.pop_front()
		if p == destination:
			var result: Array[Vector2i] = []
			result.assign(paths[p])
			return result
		if paths[p].size() - 1 >= int(spec.move):
			continue
		for step in [Vector2i.RIGHT, Vector2i.DOWN, Vector2i.LEFT, Vector2i.UP]:
			var next: Vector2i = p + step
			if not blocked(next) and not paths.has(next):
				paths[next] = paths[p] + [next]
				queue.append(next)
	return []

func reachable() -> Array[Vector2i]:
	var result: Array[Vector2i] = []
	for y in int(spec.height):
		for x in int(spec.width):
			var p := Vector2i(x, y)
			if not route(p).is_empty():
				result.append(p)
	return result

func can_attack() -> bool:
	return phase == "idle" and not acted and hp > 0 and target_hp > 0 and absi(target.x-cell.x) + absi(target.y-cell.y) <= int(spec.attackRange)

func begin_move(destination: Vector2i) -> Array[Vector2i]:
	var path := route(destination)
	if not path.is_empty():
		phase = "move"
	return path

func finish_move(destination: Vector2i) -> void:
	if phase != "move":
		return
	cell = destination
	moved = true
	phase = "idle"
	history.append({"event": "move", "cell": [cell.x, cell.y]})

func begin_attack() -> bool:
	if not can_attack():
		return false
	phase = "attack"
	resolved = false
	return true

func begin_hit() -> bool:
	if phase != "idle" or hp <= 0:
		return false
	phase = "hit"
	resolved = false
	return true

func resolve_contact() -> bool:
	if resolved or not phase in ["attack", "hit"]:
		return false
	resolved = true
	if phase == "attack":
		target_hp = maxi(0, target_hp - int(spec.damage))
	else:
		hp = maxi(0, hp - int(spec.incomingDamage))
	history.append({"event": phase, "hp": hp, "targetHp": target_hp})
	return true

func finish_action() -> void:
	if phase == "attack":
		acted = true
	phase = "idle"

func next_turn() -> void:
	if phase != "idle" or hp <= 0:
		return
	turn += 1
	moved = false
	acted = false

func snapshot() -> Dictionary:
	return {"cell": [cell.x, cell.y], "hp": hp, "targetHp": target_hp, "moved": moved, "acted": acted, "phase": phase, "turn": turn}
