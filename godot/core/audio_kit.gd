class_name AudioKit
extends Node
## 4e 音频框架：BGM/SFX 加载（可选文件）、音量/静音（接设置页）、前后台自动暂停。
## 音乐风格未定 → 不内置任何音频文件；路径存在即自动加载，缺失则静默（框架先行）。
## 预期素材：res://audio/bgm.{ogg,mp3,wav}、res://audio/sfx_{click,ach}.{ogg,wav}。

const BGM_PATHS := ["res://audio/bgm.ogg", "res://audio/bgm.mp3", "res://audio/bgm.wav"]
const SFX_PATHS := {
	"click": ["res://audio/sfx_click.ogg", "res://audio/sfx_click.wav"],
	"ach": ["res://audio/sfx_ach.ogg", "res://audio/sfx_ach.wav"],
}
const SFX_POOL := 2

static var inst: AudioKit = null

var _bgm: AudioStreamPlayer
var _sfx: Array = []
var _sfx_i := 0
var _paused_by_system := false
var _setup_done := false


## 挂到任意 Node 下（勿挂 Window：启动场景挂载期间 Window 忙，add_child 会被拒——4e 实测 ERR_BUSY）。
static func ensure(parent: Node) -> AudioKit:
	if inst == null or not is_instance_valid(inst):
		inst = AudioKit.new()
		inst.name = "AudioKit"
		parent.add_child(inst)
	return inst


static func refresh() -> void:
	if inst != null and is_instance_valid(inst):
		inst.apply_audio()


static func sfx(n: String) -> bool:
	return inst != null and is_instance_valid(inst) and inst.play_sfx(n)


func setup() -> void:
	if _setup_done:
		return
	_setup_done = true
	_bgm = AudioStreamPlayer.new()
	_bgm.name = "BGM"
	add_child(_bgm)
	for i in SFX_POOL:
		var p := AudioStreamPlayer.new()
		p.name = "SFX%d" % i
		add_child(p)
		_sfx.append(p)
	var bgm_stream := _load_any(BGM_PATHS)
	if bgm_stream != null:
		_bgm.stream = bgm_stream
		_set_loop(bgm_stream)
	apply_audio()
	if _bgm.stream != null and not _paused_by_system:
		_bgm.play()


func _ready() -> void:
	setup()


## 音量/静音应用到全部播放器（设置页音量滑杆与静音开关联动）。
func apply_audio() -> void:
	if not _setup_done:
		return
	var v: float = float(AppSettings.getv("volume"))
	var muted: bool = bool(AppSettings.getv("muted"))
	var db: float = -80.0
	if not muted and v > 0.001:
		db = linear_to_db(clampf(v, 0.001, 1.0))
	for p in [_bgm] + _sfx:
		if p != null:
			p.volume_db = db


func play_bgm() -> bool:
	if _bgm == null or _bgm.stream == null:
		return false
	if not _bgm.playing:
		_bgm.play()
	return true


func play_sfx(n: String) -> bool:
	if not SFX_PATHS.has(n):
		return false
	var s := _load_any(SFX_PATHS[n])
	if s == null or _sfx.is_empty():
		return false
	var p: AudioStreamPlayer = _sfx[_sfx_i]
	_sfx_i = (_sfx_i + 1) % _sfx.size()
	p.stream = s
	p.play()
	return true


static func _load_any(paths: Array) -> AudioStream:
	for path in paths:
		if ResourceLoader.exists(path):
			var s: Resource = load(path)
			if s is AudioStream:
				return s
	return null


static func _set_loop(s: AudioStream) -> void:
	# ogg/mp3/wav 均有 loop 属性（wav 用 loop_mode，这里仅对通用 loop 生效的流设置）
	if "loop" in s:
		s.set("loop", true)


func is_paused_by_system() -> bool:
	return _paused_by_system


func _notification(what: int) -> void:
	match what:
		NOTIFICATION_APPLICATION_PAUSED, NOTIFICATION_APPLICATION_FOCUS_OUT:
			_paused_by_system = true
			if _bgm != null and _bgm.playing:
				_bgm.stream_paused = true
		NOTIFICATION_APPLICATION_RESUMED, NOTIFICATION_APPLICATION_FOCUS_IN:
			_paused_by_system = false
			if _bgm != null and _bgm.stream != null and not bool(AppSettings.getv("muted")):
				_bgm.stream_paused = false
				if not _bgm.playing:
					_bgm.play()
