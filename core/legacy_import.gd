class_name LegacyImport
extends RefCounted
## 一次性迁移：把旧 WebView 版（6.x）localStorage 里的 xianxia-* 存档导入 Godot 存档。
## 规则：只在「当前没有 Godot 存档」时写入；parse 不过的绝不落盘；标记文件保证至多尝试一次。
## 旧 localStorage 本身不动（覆盖安装后仍在，作兜底）。

const MARKER := "user://legacy_import.done"
const TIMEOUT_MSEC := 12000


## 默认走插件信号；测试可注入同步 Callable，返回 {"xianxia-...": "<raw json>"} 载荷。
static func ensure(reader: Callable = Callable()) -> void:
	if FileAccess.file_exists(MARKER):
		return
	# 已有 Godot 存档：绝不覆盖，记标记后跳过。
	if not SaveData._read(SaveData.SAVE_KEY).is_empty():
		_mark()
		return
	var payload := ""
	if reader.is_valid():
		payload = str(reader.call())
	else:
		payload = await _read_plugin()
	_import(payload)
	_mark()


static func _read_plugin() -> String:
	if not Engine.has_singleton("FukongAI"):
		return ""
	var native: Object = Engine.get_singleton("FukongAI")
	var got := {"v": null}
	native.legacy_read.connect(func(j: String): got["v"] = j, CONNECT_ONE_SHOT)
	native.legacyRead()
	var start := Time.get_ticks_msec()
	while got["v"] == null and Time.get_ticks_msec() - start < TIMEOUT_MSEC:
		await Engine.get_main_loop().process_frame
	return "" if got["v"] == null else str(got["v"])


## 载荷 {key: rawJson} → 依次尝试主档/bak1/bak2，第一个能 parse 的写成当前存档。
static func _import(payload: String) -> bool:
	if payload.is_empty():
		return false
	var j := JSON.new()
	if j.parse(payload) != OK or typeof(j.data) != TYPE_DICTIONARY:
		return false
	var m: Dictionary = j.data
	for k in [SaveData.SAVE_KEY, SaveData.SAVE_KEY + ".bak1", SaveData.SAVE_KEY + ".bak2"]:
		var raw: Variant = m.get(k)
		if typeof(raw) != TYPE_STRING or String(raw).is_empty():
			continue
		if SaveData.parse(String(raw)) != null:
			return SaveData._write(SaveData.SAVE_KEY, String(raw))
	return false


static func _mark() -> void:
	var f := FileAccess.open(MARKER, FileAccess.WRITE)
	if f != null:
		f.store_string("")
		f.close()
