class_name GameUI
extends CanvasLayer
signal scene_requested(which: String)
signal changed
var runtime: GameRuntime
var commands: GameCommands
var root: Control
var sheet: PanelContainer
var content: VBoxContainer
var scroll: ScrollContainer
var title: Label
var status: Label
var overview: Label
var nav: GridContainer
var header: Label
var page := ""
var selected_region := 4
var selected_kind := "field"
var selected_island := 0
var selected_tile := Vector2i.ZERO
var selected_rotation := 0
var focused_building := -1
var selected_seed := -1.0
var selected_good := "herb"
var quantity := 10
var quote_label: Label
var team: Array = []
var clock := 0.0
var import_box: TextEdit
var confirmation: ConfirmationDialog
var pending: Callable
var is_map := false
var last_sect_event := -1
var contract_offers: Dictionary = {}
const PAGES := {"overview": "宗门", "build": "营造", "disciples": "弟子", "operations": "事务", "world": "九州", "missions": "任务", "market": "坊市", "events": "事件", "war": "战报", "expedition": "远征", "records": "典籍", "save": "存档"}
const RES := {"stone": "灵石", "wood": "灵木", "herb": "灵药", "pill": "灵丹", "qi": "灵气", "rep": "声望"}
func bind(value: GameRuntime) -> void:
	runtime = value
	commands = GameCommands.new(value)
	runtime.state_changed.connect(refresh_header)
func _ready() -> void:
	layer = 5
	root = Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var theme := Theme.new()
	theme.default_font = load("res://fonts/wenkai.ttf")
	theme.default_font_size = 22
	var normal := StyleBoxFlat.new()
	normal.bg_color = Color("253c43")
	normal.border_color = Color("53726e")
	normal.set_border_width_all(1)
	normal.set_corner_radius_all(8)
	normal.content_margin_left = 14
	normal.content_margin_right = 14
	normal.content_margin_top = 10
	normal.content_margin_bottom = 10
	theme.set_stylebox("normal", "Button", normal)
	var hover := normal.duplicate()
	hover.bg_color = Color("3b5959")
	theme.set_stylebox("hover", "Button", hover)
	theme.set_stylebox("pressed", "Button", hover)
	var disabled := normal.duplicate()
	disabled.bg_color = Color("242d30")
	theme.set_stylebox("disabled", "Button", disabled)
	theme.set_color("font_color", "Label", Color("e9e4d4"))
	theme.set_color("font_color", "Button", Color("e9e4d4"))
	root.theme = theme
	add_child(root)
	var top := PanelContainer.new()
	var top_style:=StyleBoxFlat.new()
	top_style.bg_color=Color("10232b")
	top.add_theme_stylebox_override("panel",top_style)
	root.add_child(top)
	top.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	var topbox := VBoxContainer.new()
	top.add_child(topbox)
	header = Label.new()
	header.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	header.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	topbox.add_child(header)
	var quick := HBoxContainer.new()
	topbox.add_child(quick)
	button(quick, "宗门 / 九州", func(): is_map = not is_map; scene_requested.emit("map" if is_map else "sect"), "scene_switch")
	button(quick, "菜单", func(): open_page("overview"), "menu_open")
	button(quick, "待办事件", func(): open_page("events"), "events_open")
	sheet = PanelContainer.new()
	root.add_child(sheet)
	sheet.anchor_right = 1
	sheet.anchor_bottom = 1
	sheet.offset_left = 14
	sheet.offset_top = 150
	sheet.offset_right = -14
	sheet.offset_bottom = -65
	var background := StyleBoxFlat.new()
	background.bg_color = Color(0.055, 0.095, 0.115, 0.97)
	background.border_color = Color("8a9878")
	background.set_border_width_all(1)
	background.set_corner_radius_all(12)
	background.content_margin_left = 16
	background.content_margin_right = 16
	background.content_margin_top = 12
	background.content_margin_bottom = 12
	sheet.add_theme_stylebox_override("panel", background)
	var stack := VBoxContainer.new()
	sheet.add_child(stack)
	var bar := HBoxContainer.new()
	stack.add_child(bar)
	title = Label.new()
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	bar.add_child(title)
	button(bar, "收起 ×", close, "sheet_close")
	nav = GridContainer.new()
	nav.columns = 4
	stack.add_child(nav)
	for key in PAGES:
		button(nav, PAGES[key], open_page.bind(key), "tab_" + key)
	scroll = ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	stack.add_child(scroll)
	content = VBoxContainer.new()
	content.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	content.add_theme_constant_override("separation", 12)
	scroll.add_child(content)
	status = Label.new()
	status.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	var status_style:=StyleBoxFlat.new()
	status_style.bg_color=Color(0.04,0.09,0.12,0.94)
	status_style.content_margin_left=10
	status_style.content_margin_right=10
	status_style.content_margin_top=6
	status.add_theme_stylebox_override("normal",status_style)
	root.add_child(status)
	status.anchor_top = 1
	status.anchor_bottom = 1
	status.anchor_right = 1
	status.offset_left = 16
	status.offset_right = -16
	status.offset_top = -60
	status.text = "点击菜单管理宗门；收起面板可拖动、缩放场景。"
	confirmation = ConfirmationDialog.new()
	confirmation.title = "请确认"
	confirmation.ok_button_text = "确认执行"
	confirmation.cancel_button_text = "取消"
	confirmation.confirmed.connect(func(): if pending.is_valid(): pending.call())
	root.add_child(confirmation)
	get_viewport().size_changed.connect(responsive)
	responsive()
	refresh_header()
	open_page("overview")
