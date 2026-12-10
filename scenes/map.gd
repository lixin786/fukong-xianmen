extends Node3D
## 九州大地图（静态样机）：程序生成地形（一个网格）、地标合批、军队与旗帜用 MultiMesh。

const SIZE := 220.0
const N := 110
const CENTERS := [Vector2(0, 0), Vector2(-70, -60), Vector2(10, -80), Vector2(75, -55), Vector2(-85, 10),
	Vector2(80, 15), Vector2(-60, 75), Vector2(5, 85), Vector2(70, 78)]
const TINTS := [Color(0.95, 0.8, 0.4), Color(0.8, 0.3, 0.3), Color(0.9, 0.55, 0.25), Color(0.95, 0.85, 0.3),
	Color(0.55, 0.7, 0.4), Color(0.4, 0.6, 0.85), Color(0.5, 0.75, 0.55), Color(0.75, 0.5, 0.8), Color(0.6, 0.2, 0.25)]
const LEADERS := ["", "leader_dazhou", "leader_fenxiang", "leader_jinlian", "leader_sanxiu",
	"leader_tianjian", "leader_wanshou", "leader_xuannv", "leader_xuesha"]
const RIVER := [Vector2(-120, -25), Vector2(-55, -28), Vector2(-22, 12), Vector2(30, 6), Vector2(58, 40), Vector2(120, 52)]


func _ready() -> void:
	Look.setup(self, Color(0.55, 0.72, 0.9), 0.00025, 200.0)
	for ch in get_children():
		if ch is WorldEnvironment:
			var env: Environment = ch.environment
			env.ambient_light_energy = 0.42
			env.tonemap_mode = Environment.TONE_MAPPER_AGX
			env.adjustment_enabled = true
			env.adjustment_saturation = 1.15
		elif ch is DirectionalLight3D:
			ch.light_energy = 1.4
			ch.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
			ch.shadow_blur = 0.6
	add_child(_terrain())
	add_child(_landmarks())
	_armies()
	_clouds()
	_labels()
	var cam := Orbit.new()
	cam.pan_mode = true
	cam.pitch = -58.0
	cam.yaw = 0.0
	cam.dist = 170.0
	cam.min_d = 60.0
	cam.max_d = 240.0
	add_child(cam)


func _hash(ix: int, iz: int) -> float:
	var h := ix * 374761393 + iz * 668265263
	h = (h ^ (h >> 13)) * 1274126177
	h = h ^ (h >> 16)
	return float(h & 0xffff) / 65535.0


func _noise(x: float, z: float) -> float:
	var ix := floori(x)
	var iz := floori(z)
	var fx := x - ix
	var fz := z - iz
	fx = fx * fx * (3.0 - 2.0 * fx)
	fz = fz * fz * (3.0 - 2.0 * fz)
	var a := lerpf(_hash(ix, iz), _hash(ix + 1, iz), fx)
	var b := lerpf(_hash(ix, iz + 1), _hash(ix + 1, iz + 1), fx)
	return lerpf(a, b, fz)


func _fbm(x: float, z: float) -> float:
	var v := 0.0
	var amp := 0.5
	for o in 4:
		v += _noise(x, z) * amp
		x *= 2.03
		z *= 2.03
		amp *= 0.5
	return v / 0.9375


func _river_dist(p: Vector2) -> float:
	var best := INF
	for i in RIVER.size() - 1:
		var a: Vector2 = RIVER[i]
		var b: Vector2 = RIVER[i + 1]
		var t := clampf((p - a).dot(b - a) / (b - a).length_squared(), 0.0, 1.0)
		best = minf(best, p.distance_to(a + (b - a) * t))
	return best


func _region(p: Vector2) -> Vector3:
	var d1 := INF
	var d2 := INF
	var idx := 0
	for i in CENTERS.size():
		var d := p.distance_to(CENTERS[i])
		if d < d1:
			d2 = d1
			d1 = d
			idx = i
		elif d < d2:
			d2 = d
	return Vector3(idx, d1, d2)


