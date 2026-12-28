# Builds the arrays for one quadtree node. Runs on a worker thread: no scene tree access.
class_name ChunkBuilder
extends RefCounted

const N := 32

static func build(gen: WorldGen, ox: float, oz: float, size: float) -> Dictionary:
	var step := size / N
	var m := N + 3
	var s: Array = []
	s.resize(m * m)
	for j in m:
		for i in m:
			s[j * m + i] = gen.sample(ox + (i - 1) * step, oz + (j - 1) * step)
	var verts := PackedVector3Array()
	var normals := PackedVector3Array()
	var colors := PackedColorArray()
	var idx := PackedInt32Array()
	var r := N + 1
	for j in r:
		for i in r:
			var c: Dictionary = s[(j + 1) * m + i + 1]
			var n := Vector3(s[(j + 1) * m + i].h - s[(j + 1) * m + i + 2].h, 2.0 * step, s[j * m + i + 1].h - s[(j + 2) * m + i + 1].h).normalized()
			verts.append(Vector3(i * step, c.h, j * step))
			normals.append(n)
			colors.append(gen.color(c, minf(1.0, (1.0 - n.y) * 3.0), ox + i * step, oz + j * step))
	for j in N:
		for i in N:
			var a := j * r + i
			idx.append_array(PackedInt32Array([a, a + r, a + 1, a + 1, a + r, a + r + 1]))
	# Skirt: hides cracks between neighbours at different detail levels.
	var edge: Array[int] = []
	for i in N: edge.append(i)
	for j in N: edge.append(j * r + N)
	for i in range(N, 0, -1): edge.append(N * r + i)
	for j in range(N, 0, -1): edge.append(j * r)
	var first := verts.size()
	for a in edge:
		verts.append(verts[a] - Vector3(0.0, size * 0.03 + 15.0, 0.0))
		normals.append(normals[a])
		colors.append(colors[a])
	for k in edge.size():
		var nx := (k + 1) % edge.size()
		idx.append_array(PackedInt32Array([edge[k], edge[nx], first + k, edge[nx], first + nx, first + k]))
	var wv := PackedVector3Array()
	var wuv := PackedVector2Array()
	for j in N:
		for i in N:
			for tri in [[Vector2i(i, j), Vector2i(i, j + 1), Vector2i(i + 1, j)], [Vector2i(i + 1, j), Vector2i(i, j + 1), Vector2i(i + 1, j + 1)]]:
				var level := -1e9
				for p in tri:
					var q: Dictionary = s[(p.y + 1) * m + p.x + 1]
					if q.water > q.h or q.h < 0.0:
						level = maxf(level, q.water)
				if level < -1e8:
					continue
				for p in tri:
					var q: Dictionary = s[(p.y + 1) * m + p.x + 1]
					wv.append(Vector3(p.x * step, level, p.y * step))
					wuv.append(Vector2(level - q.h, 1.0 if q.frozen else 0.0))
	return {"v": verts, "n": normals, "c": colors, "i": idx, "wv": wv, "wuv": wuv}