func button(parent: Node, text: String, callback: Callable, key := "") -> Button:
	var b := Button.new()
	b.text = text
	b.custom_minimum_size = Vector2(0, 52)
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	b.name = key if not key.is_empty() else "Action"
	parent.add_child(b)
	b.pressed.connect(callback)
	return b
func label(text: String) -> Label:
	var l := Label.new()
	l.text = text
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	content.add_child(l)
	return l
func heading(text: String) -> void:
	var l := label(text)
	l.add_theme_color_override("font_color", Color("d5c28c"))
	l.add_theme_font_size_override("font_size", 26)
func row() -> HBoxContainer:
	var h := HBoxContainer.new()
	content.add_child(h)
	return h
func action(text: String, id: String, p: Dictionary = {}, enabled := true, warning := "") -> Button:
	var b := button(content, text, func():
		if warning.is_empty(): execute(id, p)
		else:
			pending = execute.bind(id, p)
			confirmation.dialog_text = warning
			confirmation.popup_centered(Vector2i(520, 220))
	, "cmd_" + id)
	b.disabled = not enabled
	b.set_meta("command", id)
	b.set_meta("params", p)
	return b
func execute(id: String, p: Dictionary = {}) -> Dictionary:
	var result := commands.run(id, p)
	status.text = ("✓ " if result.get("ok", false) else "⚠ ") + str(result.get("txt", result.get("err", "操作完成")))
	status.add_theme_color_override("font_color", Color("abd7b4") if result.get("ok", false) else Color("edba8c"))
	if result.get("compensation",false):
		pending=execute.bind("diplomacy",{"kind":"peace","f":p["f"],"compensate":true})
		confirmation.dialog_text="对方占据优势，确认赔偿400灵石以停战10日？"
		confirmation.popup_centered(Vector2i(520,220))
	changed.emit()
	runtime.state_changed.emit()
	refresh_header()
	call_deferred("render")
	return result
func close() -> void:
	sheet.hide()
	page = ""
func open_page(key: String) -> void:
	page = key
	sheet.show()
	scroll.scroll_vertical = 0
	render()
func clear_content() -> void:
	for child in content.get_children():
		content.remove_child(child)
		child.queue_free()
func render() -> void:
	if page == "" or runtime == null: return
	clear_content()
	title.text = PAGES.get(page, page)
	match page:
		"overview": overview_page()
		"build": build_page()
		"disciples": disciples_page()
		"operations": operations_page()
		"world": world_page()
		"missions": missions_page()
		"market": market_page()
		"events": events_page()
		"war": war_page()
		"expedition": expedition_page()
		"records": records_page()
		"save": save_page()
func refresh_header() -> void:
	if runtime == null or not is_instance_valid(header): return
	var s := runtime.state
	header.text = "浮空仙门 · %d 阶 · 世界第 %d 日%s\n灵石 %d  灵木 %d  灵药 %d  灵丹 %d  灵气 %d · 声望 %d" % [s["level"], runtime.world.day(), " · 已暂停" if not runtime.running else "", s["res"]["stone"], s["res"]["wood"], s["res"]["herb"], s["res"]["pill"], s["res"]["qi"], s["rep"]]
func _process(delta: float) -> void:
	clock += delta
	if clock >= 1:
		clock = 0
		refresh_header()
		if not runtime.sim.event_payloads.is_empty():
			var uid:int=int(runtime.sim.event_payloads[0]["uid"])
			if uid!=last_sect_event and page!="save" and not confirmation.visible:
				last_sect_event=uid
				open_page("events")
		if page == "market": update_quote()
		if page == "overview" and is_instance_valid(overview): overview.text = overview_text()
