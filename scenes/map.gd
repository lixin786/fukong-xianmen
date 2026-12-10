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
	Look.setup(self, Color(0.62, 0.76, 0.9), 0.0007, 260.0)
	add_child(_terrain())
	add_child(_landmarks())
	_armies()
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
	h += border * border * (5.0 + 11.0 * _fbm(x * 0.06 + 7.0, z * 0.06))
	h = minf(h, lerpf(-1.6, h, smoothstep(2.5, 7.0, _river_dist(p))))
	var e := maxf(absf(x), absf(z)) / (SIZE * 0.5)
	h -= smoothstep(0.82, 1.0, e) * 14.0
	return h


func _color(h: float, region: int) -> Color:
	if h <= 0.0:
		return Color(0.27, 0.52, 0.72)
	var base: Color
	if h < 0.7:
		base = Color(0.84, 0.79, 0.6)
	elif h < 8.0:
		base = Color(0.40, 0.58, 0.30)
	elif h < 14.0:
		base = Color(0.56, 0.53, 0.48)
	else:
		base = Color(0.94, 0.94, 0.96)
	return base.lerp(TINTS[region], 0.14)


func _terrain() -> MeshInstance3D:
	var step := SIZE / N
	var hs := PackedFloat32Array()
	hs.resize((N + 1) * (N + 1))
	for j in N + 1:
		for i in N + 1:
			hs[j * (N + 1) + i] = height(-SIZE * 0.5 + i * step, -SIZE * 0.5 + j * step)
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for j in N:
		for i in N:
			var x0 := -SIZE * 0.5 + i * step
			var z0 := -SIZE * 0.5 + j * step
			var h00 := hs[j * (N + 1) + i]
			var h10 := hs[j * (N + 1) + i + 1]
			var h01 := hs[(j + 1) * (N + 1) + i]
			var h11 := hs[(j + 1) * (N + 1) + i + 1]
			var v00 := Vector3(x0, maxf(h00, 0.0), z0)
			var v10 := Vector3(x0 + step, maxf(h10, 0.0), z0)
			var v01 := Vector3(x0, maxf(h01, 0.0), z0 + step)
			var v11 := Vector3(x0 + step, maxf(h11, 0.0), z0 + step)
			var reg := int(_region(Vector2(x0 + step * 0.5, z0 + step * 0.5)).x)
			_tri(st, v00, v10, v01, _color((h00 + h10 + h01) / 3.0, reg))
			_tri(st, v10, v11, v01, _color((h10 + h11 + h01) / 3.0, reg))
	st.generate_normals()
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.roughness = 0.95
	st.set_material(mat)
	var mi := MeshInstance3D.new()
	mi.name = "Terrain"
	mi.mesh = st.commit()
	return mi


func _tri(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, col: Color) -> void:
	st.set_color(col)
	st.add_vertex(a)
	st.add_vertex(b)
	st.add_vertex(c)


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
		c.add(LEADERS[i], Prefab.place(LEADERS[i], 14.0, Vector3(p.x, _gy(p.x, p.y), p.y), 180.0))
		var city := "pagoda" if i % 2 else "hall_small"
		c.add(city, Prefab.place(city, 7.0, Vector3(p.x + 9, _gy(p.x + 9, p.y - 4), p.y - 4), i * 40.0))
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
	fm.size = Vector3(4.0, 2.4, 0.2)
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
	var fit := Prefab.fit("disciple_outer", 3.4)
	for g in groups.size():
		var reg: int = groups[g][0]
		var c: Vector2 = groups[g][1]
		for s in 5:
			var o := Vector2((s % 3 - 1) * 1.8, (s / 3) * 1.8)
			var pos := Vector3(c.x + o.x, _gy(c.x + o.x, c.y + o.y), c.y + o.y)
			soldiers.set_instance_transform(g * 5 + s, Transform3D(Basis(Vector3.UP, reg * 0.7), pos) * fit)
		flags.set_instance_transform(g, Transform3D(Basis(), Vector3(c.x + 1.2, _gy(c.x, c.y) + 6.0, c.y - 1.0)))
		flags.set_instance_color(g, TINTS[reg])
	for mm in [soldiers, flags]:
		var mmi := MultiMeshInstance3D.new()
		mmi.multimesh = mm
		add_child(mmi)
