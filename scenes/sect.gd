extends Node3D
## 宗门场景（静态样机）：浮岛 + 建筑 + 植被 + 人物，全部按材质合批。

# 模型, x, z, 尺寸, 朝向(度), 按宽度缩放
const LAYOUT := [
	["hall_main", 0, -8, 9.0, 0, false],
	["hall_small", -9, -3, 5.0, 30, false],
	["hall_small", 9, -3, 5.0, -30, false],
	["library_pavilion", -10, 6, 6.0, 60, false],
	["pagoda", 10, 7, 11.0, 0, false],
	["bell_tower", -5, -14, 6.0, 0, false],
	["cave_mansion", 11, -11, 6.0, -40, false],
	["alchemy_furnace", 5, 2, 2.6, 0, false],
	["incense_burner", 0, -2, 1.6, 0, false],
	["sword_platform", 0, 4, 7.0, 0, true],
	["spirit_field", -4, 11, 6.0, 0, true],
	["spirit_field", 3, 12, 6.0, 0, true],
	["gate_paifang", 0, 16, 6.0, 0, false],
	["rock_scholar", -13, 0, 2.5, 20, false],
	["rock_scholar", 14, 2, 2.0, 70, false],
	["spirit_stone", 6, -6, 1.5, 0, false],
	["lotus", -7, 13, 1.2, 0, true],
	["sect_master", 0, -3.2, 2.0, 180, false],
	["elder", -2.5, -3.5, 1.9, 160, false],
	["elder", 2.5, -3.5, 1.9, 200, false],
	["disciple_true", -1.5, 4, 1.7, 180, false],
	["disciple_inner", 1.5, 4, 1.7, 180, false],
	["disciple_outer", -2.5, 5.5, 1.6, 170, false],
	["disciple_outer", 2.5, 5.5, 1.6, 190, false],
	["disciple_outer", 0, 6.5, 1.6, 180, false],
	["beast_qilin", -12, 10, 2.4, 40, false],
]

var _tris := PackedVector3Array()


func _ready() -> void:
	Look.setup(self, Color(0.62, 0.77, 0.92), 0.0035, 90.0)
	var c := Composer.new()
	var island := Prefab.fit("floating_island", 40.0, true)
	c.add("floating_island", island)
	_index_ground(Prefab.get_mesh("floating_island"), island)
	for e in LAYOUT:
		var x: float = e[1]
		var z: float = e[2]
		c.add(e[0], Prefab.place(e[0], e[3], Vector3(x, ground(x, z) - 0.05, z), e[4], e[5]))
	for i in 16:
		var a := TAU * i / 16.0 + 0.2
		var r := 16.5 + 1.2 * sin(i * 2.3)
		var p := Vector2(cos(a), sin(a)) * r
		if p.y > 13.0 and absf(p.x) < 5.0:
			continue
		var tree := "pine_tree" if i % 3 else "willow_tree"
		c.add(tree, Prefab.place(tree, 4.5 + fmod(i * 1.7, 2.0), Vector3(p.x, ground(p.x, p.y) - 0.1, p.y), i * 37.0))
	for z in [8.0, 10.5, 13.0]:
		for x in [-2.2, 2.2]:
			c.add("stone_lantern", Prefab.place("stone_lantern", 1.2, Vector3(x, ground(x, z) - 0.05, z)))
	var top := ground(0, 0)
	for i in 3:
		c.add("crane", Prefab.place("crane", 2.5, Vector3(-15 + i * 4.0, top + 14 + i, -18 + i * 3.0), 70.0 + i * 15.0))
	for i in 6:
		var a := TAU * i / 6.0
		c.add("fx_cloud_puff", Prefab.place("fx_cloud_puff", 14.0, Vector3(cos(a) * 26, top - 14 - (i % 2) * 4, sin(a) * 26), i * 50.0, true))
	add_child(c.build("SectStatic"))
	var cam := Orbit.new()
	cam.target = Vector3(0, top + 1.0, 2.0)
	cam.dist = 52.0
	cam.pitch = -36.0
	add_child(cam)


func _index_ground(am: ArrayMesh, xf: Transform3D) -> void:
	for s in am.get_surface_count():
		var arr := am.surface_get_arrays(s)
		var verts: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
		var idx: PackedInt32Array = arr[Mesh.ARRAY_INDEX] if arr[Mesh.ARRAY_INDEX] != null else PackedInt32Array()
		if idx.is_empty():
			for i in verts.size():
				idx.append(i)
		for i in idx:
			_tris.append(xf * verts[i])


## 浮岛表面高度：竖直射线与岛面三角形求交，取最高点。
func ground(x: float, z: float) -> float:
	var best := -INF
	for t in range(0, _tris.size(), 3):
		var a := _tris[t]
		var b := _tris[t + 1]
		var c := _tris[t + 2]
		var d := (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z)
		if absf(d) < 1e-6:
			continue
		var w1 := ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / d
		var w2 := ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / d
		var w3 := 1.0 - w1 - w2
		if w1 >= 0.0 and w2 >= 0.0 and w3 >= 0.0:
			best = maxf(best, w1 * a.y + w2 * b.y + w3 * c.y)
	return best if best > -INF else 0.0