func _unhandled_key_input(event: InputEvent) -> void:
	if event.is_action_pressed("ui_cancel"):
		if sheet.visible: close()
		else: open_page("overview")
		get_viewport().set_input_as_handled()
func cost_text(cost: Dictionary) -> String:
	var parts := []
	for k in cost: parts.append(RES.get(k, k) + " " + str(int(cost[k])))
	return "、".join(parts) if not parts.is_empty() else "无消耗"
func overview_text() -> String:
	var s := runtime.state
	return "宗门第 %d 日 · 弟子 %d / %d\n执役 %d · 修炼 %d · 建筑 %d\n天气 %s · 律令灵机 %d%%\n待办事件 %d · 外出任务 %d · 进行中战争 %d" % [s["day"], s["disciples"].size(), runtime.actions.capacity(), s["work"], s["cult"], s["buildings"].size(), {"clear":"晴","mist":"雾","rain":"雨","snow":"雪","storm":"雷暴"}.get(s["wx"],s["wx"]), s["edict"]["charge"], runtime.world.W["evq"].size(), runtime.world.W["missions"].size(), runtime.world.W["wars"].size()]
func overview_page() -> void:
	heading("云海之上 · 宗门总览")
	label("开宗指引：营造灵田、灵林与矿脉获取资源；招募弟子执役，建修炼台与炼丹炉培养门人。点场景中的建筑可管理，点灵光可拾取；九州事务在待办事件中处理。")
	overview = label(overview_text())
	var next: Variant = runtime.sim._nx()
	if next != null: action("宗门升阶 · 需声望 %d / %s" % [next["rep"], cost_text(next["cost"])], "level", {}, runtime.state["rep"] >= next["rep"] and runtime.sim.can_pay(next["cost"]))
	else: label("宗门已至最高阶")
	action("暂停 / 继续", "pause")
	for value in [1, 2, 4]: action("时间速度 ×" + str(value), "speed", {"value": value})
	for orb in runtime.sim.orb_payloads:action("拾取灵光 · 灵气 +%d" % [12+4*int(runtime.state["level"])],"orb",{"uid":orb["uid"]})
	action("举宗飞升 · 声望5000 / 灵丹300","ascend",{},not runtime.state["ascended"],"确认举宗飞升？消耗300灵丹，产出永久提高50%。")
	heading("峰脉拓展")
	for i in range(1, 5):
		var name: String = SectSim.load_data()["islands"][i]["name"]
		if runtime.state["owned"][i]: label(name + " · 已并入")
		else: action("购入" + name + " · 灵石 %d / 声望 %d" % [[0,600,1500,3500,8000][i], [0,150,600,1600,3500][i]], "island", {"index": i})
func choose(parent: Node, items: Array, selected: int, callback: Callable, key: String) -> OptionButton:
	var field := OptionButton.new()
	field.name = key
	field.custom_minimum_size.y = 54
	field.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	for item in items: field.add_item(str(item))
	if not items.is_empty(): field.select(clampi(selected, 0, items.size() - 1))
	field.item_selected.connect(callback)
	parent.add_child(field)
	return field
