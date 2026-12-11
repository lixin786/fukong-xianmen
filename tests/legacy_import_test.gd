extends SceneTree
## 阶段 4 旧档迁移测试：注入 6.9.6 形态载荷，验证导入、等级保留、bak 回退、
## 已有存档不覆盖、坏档不落盘、标记防重入。

const TMP := "user://legacy_test_dir"
var fails := 0
var passes := 0


func check(ok: bool, msg: String) -> void:
	if ok:
		passes += 1
		print("PASS ", msg)
	else:
		fails += 1
		print("FAIL ", msg)


func _init() -> void:
	call_deferred("_run")


func _run() -> void:
	# ---------- 场景 1：无存档 + 合法旧档 → 导入，建筑等级/弟子/天数保留 ----------
	_reset()
	var payload := JSON.stringify({
		SaveData.SAVE_KEY: JSON.stringify(_old_save()),
		"xianxia-style": "xieshi",
	})
	await LegacyImport.ensure(func(): return payload)
	var raw := SaveData._read(SaveData.SAVE_KEY)
	check(not raw.is_empty(), "import wrote save file")
	var loaded := SaveData.load_game()
	check(loaded["state"] != null, "load_game parses imported save")
	if loaded["state"] != null:
		var st: Dictionary = loaded["state"]
		check(st["buildings"].size() == 2, "buildings preserved (%d)" % st["buildings"].size())
		var lvls: Array = []
		for b in st["buildings"]:
			lvls.append(b["lvl"])
		check(3 in lvls and 2 in lvls, "building levels preserved (got %s)" % str(lvls))
		check(st["disciples"].size() == 1, "disciples preserved")
		check(int(st["day"]) == 12, "day preserved (got %d)" % int(st["day"]))
		check(st["res"]["stone"] == 111.0, "resources preserved")
	check(FileAccess.file_exists(LegacyImport.MARKER), "marker written")

	# ---------- 场景 5：标记存在 → reader 不再被调用 ----------
	var called := {"n": 0}
	await LegacyImport.ensure(func(): called["n"] += 1; return "{}")
	check(called["n"] == 0, "marker blocks re-run")

	# ---------- 场景 2：已有 Godot 存档 + 旧档载荷 → 不覆盖 ----------
	_reset()
	var mine := SaveData.new_state()
	mine["day"] = 99
	SaveData._write(SaveData.SAVE_KEY, JSON.stringify(SaveData.serialize(mine, "godot-2d")))
	var before := SaveData._read(SaveData.SAVE_KEY)
	await LegacyImport.ensure(func(): return JSON.stringify({SaveData.SAVE_KEY: JSON.stringify(_old_save())}))
	check(SaveData._read(SaveData.SAVE_KEY) == before, "existing save untouched")
	check(FileAccess.file_exists(LegacyImport.MARKER), "marker written when skipping")

	# ---------- 场景 3：坏档（parse 失败）→ 不落盘，但记标记 ----------
	_reset()
	await LegacyImport.ensure(func(): return JSON.stringify({SaveData.SAVE_KEY: "{not json"}))
	check(SaveData._read(SaveData.SAVE_KEY).is_empty(), "garbage not written")
	check(FileAccess.file_exists(LegacyImport.MARKER), "marker written after garbage")

	# ---------- 场景 4：主档坏、bak1 好 → 从 bak1 导入 ----------
	_reset()
	await LegacyImport.ensure(func(): return JSON.stringify({
		SaveData.SAVE_KEY: "corrupt",
		SaveData.SAVE_KEY + ".bak1": JSON.stringify(_old_save()),
	}))
	var st4 := SaveData.load_game()
	check(st4["state"] != null and int(st4["state"]["day"]) == 12, "imported from bak1 fallback")

	# ---------- 场景 6：空载荷 / 无插件路径 → 只记标记 ----------
	_reset()
	await LegacyImport.ensure()
	check(FileAccess.file_exists(LegacyImport.MARKER), "marker written with no plugin")
	check(SaveData._read(SaveData.SAVE_KEY).is_empty(), "no save created without payload")

	print("LEGACY_IMPORT_SUMMARY passed=%d failed=%d" % [passes, fails])
	if fails == 0:
		print("LEGACY_IMPORT_ALL_PASS")
	quit(0 if fails == 0 else 1)


func _old_save() -> Dictionary:
	return {
		"v": 4, "app": "6.9.6", "savedAt": 1700000000000,
		"res": {"stone": 111.0, "wood": 22.0, "pill": 3.0, "qi": 4.0, "herb": 5.0},
		"rep": 7.0, "level": 3, "day": 12, "t": 0.4,
		"owned": [true, true, false, false, false], "nextId": 9,
		"ascended": false, "evT": 60.0, "recipe": 1,
		"stats": {"built": 5, "break": 1, "fail": 2, "orb": 1, "exp": 1},
		"wx": "rain", "wxT": 2.5, "exp": null, "ach": {"first": 1},
		"edict": {"mode": "insight", "charge": 1.0, "buff": "", "buffT": 0.0, "pulses": 0},
		"sc": {},
		"buildings": [
			{"id": 1, "type": "hall", "x": 0, "z": 0, "lvl": 3, "rot": 0},
			{"id": 2, "type": "wood", "x": 2, "z": 1, "lvl": 2, "rot": 0},
		],
		"disciples": [
			{"realm": 1, "xp": 5.0, "seed": 0.314, "secl": 0.0, "rank": 1, "peak": -1},
		],
		"world": null,
	}


func _reset() -> void:
	DirAccess.make_dir_recursive_absolute(TMP)
	SaveData.dir = TMP
	for n in [SaveData.SAVE_KEY, SaveData.SAVE_KEY + ".bak1", SaveData.SAVE_KEY + ".bak2"]:
		var p := TMP.path_join(n + ".json")
		if FileAccess.file_exists(p):
			DirAccess.remove_absolute(p)
	if FileAccess.file_exists(LegacyImport.MARKER):
		DirAccess.remove_absolute(LegacyImport.MARKER)