func height(x: float, z: float) -> float:
	var p := Vector2(x, z)
	var h := (_fbm(x * 0.018, z * 0.018) - 0.42) * 9.0 + 2.2
	var r := _region(p)
	var border := clampf(1.0 - (r.z - r.y) / 16.0, 0.0, 1.0)
	# 山脊沿边界断续起伏：低频噪声决定山段与缺口，高频噪声做峰谷
	var seg := smoothstep(0.32, 0.62, _fbm(x * 0.035 + 31.0, z * 0.035 - 17.0))
	var peaks := 3.0 + 14.0 * pow(_fbm(x * 0.09 + 7.0, z * 0.09), 1.6)
	var wide := clampf(1.0 - (r.z - r.y) / (12.0 + 10.0 * _noise(x * 0.05, z * 0.05)), 0.0, 1.0)
	h += wide * wide * peaks * (0.25 + 0.75 * seg) + border * 0.0
	h = minf(h, lerpf(-1.6, h, smoothstep(2.5, 7.0, _river_dist(p))))
	var e := maxf(absf(x), absf(z)) / (SIZE * 0.5)
	h -= smoothstep(0.82, 1.0, e) * 14.0
	return h


func _color(h: float, region: int, x: float, z: float) -> Color:
	if h <= 0.0:
		return Color(0.24, 0.5, 0.72).lerp(Color(0.12, 0.32, 0.56), clampf(-h / 2.0, 0.0, 1.0))
	var c := Color(0.86, 0.8, 0.58).lerp(Color(0.38, 0.62, 0.27), smoothstep(0.3, 1.2, h))
	c = c.lerp(Color(0.2, 0.44, 0.2), smoothstep(3.0, 7.0, h) * 0.6)
	c = c.lerp(Color(0.52, 0.48, 0.42), smoothstep(8.0, 12.0, h))
	c = c.lerp(Color(0.95, 0.95, 0.97), smoothstep(13.5, 16.0, h))
	var n := _noise(x * 0.15, z * 0.15) - 0.5
	c = c.lightened(n * 0.1) if n > 0.0 else c.darkened(-n * 0.1)
	return c.lerp(TINTS[region], 0.12)


## 共享顶点 + 索引：法线平滑、颜色渐变，消除台阶感；水面压平在 -0.3。
func _terrain() -> MeshInstance3D:
	var step := SIZE / N
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for j in N + 1:
		for i in N + 1:
			var x := -SIZE * 0.5 + i * step
			var z := -SIZE * 0.5 + j * step
			var h := height(x, z)
			st.set_color(_color(h, int(_region(Vector2(x, z)).x), x, z))
			st.add_vertex(Vector3(x, h if h > 0.0 else -0.3, z))
	for j in N:
		for i in N:
			var a := j * (N + 1) + i
			for k in [a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1]:
				st.add_index(k)
	st.generate_normals()
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.vertex_color_is_srgb = true
	mat.roughness = 0.95
	st.set_material(mat)
	var mi := MeshInstance3D.new()
	mi.name = "Terrain"
	mi.mesh = st.commit()
	return mi


func _gy(x: float, z: float) -> float:
	return maxf(height(x, z), 0.0)


func _landmarks() -> MeshInstance3D:
	var c := Composer.new()
	var isl := Prefab.place("floating_island", 20.0, Vector3(0, 14, 0), 0.0, true)
	c.add("floating_island", isl)
	var top := (isl * Prefab.get_mesh("floating_island").get_aabb().end).y
	c.add("hall_main", Prefab.place("hall_main", 5.0, Vector3(0, top - 1.2, 0)))
	for i in range(1, CENTERS.size()):
		var p: Vector2 = CENTERS[i]
		c.add(LEADERS[i], Prefab.place(LEADERS[i], 20.0, Vector3(p.x, _gy(p.x, p.y), p.y), 180.0))
		var city := "pagoda" if i % 2 else "hall_small"
		c.add(city, Prefab.place(city, 10.0, Vector3(p.x + 12, _gy(p.x + 12, p.y - 5), p.y - 5), i * 40.0))
	var n := 0
	var k := 0
	while n < 70 and k < 600:
		k += 1
		var x := (_hash(k, 11) - 0.5) * SIZE * 0.85
		var z := (_hash(k, 23) - 0.5) * SIZE * 0.85
		var h := height(x, z)
		if h > 1.2 and h < 8.0:
			c.add("pine_tree", Prefab.place("pine_tree", 3.5 + _hash(k, 5) * 2.0, Vector3(x, h - 0.2, z), k * 33.0))
			n += 1
	return c.build("Landmarks")