func build_page() -> void:
	var s := runtime.state
	var focused:=runtime.actions.find_building(focused_building)
	if not focused.is_empty():
		heading("选中：#%d %s · %d级" % [focused["id"],runtime.sim.B[focused["type"]]["name"],focused["lvl"]])
		action("升级所选建筑 · "+cost_text(runtime.sim.up_cost(focused["type"],focused["lvl"])),"upgrade",{"id":focused["id"]},focused["lvl"]<5)
		if focused["type"]!="hall":action("拆除所选建筑","demolish",{"id":focused["id"]},true,"确认拆除选中的建筑？仅返还基础材料的一半。")
		if focused["type"]=="alchemy":button(content,"调整丹方",open_page.bind("operations"))
		if focused["type"]=="resonance":button(content,"调整律令",open_page.bind("operations"))
	heading("营造 · 选建筑与落点")
	var keys: Array = runtime.sim.B.keys()
	var names := []
	for key in keys:
		var d: Dictionary = runtime.sim.B[key]
		names.append(d["name"] + " · " + str(int(d["lvl"])) + "阶 · " + cost_text(d.get("cost", {})))
	choose(content, names, keys.find(selected_kind), func(i): selected_kind = keys[i]; render(), "building_kind")
	var islands: Array = SectSim.load_data()["islands"]
	choose(content, islands.map(func(i): return i["name"]), selected_island, func(i): selected_island = i; render(), "building_island")
	label("落点 (%d, %d) · 占地 %d×%d。点击下方地格选择；建筑编号可在清单中管理。" % [selected_tile.x, selected_tile.y, runtime.sim.B[selected_kind]["s"], runtime.sim.B[selected_kind]["s"]])
	choose(content,["朝向：默认","朝向：右转90°","朝向：180°","朝向：左转90°"],selected_rotation,func(i):selected_rotation=i;render(),"building_rotation")
	action("在所选地格建造 · " + cost_text(runtime.sim.B[selected_kind].get("cost", {})), "place", {"kind": selected_kind, "x": selected_tile.x, "z": selected_tile.y, "rot":selected_rotation}, s["owned"][selected_island] and runtime.sim.B[selected_kind]["lvl"] <= s["level"])
	var gridscroll := ScrollContainer.new()
	gridscroll.custom_minimum_size.y = 300
	content.add_child(gridscroll)
	var grid := GridContainer.new()
	gridscroll.add_child(grid)
	var tiles: Array = runtime.sim.isl_tiles[selected_island]
	var xmin := 999
	var xmax := -999
	var zmin := 999
	var zmax := -999
	for pos in tiles:
		xmin = mini(xmin, pos.x); xmax = maxi(xmax, pos.x)
		zmin = mini(zmin, pos.y); zmax = maxi(zmax, pos.y)
	grid.columns = xmax - xmin + 1
	for z in range(zmin, zmax + 1):
		for x in range(xmin, xmax + 1):
			var pos := Vector2i(x,z)
			var b := button(grid, "·", func(): select_build_tile(pos), "tile_%d_%d" % [x,z])
			b.custom_minimum_size = Vector2(48,48)
			b.disabled = not runtime.sim.tile_isl.has(pos) or runtime.sim.tile_isl[pos] != selected_island
			for building in s["buildings"]:
				var size: int = runtime.sim.B[building["type"]]["s"]
				if x >= building["x"] and x < building["x"] + size and z >= building["z"] and z < building["z"] + size: b.text = str(int(building["id"]))
			if pos == selected_tile: b.modulate = Color("d9c788")
	heading("已建建筑")
	for b in s["buildings"]:
		label("#%d %s · %d级 · (%d,%d)" % [b["id"],runtime.sim.B[b["type"]]["name"],b["lvl"],b["x"],b["z"]])
		action("升级 · " + cost_text(runtime.sim.up_cost(b["type"], b["lvl"])), "upgrade", {"id": b["id"]}, b["lvl"] < 5)
		if b["type"] != "hall": action("拆除 · 返还基础材料一半", "demolish", {"id": b["id"]}, true, "确认拆除此建筑？升级消耗不会返还。")
func disciples_page() -> void:
	heading("门人录")
	action("招募弟子 · 灵石 %d · 人数 %d/%d" % [runtime.actions.recruit_cost(),runtime.state["disciples"].size(),runtime.actions.capacity()], "recruit")
	for i in runtime.state["disciples"].size():
		var d: Dictionary = runtime.state["disciples"][i]
		var p := runtime.world.profile_view(d)
		heading(d["name"] + " · " + p["realm"] + " · " + ["杂役","外门","内门","真传"][clampi(int(d["rank"]),0,3)])
		label("修为 %.1f/%d · %s · 悟性 %d / 根骨 %d\n%s · %s · 志向：%s\n师承：%s" % [d["xp"],SectSim.XP_NEED[int(d["realm"])],"外出" if d.get("away",false) else ("闭关 %.0f 秒" % d["secl"] if d["secl"] > 0 else str(d["job"])),d["comp"],d["bone"],p["pers"],p["orig"],p["asp"],p["mentor"]])
		for b in p["bonds"]: label("与" + b["name"] + "：" + b["k"] + " · 情谊 " + str(int(b["v"])) + (" · 怨气 " + str(b["g"]) if b["g"] != null else ""))
		for h in p["hist"]: label("  " + h)
		var promotion := runtime.actions.promotion(i)
		if not promotion.is_empty(): action("晋升 · " + cost_text(promotion["cost"]) + " " + promotion["why"], "promote", {"index":i}, promotion["ok"] and runtime.sim.can_pay(promotion["cost"]))
		if d["rank"] >= 2:
			var islands: Array = SectSim.load_data()["islands"]
			choose(content, ["不任峰主"] + islands.map(func(isl):return isl["name"]), int(d["peak"])+1, func(j): execute("lord", {"index":i,"island":j-1}), "lord_"+str(i))
