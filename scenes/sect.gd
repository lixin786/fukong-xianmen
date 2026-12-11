extends Node3D
## Runtime-backed sect render. Decorative terrain is separate from save-driven entities.
signal building_selected(id: int)
signal orb_selected(id: int)
var _orb_points: Dictionary = {}
var runtime: GameRuntime
var _tris := PackedVector3Array()
var _live: Node3D
var _signature := ""
var _timer := 0.0
var _press := Vector2.ZERO
var _points: Dictionary = {}
var sky_look: SkyLook
const MODELS := {"hall":"hall_main","field":"spirit_field","wood":"willow_tree","mine":"spirit_stone","dorm":"hall_small","tree":"pine_tree","lamp":"stone_lantern","array":"sword_platform","train":"sword_platform","pond":"lotus","alchemy":"alchemy_furnace","forge":"alchemy_furnace","library":"library_pavilion","shield":"gate_paifang","pillar":"spirit_stone","gate":"gate_paifang","market":"hall_small","beast":"beast_qilin","mystic":"cave_mansion","tele":"sword_platform","resonance":"incense_burner","corridor":"hall_small","crystal":"spirit_stone","shanmen":"gate_paifang","bell":"bell_tower","lingguan":"library_pavilion","arena":"sword_platform","merit":"hall_small","chuangong":"library_pavilion","law":"hall_small","ancestor":"pagoda","cave":"cave_mansion"}
func _ready() -> void:
	sky_look=SkyLook.create(self,"sect",-34.0,110.0)
	refresh_state()
	var cam:=Orbit.new()
	cam.target=Vector3(0,ground(0,0)+1,2)
	cam.dist=60
	cam.max_d=240
	cam.pan_mode=true
	cam.min_d=15
	add_child(cam)
func state_signature() -> String:
	if runtime==null:return ""
	var s:=runtime.state
	var ds:=[]
	for d in s["disciples"]:ds.append([d["seed"],d["realm"],d.get("away",false),d["rank"],d.get("peak",-1),d.get("isl",0)])
	return JSON.stringify([s["buildings"],s["owned"],ds,runtime.sim.orb_payloads.map(func(o):return o["uid"])])
func refresh_state() -> void:
	if runtime==null:return
	var signature:=state_signature()
	if signature==_signature:return
	_signature=signature
	if _live!=null:
		remove_child(_live)
		_live.queue_free()
	_live=Node3D.new()
	_live.name="LiveSect"
	add_child(_live)
	_tris.clear()
	_points.clear()
	var composer:=Composer.new()
	var data:=SectSim.load_data()
	for i in runtime.state["owned"].size():
		if not runtime.state["owned"][i]:continue
		var island:Dictionary=data["islands"][i]
		var size:=40.0 if i==0 else 24.0
		var xf:=Transform3D(Basis(),Vector3(island["cx"]*2,0,island["cz"]*2))*Prefab.fit("floating_island",size,true)
		composer.add("floating_island",xf)
		_index_ground(Prefab.get_mesh("floating_island"),xf)
	for b in runtime.state["buildings"]:
		var model:String=MODELS.get(b["type"],"hall_small")
		var def:Dictionary=runtime.sim.B[b["type"]]
		var x:float=b["x"]+(def["s"]-1)*0.5
		var z:float=b["z"]+(def["s"]-1)*0.5
		x*=2;z*=2
		var pos:=Vector3(x,ground(x,z),z)
		var size: float = float(def["s"])*1.9*(1+0.08*(b["lvl"]-1))
		var entity:=MeshInstance3D.new()
		entity.name="BuildingMesh_"+str(int(b["id"]))
		entity.mesh=Prefab.get_mesh(model)
		entity.transform=Prefab.place(model,size,pos,float(b["rot"])*90,true)
		_live.add_child(entity)
		_points[int(b["id"])]=pos+Vector3.UP*2
		var marker:=Node3D.new()
		marker.name="Building_"+str(int(b["id"]))
		marker.position=pos
		marker.set_meta("building",b.duplicate())
		_live.add_child(marker)
	_orb_points.clear()
	for orb in runtime.sim.orb_payloads:
		var tile:Vector2i=orb["tile"]
		var pos:=Vector3(tile.x*2,ground(tile.x*2,tile.y*2)+2.5,tile.y*2)
		_orb_points[int(orb["uid"])]=pos
		var mesh:=SphereMesh.new()
		mesh.radius=0.45;mesh.height=0.9
		var material:=StandardMaterial3D.new()
		material.albedo_color=Color("92eddf");material.emission_enabled=true;material.emission=Color("69c7c2")
		mesh.material=material
		var entity:=MeshInstance3D.new()
		entity.name="Orb_"+str(int(orb["uid"]))
		entity.mesh=mesh;entity.position=pos
		_live.add_child(entity)
	var count:=0
	for d in runtime.state["disciples"]:
		if d.get("away",false):continue
		var island:int=int(d.get("isl",0))
		if island<0 or island>=data["islands"].size() or not runtime.state["owned"][island]:island=0
		var isl:Dictionary=data["islands"][island]
		var x:float=(isl["cx"]+sin(d["seed"]*17)*6)*2
		var z:float=(isl["cz"]+cos(d["seed"]*13)*6)*2
		var model:String="disciple_true" if d["rank"]>=3 else ("disciple_inner" if d["rank"]>=2 else "disciple_outer")
		composer.add(model,Prefab.place(model,1.5,Vector3(x,ground(x,z),z),d["seed"]*180))
		count+=1
	_live.set_meta("disciple_count",count)
	_live.set_meta("building_count",runtime.state["buildings"].size())
	_live.add_child(composer.build("Entities"))
func _process(delta:float)->void:
	_timer+=delta
	if _timer>=0.5:
		_timer=0
		refresh_state()
func _unhandled_input(event:InputEvent)->void:
	if event is InputEventMouseButton and event.button_index==MOUSE_BUTTON_LEFT:
		if event.pressed:_press=event.position
		elif _press.distance_to(event.position)<12:_pick_building(event.position)
	elif event is InputEventScreenTouch:
		if event.pressed:_press=event.position
		elif _press.distance_to(event.position)<12:_pick_building(event.position)
func _pick_building(pos:Vector2)->void:
	var cam:=get_viewport().get_camera_3d()
	if cam==null:return
	for id in _orb_points:
		if not cam.is_position_behind(_orb_points[id]) and cam.unproject_position(_orb_points[id]).distance_to(pos)<38:
			orb_selected.emit(id)
			return
	var closest:=-1
	var distance:=55.0
	for id in _points:
		var p:Vector3=_points[id]
		if cam.is_position_behind(p):continue
		var current:=cam.unproject_position(p).distance_to(pos)
		if current<distance:distance=current;closest=id
	if closest>=0:building_selected.emit(closest)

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
