class_name SectActions
extends RefCounted
## 2c.1: original v6.9.6 recruitment and promotion rules; no renderer/UI dependencies.
## Pass SectSim.rnd as random_source to share the simulation's RNG stream.
var S: Dictionary
var random_source: Callable

func _init(state: Dictionary, source: Callable) -> void:
	S = state
	random_source = source

func count_building(kind: String) -> int:
	var n := 0
	for b in S["buildings"]:
		if b["type"] == kind:
			n += 1
	return n

func capacity() -> int:
	var n: int = SectSim.SECT[int(S["level"])]["cap"]
	for b in S["buildings"]:
		if b["type"] == "dorm":
			n += 4 + 2 * (int(b["lvl"]) - 1)
	return n

func recruit_cost() -> int:
	return int(floor((20 + 5 * S["disciples"].size()) * (0.8 if count_building("shanmen") > 0 else 1.0) + 0.5))

func recruit() -> Dictionary:
	var cost := recruit_cost()
	if S["disciples"].size() >= capacity():
		return {"ok": false, "reason": "capacity"}
	if S["res"]["stone"] < cost:
		return {"ok": false, "reason": "resources"}
	S["res"]["stone"] -= cost
	var d := SaveData.make_disciple(random_source.call() * 10.0)
	# Original addDisciple leaves rank undefined, interpreted as 0 by rank|0.
	# SaveData.make_disciple defaults to 1 for legacy loading, not recruitment.
	d["rank"] = 0
	S["disciples"].append(d)
	return {"ok": true, "index": S["disciples"].size() - 1}

func seats() -> int:
	var n := count_building("cave")
	for d in S["disciples"]:
		if int(d["rank"]) == 3:
			n -= 1
	return n

func promotion(index: int) -> Dictionary:
	if index < 0 or index >= S["disciples"].size():
		return {}
	var d: Dictionary = S["disciples"][index]
	match int(d["rank"]):
		0: return {"cost": {"stone": 60}, "ok": true, "why": ""}
		1: return {"cost": {"stone": 200, "pill": 2}, "ok": d["realm"] >= 1 and count_building("chuangong") > 0, "why": "需筑基期" if d["realm"] < 1 else ("" if count_building("chuangong") > 0 else "需先建传功殿")}
		2: return {"cost": {"stone": 500, "pill": 6}, "ok": d["realm"] >= 2 and seats() > 0, "why": "需金丹期" if d["realm"] < 2 else ("" if seats() > 0 else "需空闲的真传洞府")}
	return {}

func promote(index: int) -> Dictionary:
	var p := promotion(index)
	if p.is_empty():
		return {"ok": false, "reason": "invalid"}
	if not p["ok"]:
		return {"ok": false, "reason": "requirements"}
	for k in p["cost"]:
		if S["res"].get(k, 0) < p["cost"][k]:
			return {"ok": false, "reason": "resources"}
	for k in p["cost"]:
		S["res"][k] -= p["cost"][k]
	var d: Dictionary = S["disciples"][index]
	d["rank"] += 1
	S["rep"] += [0, 3, 10, 30][int(d["rank"])]
	return {"ok": true}