func _armies() -> void:
	var soldiers := MultiMesh.new()
	soldiers.transform_format = MultiMesh.TRANSFORM_3D
	soldiers.mesh = Prefab.get_mesh("disciple_outer")
	var flags := MultiMesh.new()
	flags.transform_format = MultiMesh.TRANSFORM_3D
	flags.use_colors = true
	var fm := BoxMesh.new()
	fm.size = Vector3(6.0, 3.6, 0.25)
	var fmat := StandardMaterial3D.new()
	fmat.vertex_color_use_as_albedo = true
	fm.material = fmat
	flags.mesh = fm
	var groups := []
	for i in range(1, CENTERS.size()):
		var p: Vector2 = CENTERS[i]
		for a in 3:
			var ang := TAU * a / 3.0 + i
			groups.append([i, p + Vector2(cos(ang), sin(ang)) * 18.0])
	soldiers.instance_count = groups.size() * 5
	flags.instance_count = groups.size()
	var fit := Prefab.fit("disciple_outer", 5.0)
	for g in groups.size():
		var reg: int = groups[g][0]
		var c: Vector2 = groups[g][1]
		for s in 5:
			var o := Vector2((s % 3 - 1) * 2.6, (s / 3) * 2.6)
			var pos := Vector3(c.x + o.x, _gy(c.x + o.x, c.y + o.y), c.y + o.y)
			soldiers.set_instance_transform(g * 5 + s, Transform3D(Basis(Vector3.UP, reg * 0.7), pos) * fit)
		flags.set_instance_transform(g, Transform3D(Basis(), Vector3(c.x + 1.2, _gy(c.x, c.y) + 8.5, c.y - 1.0)))
		flags.set_instance_color(g, TINTS[reg])
	for mm in [soldiers, flags]:
		var mmi := MultiMeshInstance3D.new()
		mmi.multimesh = mm
		add_child(mmi)


const NAMES := ["浮空仙门", "大周皇朝", "焚香谷", "金莲寺", "散修盟", "天剑宗", "万兽山", "玄女宫", "血煞教"]
var _tags: Array = []
var _cam: Camera3D


## 云：一个 MultiMesh，1 次绘制，高空漂浮
func _clouds() -> void:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = Prefab.get_mesh("fx_cloud_puff")
	mm.instance_count = 18
	for i in 18:
		var x := (_hash(i, 77) - 0.5) * SIZE * 0.9
		var z := (_hash(i, 91) - 0.5) * SIZE * 0.9
		var w := 16.0 + _hash(i, 3) * 14.0
		mm.set_instance_transform(i, Transform3D(Basis(Vector3.UP, i * 1.3), Vector3(x, 26.0 + _hash(i, 9) * 8.0, z)) * Prefab.fit("fx_cloud_puff", w, true))
	var mmi := MultiMeshInstance3D.new()
	mmi.name = "Clouds"
	mmi.multimesh = mm
	mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mmi)


## 势力名：画在 2D 层，不占 3D draw call，每帧按镜头投影
func _labels() -> void:
	var layer := CanvasLayer.new()
	layer.layer = -1
	add_child(layer)
	var font := load("res://fonts/wenkai.ttf") as FontFile
	for i in CENTERS.size():
		var l := Label.new()
		l.text = NAMES[i]
		l.add_theme_font_override("font", font)
		l.add_theme_font_size_override("font_size", 26 if i == 0 else 22)
		l.add_theme_color_override("font_color", Color(1, 0.97, 0.88))
		l.add_theme_color_override("font_outline_color", TINTS[i].darkened(0.55))
		l.add_theme_constant_override("outline_size", 8)
		l.mouse_filter = Control.MOUSE_FILTER_IGNORE
		layer.add_child(l)
		var p: Vector2 = CENTERS[i]
		var y := 34.0 if i == 0 else _gy(p.x, p.y) + 24.0
		_tags.append([l, Vector3(p.x, y, p.y)])


func _process(_d: float) -> void:
	if _cam == null:
		_cam = get_viewport().get_camera_3d()
		if _cam == null:
			return
	for t in _tags:
		var l: Label = t[0]
		var w: Vector3 = t[1]
		l.visible = not _cam.is_position_behind(w)
		if l.visible:
			l.position = _cam.unproject_position(w) - l.size * 0.5