func operations_page() -> void:
	heading("宗门事务")
	choose(content,["基础炼丹","聚灵炼丹","凝元炼丹"],int(runtime.state["recipe"]),func(i):execute("recipe",{"index":i}),"recipe")
	var modes := ["growth","insight","ward"]
	choose(content,["生发律","问道律","镇域律"],modes.find(runtime.state["edict"]["mode"]),func(i):execute("edict",{"mode":modes[i]}),"edict")
	action("发动天衍共鸣 · 灵机 %d%%" % runtime.state["edict"]["charge"],"pulse",{},runtime.state["edict"]["charge"]>=100)
	action("举行门内大比", "competition",{},runtime.state["disciples"].size()>=2)
	heading("宗门探险 · 选择一至三名弟子")
	team_select()
	action("派出探险（60 秒）","explore",{"indices":team.duplicate()},runtime.state["exp"]==null and not team.is_empty())
	if runtime.state["exp"]!=null: label("探险剩余 %.0f 秒" % runtime.state["exp"]["t"])
	heading("功勋委托")
	var list := runtime.actions.commissions()
	if list.is_empty(): label("建造功勋堂后可接取委托。")
	for i in list.size():
		var c:Dictionary=list[i]
		action(c["name"]+" · 交付 "+RES.get(c["k"],c["k"])+str(c["a"])+" → "+cost_text(c["rew"])+(" · 已完成" if c["done"] else ""),"commission",{"index":i},not c["done"])
func team_select() -> void:
	team = team.filter(func(i): return i>=0 and i<runtime.state["disciples"].size() and not runtime.state["disciples"][i].get("away",false) and runtime.state["disciples"][i]["secl"]<=0)
	for i in runtime.state["disciples"].size():
		var d:Dictionary=runtime.state["disciples"][i]
		var b:=CheckButton.new()
		b.text=d["name"]+" · "+str(int(d["realm"]))+"境"
		b.custom_minimum_size.y=52
		b.button_pressed=i in team
		b.disabled=d.get("away",false) or d["secl"]>0
		content.add_child(b)
		b.toggled.connect(func(on):
			if on and not i in team: team.append(i)
			elif not on: team.erase(i)
			call_deferred("render"))
func region_picker() -> void:
	choose(content,runtime.world.defs["REG"].map(func(r):return r["name"]),selected_region,func(i):selected_region=i;render(),"region_picker")
func world_action(text:String,name:String,p:Dictionary,enabled:=true,warning:="") -> void:
	action(text,"world_act",{"name":name,"params":p},enabled,warning)
