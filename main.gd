extends Node
## 样机入口：宗门 <-> 大地图。命令行参数（-- 之后）：--scene=map  --stats

const SECT := preload("res://scenes/sect.gd")
const MAP := preload("res://scenes/map.gd")

var runtime: GameRuntime
var _cur: Node
var _hud: Hud
var _which := ""


func _ready() -> void:
	var args := OS.get_cmdline_user_args()
	runtime = GameRuntime.new()
	add_child(runtime)
	runtime.start()
	runtime.state_changed.connect(_refresh_info)
	_hud = Hud.new()
	add_child(_hud)
	_hud.switch_pressed.connect(func() -> void: go("map" if _which == "sect" else "sect"))
	go("map" if "--scene=map" in args else "sect")
	if "--stats" in args:
		_run_stats()


func go(which: String) -> void:
	if _cur:
		_cur.queue_free()
	_which = which
	var t0 := Time.get_ticks_msec()
	_cur = SECT.new() if which == "sect" else MAP.new()
	add_child(_cur)
	print("SCENE %s built_ms=%d" % [which, Time.get_ticks_msec() - t0])
	_refresh_info()


func _run_stats() -> void:
	for w in ["sect", "map"]:
		go(w)
		for i in 30:
			await get_tree().process_frame
		var vp := get_viewport()
		print("STATS scene=%s draw=%d shadow_draw=%d objects=%d prims=%d" % [w,
			vp.get_render_info(Viewport.RENDER_INFO_TYPE_VISIBLE, Viewport.RENDER_INFO_DRAW_CALLS_IN_FRAME),
			vp.get_render_info(Viewport.RENDER_INFO_TYPE_SHADOW, Viewport.RENDER_INFO_DRAW_CALLS_IN_FRAME),
			vp.get_render_info(Viewport.RENDER_INFO_TYPE_VISIBLE, Viewport.RENDER_INFO_OBJECTS_IN_FRAME),
			vp.get_render_info(Viewport.RENDER_INFO_TYPE_VISIBLE, Viewport.RENDER_INFO_PRIMITIVES_IN_FRAME)])
	print("STATS_DONE")
	get_tree().quit()

func _notification(what: int) -> void:
	if what in [NOTIFICATION_WM_CLOSE_REQUEST, NOTIFICATION_APPLICATION_PAUSED] and runtime != null:
		runtime.save_game()

func _refresh_info() -> void:
	if runtime == null or runtime.world == null or _hud == null: return
	if _which == "sect":
		_hud.show_info("浮空仙门 · 灵石 %d · 弟子 %d · 第 %d 日" % [runtime.state["res"]["stone"], runtime.state["disciples"].size(), runtime.world.day()], "大地图")
	else:
		_hud.show_info("九州 · 第 %d 日 · 战争 %d · 待办事件 %d" % [runtime.world.day(), runtime.world.W["wars"].size(), runtime.world.W["evq"].size()], "回宗门")
