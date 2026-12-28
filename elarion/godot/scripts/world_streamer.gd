# Quadtree streaming: 256 m leaves up to 1,048 km roots, built on WorkerThreadPool.
class_name WorldStreamer
extends Node3D

const LEAF := 256.0
const LEVELS := 12
const SPLIT := 1.5
const CACHE_CAP := 420
const MAX_TASKS := 4

var gen: WorldGen
var cam_x := 0.0 # true world position (64-bit)
var cam_y := 0.0
var cam_z := 0.0
var origin_x := 0.0 # floating origin
var origin_z := 0.0

var _cache := {}
var _want: Array = []
var _tasks := {}
var _done: Array = []
var _lock := Mutex.new()
var _frame := 0
var _land_mat := ShaderMaterial.new()
var _water_mat := ShaderMaterial.new()

func setup(world_gen: WorldGen) -> void:
	gen = world_gen
	_land_mat.shader = load("res://shaders/terrain.gdshader")
	_water_mat.shader = load("res://shaders/water.gdshader")

func update_world() -> void:
	_frame += 1
	_apply_finished()
	_want.clear()
	for e in _cache.values():
		if e.node:
			e.node.visible = false
	for z in 4:
		for x in 6:
			_select(_entry(LEVELS, x, z))
	_start_tasks()
	_evict()

func stats() -> String:
	return "%d chunks cached, %d loading" % [_cache.size(), _tasks.size()]

func _entry(level: int, x: int, z: int) -> Dictionary:
	var key := Vector3i(level, x, z)
	var e: Dictionary = _cache.get(key, {})
	if e.is_empty():
		var size := LEAF * (1 << level)
		e = {"key": key, "level": level, "x": x, "z": z, "size": size,
			"ox": -gen.w.width / 2.0 + x * size, "oz": -gen.w.depth / 2.0 + z * size,
			"node": null, "busy": false, "used": 0}
		_cache[key] = e
	e.used = _frame
	return e

func _dist(e: Dictionary) -> float:
	var dx := maxf(maxf(e.ox - cam_x, cam_x - e.ox - e.size), 0.0)
	var dz := maxf(maxf(e.oz - cam_z, cam_z - e.oz - e.size), 0.0)
	var dy := maxf(cam_y - 4000.0, 0.0)
	return sqrt(dx * dx + dy * dy + dz * dz)

func _select(e: Dictionary) -> void:
	var d := _dist(e)
	if e.level > 0 and d < e.size * SPLIT:
		var kids: Array = []
		var all_ready := true
		for j in 2:
			for i in 2:
				var k := _entry(e.level - 1, e.x * 2 + i, e.z * 2 + j)
				kids.append(k)
				all_ready = all_ready and k.node != null
		if all_ready:
			for k in kids:
				_select(k)
			return
		for k in kids:
			_request(k, _dist(k))
	if e.node:
		e.node.visible = true
		e.node.position = Vector3(e.ox - origin_x, 0.0, e.oz - origin_z)
	else:
		_request(e, d)

func _request(e: Dictionary, d: float) -> void:
	if e.node == null and not e.busy:
		_want.append([d, e])

func _start_tasks() -> void:
	_want.sort_custom(func(a, b): return a[0] < b[0])
	for item in _want:
		if _tasks.size() >= MAX_TASKS:
			return
		var e: Dictionary = item[1]
		e.busy = true
		_tasks[e.key] = WorkerThreadPool.add_task(_work.bind(e.key, e.ox, e.oz, e.size))

func _work(key: Vector3i, ox: float, oz: float, size: float) -> void:
	var data := ChunkBuilder.build(gen, ox, oz, size)
	_lock.lock()
	_done.append([key, data])
	_lock.unlock()

func _apply_finished() -> void:
	_lock.lock()
	if _done.is_empty():
		_lock.unlock()
		return
	var item: Array = _done.pop_front() # one upload per frame avoids stutter
	_lock.unlock()
	var key: Vector3i = item[0]
	WorkerThreadPool.wait_for_task_completion(_tasks[key])
	_tasks.erase(key)
	if _cache.has(key):
		var e: Dictionary = _cache[key]
		e.node = _make_node(item[1])
		e.node.visible = false
		e.busy = false
		add_child(e.node)

func _make_node(d: Dictionary) -> MeshInstance3D:
	var mesh := ArrayMesh.new()
	var a: Array = []
	a.resize(Mesh.ARRAY_MAX)
	a[Mesh.ARRAY_VERTEX] = d.v
	a[Mesh.ARRAY_NORMAL] = d.n
	a[Mesh.ARRAY_COLOR] = d.c
	a[Mesh.ARRAY_INDEX] = d.i
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
	mesh.surface_set_material(0, _land_mat)
	if not d.wv.is_empty():
		var wa: Array = []
		wa.resize(Mesh.ARRAY_MAX)
		wa[Mesh.ARRAY_VERTEX] = d.wv
		wa[Mesh.ARRAY_TEX_UV] = d.wuv
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, wa)
		mesh.surface_set_material(1, _water_mat)
	var node := MeshInstance3D.new()
	node.mesh = mesh
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return node

func _evict() -> void:
	if _cache.size() <= CACHE_CAP:
		return
	var old := _cache.values().filter(func(e): return e.used < _frame - 30 and e.level < LEVELS and not e.busy)
	old.sort_custom(func(a, b): return a.used < b.used)
	for i in mini(old.size(), _cache.size() - CACHE_CAP):
		if old[i].node:
			old[i].node.queue_free()
		_cache.erase(old[i].key)

func _exit_tree() -> void:
	for id in _tasks.values():
		WorkerThreadPool.wait_for_task_completion(id)