func world_page() -> void:
	var w:=runtime.world
	heading("九州 · 领地与外交")
	region_picker()
	var info:=w.region_info(selected_region)
	label(info["name"]+" · "+info["ownName"]+"\n繁荣 %d · %s · 战局 %.1f" % [info["pros"],"战火中" if info["war"] else "安宁",info["score"]])
	world_action("占领无主之地","region.occupy",{"r":selected_region},info["canOccupy"])
	action("发动攻城 · 80 灵石","siege",{"r":selected_region},info["canSiege"])
	world_action("建立分舵 · 800 灵石","branch.build",{"r":selected_region},info["canBuild"])
	if info["branch"]!=null:
		label("分舵 %d 级 · 累计收益 %d" % [info["branch"]["lvl"],info["branch"].get("earn",0)])
		world_action("升级分舵 · %d 灵石" % info["upCost"],"branch.upgrade",{"r":selected_region},info["upCost"]>0)
	var x:=w.ensure()
	action("领地保护："+("开启" if x["protect"] else "关闭"),"protect",{"value":not x["protect"]},true,"切换领地保护？关闭后战败可能失地、分舵受损。")
	heading("八方势力")
	for i in w.W["fac"].size():
		var f:Dictionary=w.W["fac"][i]
		heading(w.fname(i)+(" · 已覆灭" if not f["alive"] else ""))
		label("好感 %.0f · 实力 %.0f · 财富 %.0f\n%s" % [w.relation(i,"P"),f["pow"],f["wealth"],"交战中" if not w.war_of("P",i).is_empty() else ("盟友" if not w.treaty("ally","P",i).is_empty() else "未结盟")])
		action("赠礼 · %d 灵石" % [150+runtime.state["level"]*50],"diplomacy",{"kind":"gift","f":i},f["alive"] and w.war_of("P",i).is_empty())
		action("缔结盟约 · 好感≥50","diplomacy",{"kind":"ally","f":i},f["alive"] and w.relation(i,"P")>=50 and w.war_of("P",i).is_empty() and w.treaty("ally","P",i).is_empty())
		action("宣战","diplomacy",{"kind":"war","f":i},w.allowed("faction.declare_war",{"a":"P","b":i}),"确认向"+w.fname(i)+"宣战？无故攻伐可能增加恶业。")
		action("议和 · 停战十日","diplomacy",{"kind":"peace","f":i},not w.war_of("P",i).is_empty())
		action("索要朝贡 · 需1.5倍战力","diplomacy",{"kind":"demand","f":i},f["alive"] and w.player_power()>=f["pow"]*1.5)
		action("进献朝贡 · 每3日80灵石","diplomacy",{"kind":"offer","f":i},f["alive"],"确认向该势力称臣纳贡12日？")
		action("邀约大比 · 100灵石","diplomacy",{"kind":"duel","f":i},f["alive"] and w.war_of("P",i).is_empty())
		button(content,"商议供货契约",func():preview_contract(i),"contract_offer_"+str(i)).disabled=not f["alive"] or not w.war_of("P",i).is_empty() or w.relation(i,"P")<0
		world_action("解除同盟","faction.break_alliance",{"a":"P","b":i},not w.treaty("ally","P",i).is_empty(),"确认撕毁盟约？")
		world_action("令其称臣","faction.vassal",{"f":i},w.allowed("faction.vassal",{"f":i}))
		button(content,"出使 / 支援 / 跑商 → "+w.fname(i),func():selected_region=int(w.defs["FAC"][i]["home"]);open_page("missions"))
func missions_page() -> void:
	var w:=runtime.world
	heading("派遣弟子")
	region_picker()
	var ds:Array=runtime.state["disciples"]
	var names:=[]
	var selected:=0
	for i in ds.size():
		names.append(ds[i]["name"]+(" · 外出" if ds[i].get("away",false) else (" · 闭关" if ds[i]["secl"]>0 else "")))
		if ds[i]["seed"]==selected_seed: selected=i
	if not ds.is_empty():
		selected_seed=ds[selected]["seed"]
		choose(content,names,selected,func(i):selected_seed=ds[i]["seed"];render(),"mission_disciple")
	goods_picker()
	for kind in ["trade","train","explore","garrison","envoy","hostage","support"]:
		var why:=w.can_kind(kind,selected_region)
		var options:Dictionary={"seed":selected_seed,"good":selected_good,"qty":quantity}
		action(w.defs["MKIND"].get(kind,{"n":"支援盟友"})["n"]+(" · "+why if not why.is_empty() else ""),"dispatch",{"kind":kind,"r":selected_region,"options":options},why.is_empty() and not ds.is_empty())
	heading("正在执行")
	for m in w.W["missions"].duplicate():
		label(m["dn"]+" · "+w.defs["MKIND"].get(m["k"],{"n":"支援盟友"})["n"]+" → "+w.defs["REG"][int(m["r"])]["name"]+"\n"+{"go":"去程","stay":"执行中","back":"返程"}.get(m["ph"],"")+" %.0f%% · 收益 %.0f" % [m["p"]*100,m["earn"]])
		action("召回","recall",{"id":m["id"]},m["ph"]!="back")
func goods_picker() -> void:
	var keys:Array=runtime.world.defs["GOODS"].keys()
	choose(content,keys.map(func(g):return runtime.world.defs["GOODS"][g]["n"]),keys.find(selected_good),func(i):selected_good=keys[i];render(),"goods_picker")
	var spin:=SpinBox.new()
	spin.name="goods_quantity"
	spin.min_value=1;spin.max_value=999;spin.value=quantity;spin.step=1
	spin.custom_minimum_size.y=54
	spin.value_changed.connect(func(value):quantity=int(value);update_quote())
	content.add_child(spin)
func market_page() -> void:
	var w:=runtime.world
	heading("豫州坊市")
	goods_picker()
	quote_label=label("持有 %s %.0f · 买入 %d / 卖出 %d 灵石（当前数量 %d）" % [w.defs["GOODS"][selected_good]["n"],w.have(selected_good),w.quote(4,selected_good,quantity,false),w.quote(4,selected_good,quantity,true),quantity])
	button(content,"刷新报价",render)
	button(content,"买入",func():execute("trade",{"good":selected_good,"qty":quantity,"sell":false}),"trade_buy")
	button(content,"卖出",func():execute("trade",{"good":selected_good,"qty":quantity,"sell":true}),"trade_sell")
	heading("万宝拍卖")
	var c:Variant=w.W["auc"].get("cur")
	if c!=null:
		var item:=w.auction_item()
		label(item["n"]+" · "+item["d"]+"\n当前价 %.0f · 领先 %s" % [c["price"],"无人" if w.same(c["lead"],-1) else w.fname(c["lead"])])
		action("加价竞拍","bid")
		action("落槌结算","auction_close",{},true,"确认按当前竞价落槌？若你领先，将支付灵石。")
	else: label("下一场拍卖：世界第 %d 日" % w.W["auc"]["next"])
	heading("黑市 · 有被骗风险")
	region_picker()
	var offers:=w.black_offers(selected_region)
	for i in offers.size(): action(offers[i]["n"]+" · %d 灵石 · 风险 %.0f%% / 业力 %d" % [offers[i]["cost"],offers[i]["risk"]*100,offers[i]["karma"]],"black",{"r":selected_region,"index":i},true,"黑市交易可能被骗，并增加恶业。继续？")
	heading("供货契约")
	for c0 in w.W["contracts"].duplicate():
		label(w.fname(c0["f"])+" · 每 %d 日交 %s ×%d，收 %d 灵石 · 已履约 %d 次" % [c0["every"],w.defs["GOODS"][c0["good"]]["n"],c0["qty"],c0["pay"],c0["done"]])
		action("解除契约","break_contract",{"id":c0["id"]},true,"解约会损失关系与声望，确认？")
	label("供货提案可在商贾来访时签订。")
func events_page() -> void:
	var w:=runtime.world
	heading("宗门随机事件")
	for event in runtime.sim.event_payloads.duplicate():
		heading({"ausp":"天降祥瑞","beast":"灵兽潮","wander":"游方散修","realm":"秘境现世","merchant":"云游商人"}.get(event["id"],event["id"]))
		for c in commands.sect_event_choices(event):action(c["label"],"sect_event",{"uid":event["uid"],"mode":c["mode"]})
	heading("天机待办")
	if w.W["evq"].is_empty(): label("暂无待处理事件。时间推进时，九州局势会带来新的因果。")
	for ev in w.W["evq"].duplicate():
		heading(ev["t"]+" · 第 %d 日" % ev["d"])
		label(ev["txt"])
		if not w.bodies.has(int(ev["uid"])):
			w.bodies[int(ev["uid"])]=w.build_body(ev["id"],ev["data"])
			w.bodies[int(ev["uid"])]["txt"]=ev["txt"]
		var body:Dictionary=w.bodies[int(ev["uid"])]
		for i in body["ch"].size():
			var c:Dictionary=body["ch"][i]
			var enabled:=true
			if c.get("need") is Dictionary:
				for k in c["need"]:
					if runtime.state["res"].get(k,0)<c["need"][k]:enabled=false
			action(c["l"],"event",{"uid":ev["uid"],"choice":i},enabled)
	button(content,"刷新待办",render)
func war_page() -> void:
	var report:=runtime.world.war_report()
	heading("战争 · 当前与历史")
	for key in ["active","past"]:
		heading("进行中" if key=="active" else "历史归档")
		if report[key].is_empty():label("暂无战事")
		for w in report[key]:
			label(w["an"]+" ⚔ "+w["bn"]+"\n第 %d 日起 · 战局 %.1f · %s" % [w["since"],w["score"],w["why"]])
			label("趋势："+str(w["tr"]))
			for entry in w["lg"]:label("%d 日 · %s" % [entry["d"],entry["t"]])
func expedition_page() -> void:
	var w:=runtime.world
	var state:Variant=w.exp_state()
	heading("多层秘境远征")
	if state==null:
		label("路资 60 灵石，选择 1～3 名弟子。远征不同于宗门 60 秒探险。")
		team_select()
		var seeds:=[]
		for i in team:seeds.append(runtime.state["disciples"][i]["seed"])
		action("组队出发","exp_start",{"seeds":seeds},not seeds.is_empty() and seeds.size()<=3)
		action("困难模式："+("开" if w.ensure()["hard"] else "关"),"hard",{"value":not w.ensure()["hard"]},true,"困难模式中，远征败退可能有弟子陨落。确认切换？")
	else:
		label("第 %d / %d 层 · 体力 %d\n%s · %s\n收获：%s" % [state["floor"],state["max"],state["hp"],"、".join(state["party"]),state["enc"]["n"],cost_text(state["loot"])])
		for text in state["log"]:label(text)
		for mode in ["fight","wit","skip","retreat"]:
			var text:String={"fight":"力战 · 胜算 %d%%" % state["pFight"],"wit":"智取 · 胜算 %d%%" % state["pWit"],"skip":"绕行（守护者无法绕开）","retreat":"撤回并结算"}[mode]
			action(text,"exp_choose",{"mode":mode})
func records_page() -> void:
	var w:=runtime.world
	heading("九州天骄榜")
	var tour:=w.tour_state()
	label("第 %d 届 · 冠军次数 %d · 下届 %d 日\n%s" % [tour["n"],tour["champ"],tour["next"],tour["last"]])
	for entry in tour["rank"]:label("%d · %s · %s · 战力 %d" % [entry["i"],entry["n"],w.fname(entry["f"]),entry["p"]])
	heading("天道剧本")
	var sc:=w.script_state()
	label("暂无剧本在演" if sc["id"]=="" else sc["name"]+" · 第 %d 幕 · 下幕 %d 日" % [sc["stage"]+1,sc["next"]])
	label("已落幕："+"、".join(sc["done"]))
	heading("成就")
	for a in w.achievement_list():label(("✓ " if a["at"] else "○ ")+a["n"]+" · "+a["d"]+(" · 第 %d 日" % a["at"] if a["at"] else ""))
	heading("九州编年史")
	var entries:Array=w.W["chron"].duplicate()
	entries.reverse()
	for e in entries:label("%d 日 · %s" % [e["d"],e["t"]])
func save_page() -> void:
	heading("存档 · 本地保存与旧版 JSON 互通")
	label("每 30 秒自动保存；导入会替换当前进度。请先复制导出内容备份。此处不包含云端 AI 密钥。")
	action("立即保存","save")
	import_box=TextEdit.new()
	import_box.name="save_json"
	import_box.custom_minimum_size.y=320
	import_box.wrap_mode=TextEdit.LINE_WRAPPING_BOUNDARY
	content.add_child(import_box)
	button(content,"生成当前存档到文本框",func():import_box.text=runtime.export_game(),"export_json")
	button(content,"复制文本框",func():DisplayServer.clipboard_set(import_box.text);status.text="已复制存档，请妥善保管。","copy_json")
	button(content,"从剪贴板粘贴",func():import_box.text=DisplayServer.clipboard_get(),"paste_json")
	button(content,"导入文本框存档",func():
		var raw:=import_box.text
		pending=func():
			team.clear()
			execute("import",{"text":raw})
		confirmation.dialog_text="确认载入此存档并替换当前进度？请先导出备份。"
		confirmation.popup_centered(Vector2i(520,220))
	,"import_json")

func preview_contract(f:int)->void:
	var offer:=runtime.world.contract_offer(f)
	pending=execute.bind("contract",{"offer":offer})
	confirmation.dialog_text="每%d日交付%s×%d → %d灵石，为期%d日。违约会损失好感25、声望40。签订？" % [offer["every"],runtime.world.defs["GOODS"][offer["good"]]["n"],offer["qty"],offer["pay"],offer["days"]]
	confirmation.popup_centered(Vector2i(560,260))

func responsive()->void:
	var window:=get_tree().root
	var physical:Vector2i=window.size
	var landscape:=physical.x>physical.y
	var target:=Vector2i(1280,720) if landscape else Vector2i(720,1280)
	if window.content_scale_size!=target:window.set_deferred("content_scale_size",target)
	nav.columns=6 if landscape else 4
	sheet.offset_top=122 if landscape else 150

func select_build_tile(pos:Vector2i)->void:
	selected_tile=pos
	focused_building=-1
	for b in runtime.state["buildings"]:
		var size:int=runtime.sim.B[b["type"]]["s"]
		if pos.x>=b["x"] and pos.x<b["x"]+size and pos.y>=b["z"] and pos.y<b["z"]+size:
			focused_building=int(b["id"])
			break
	render()

func update_quote()->void:
	if page!="market" or not is_instance_valid(quote_label):return
	var w:=runtime.world
	quote_label.text="持有 %s %.0f · 买入 %d / 卖出 %d 灵石（当前数量 %d）" % [w.defs["GOODS"][selected_good]["n"],w.have(selected_good),w.quote(4,selected_good,quantity,false),w.quote(4,selected_good,quantity,true),quantity]
