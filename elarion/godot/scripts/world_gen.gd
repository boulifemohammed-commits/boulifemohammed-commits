# Deterministic terrain. Mirrors web/worldgen.js: change both together.
# Plain GDScript floats are 64-bit, so kilometre-scale coordinates stay precise.
class_name WorldGen
extends RefCounted

const IDS := ["verdania", "frostheim", "solhara", "ignivar", "sylvaris", "aetherion"]
const COL := [Color(0.30,0.55,0.20), Color(0.74,0.81,0.90), Color(0.89,0.69,0.36), Color(0.17,0.14,0.15), Color(0.10,0.37,0.27), Color(0.50,0.55,0.62)]
const ROCK := [Color(0.45,0.44,0.38), Color(0.40,0.48,0.62), Color(0.70,0.40,0.24), Color(0.24,0.18,0.18), Color(0.27,0.31,0.30), Color(0.47,0.43,0.55)]

var w: Dictionary

func _init(data: Dictionary) -> void:
	w = data

func rnd(ix: int, iz: int) -> float:
	var h: int = ((ix & 0xffffffff) * 374761393 + (iz & 0xffffffff) * 668265263 + int(w.seed)) & 0xffffffff
	h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
	return float(h ^ (h >> 16)) / 4294967295.0

func noise(x: float, z: float) -> float:
	var ix := floori(x)
	var iz := floori(z)
	var fx := x - ix
	var fz := z - iz
	fx = fx * fx * (3.0 - 2.0 * fx)
	fz = fz * fz * (3.0 - 2.0 * fz)
	return lerpf(lerpf(rnd(ix, iz), rnd(ix + 1, iz), fx), lerpf(rnd(ix, iz + 1), rnd(ix + 1, iz + 1), fx), fz) * 2.0 - 1.0

func fbm(x: float, z: float, wave: float, oct: int) -> float:
	var s := 0.0
	var a := 0.5
	var f := 1.0 / wave
	for i in oct:
		s += a * noise(x * f + i * 17.3, z * f - i * 9.1)
		a *= 0.5
		f *= 2.03
	return s

func ridge(x: float, z: float, wave: float, oct: int) -> float:
	var s := 0.0
	var a := 0.5
	var f := 1.0 / wave
	for i in oct:
		var n := 1.0 - absf(noise(x * f + i * 31.7, z * f + i * 11.9))
		s += a * n * n
		a *= 0.5
		f *= 2.07
	return s

func seg_dist(x: float, z: float, a: Array, b: Array) -> float:
	var dx: float = b[0] - a[0]
	var dz: float = b[1] - a[1]
	var t := clampf(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0.0, 1.0)
	var ex: float = x - a[0] - dx * t
	var ez: float = z - a[1] - dz * t
	return sqrt(ex * ex + ez * ez)

func coast_dist(x: float, z: float) -> float:
	var p: Array = w.coast
	var d := 1e18
	var inside := false
	var j := p.size() - 1
	for i in p.size():
		var a: Array = p[j]
		var b: Array = p[i]
		d = minf(d, seg_dist(x, z, a, b))
		if (b[1] > z) != (a[1] > z) and x < (a[0] - b[0]) * (z - b[1]) / (a[1] - b[1]) + b[0]:
			inside = not inside
		j = i
	return d if inside else -d

func weights(x: float, z: float) -> PackedFloat64Array:
	var d := PackedFloat64Array()
	var lo := 1e18
	for region in w.regions:
		var m := 1e18
		for s in region.seeds:
			var ex: float = x - s[0]
			var ez: float = z - s[1]
			m = minf(m, sqrt(ex * ex + ez * ez))
		d.append(m)
		lo = minf(lo, m)
	var total := 0.0
	for i in d.size():
		d[i] = exp(-(d[i] - lo) / 60000.0)
		total += d[i]
	for i in d.size():
		d[i] /= total
	return d

func base_at(c: float) -> float:
	return 15.0 + 650.0 * smoothstep(0.0, 700000.0, c)

# Returns { h, water, w, frozen, lava }
func sample(x: float, z: float) -> Dictionary:
	var wx := x + fbm(x, z, 220000, 3) * 90000.0
	var wz := z + fbm(x + 5e6, z, 220000, 3) * 90000.0
	var c := coast_dist(x + fbm(x, z, 90000, 6) * 55000.0, z + fbm(x, z + 7e6, 90000, 6) * 55000.0)
	var we := weights(wx, wz)
	var base := base_at(maxf(c, 0.0))
	var rel := 0.0
	var lava := 0.0
	if we[0] > 0.002:
		rel += we[0] * (fbm(x, z, 18000, 9) * 420.0 + pow(ridge(x, z, 60000, 7), 3) * 900.0 + fbm(x, z, 5200, 6) * 520.0 + fbm(x, z, 700, 4) * 25.0)
	if we[1] > 0.002:
		rel += we[1] * (250.0 + pow(ridge(x, z, 42000, 10), 2) * 5200.0 + fbm(x, z, 6000, 6) * 160.0)
	if we[2] > 0.002:
		var dune := 1.0 - absf(noise((x + fbm(x, z, 4000, 3) * 900.0) / 700.0, z / 2600.0))
		var mesa := smoothstep(0.12, 0.2, fbm(x, z, 26000, 6))
		rel += we[2] * (dune * dune * 150.0 + fbm(x, z, 30000, 5) * 220.0 + mesa * (420.0 + floorf(fbm(x, z, 3000, 4) * 6.0) * 25.0))
	if we[3] > 0.002:
		var v: Dictionary = w.volcano
		var r: float = Vector2(x - v.p[0], z - v.p[1]).length() / v.radius
		var cone: float = v.height * pow(maxf(0.0, 1.0 - r), 2.2)
		if r < 0.07:
			cone -= (0.07 - r) * 30000.0
		rel += we[3] * (cone + pow(ridge(x, z, 22000, 9), 2.5) * 2100.0)
		var crack := 1.0 - absf(noise((x + fbm(x, z, 9000, 4) * 4000.0) / 5200.0, z / 5200.0))
		lava = we[3] * maxf(smoothstep(0.955, 0.985, crack), 1.0 - smoothstep(0.05, 0.075, r))
	if we[4] > 0.002:
		rel += we[4] * (absf(fbm(x, z, 34000, 9)) * 1500.0 + absf(fbm(x, z, 6000, 6)) * 750.0 + fbm(x, z, 700, 4) * 35.0)
	if we[5] > 0.002:
		var n := fbm(x, z, 55000, 8) + 0.12
		rel += we[5] * (900.0 + smoothstep(-0.02, 0.01, n) * 900.0 + smoothstep(0.14, 0.17, n) * 1100.0 + fbm(x, z, 5000, 7) * 200.0)

	# Mountain ranges form natural boundaries between regions, broken by passes.
	var sorted := we.duplicate()
	sorted.sort()
	var second: float = sorted[sorted.size() - 2]
	if second > 0.05:
		rel += smoothstep(0.1, 0.48, second) * smoothstep(-0.25, 0.15, fbm(x, z, 70000, 3)) * (300.0 + pow(ridge(x, z, 16000, 9), 2) * 3200.0)

	var wob := fbm(x, z, 25000, 5) * 9000.0
	var rz := z + fbm(x + 3e6, z, 25000, 5) * 9000.0
	var rd := 1e18
	for river in w.rivers:
		for i in range(1, river.size()):
			rd = minf(rd, seg_dist(x + wob, rz, river[i - 1], river[i]))
	var h := base + rel * smoothstep(700.0, 26000.0, rd) * smoothstep(0.0, 60000.0, c)
	var water := 0.0
	var frozen := false
	if rd < 1400.0 and c > 0.0:
		h = minf(h, base - 30.0 * (1.0 - smoothstep(250.0, 900.0, rd)) + smoothstep(700.0, 1400.0, rd) * 8.0)
		if rd < 800.0:
			water = base - 6.0
	for l in w.lakes:
		var d: float = Vector2(x + wob - l.p[0], z - l.p[1]).length()
		if d < l.r * 1.5:
			var level := base_at(maxf(coast_dist(l.p[0], l.p[1]), 0.0)) - 8.0
			h = lerpf(level - 90.0, h, smoothstep(l.r * 0.6, l.r * 1.5, d))
			if d < l.r * 1.25:
				water = level
				frozen = l.get("frozen", false)
	if c < 0.0:
		h = lerpf(base, -1200.0 + fbm(x, z, 40000, 6) * 300.0, smoothstep(0.0, 45000.0, -c))
		water = 0.0
	elif c < 2500.0:
		h = lerpf(2.0, h, smoothstep(300.0, 2500.0, c))
	return {"h": h, "water": water, "w": we, "frozen": frozen, "lava": lava}

func color(s: Dictionary, slope: float, x: float, z: float) -> Color:
	var rock := smoothstep(0.35, 0.8, slope)
	var out := Color(0, 0, 0)
	for i in 6:
		var c: Color = COL[i].lerp(ROCK[i], rock)
		out.r += c.r * s.w[i]
		out.g += c.g * s.w[i]
		out.b += c.b * s.w[i]
	var snow: float = smoothstep(2600.0, 3400.0, s.h) * (1.0 - s.w[3]) * (1.0 - s.w[5] * 0.85) * (1.0 - rock * 0.6)
	out = out.lerp(Color(0.95, 0.95, 0.95), snow)
	if s.h < 9.0 and s.water <= 0.0:
		out = out.lerp(Color(0.86, 0.78, 0.55), (1.0 - smoothstep(4.0, 9.0, s.h)) * (1.0 - s.w[1] - s.w[3]))
	var patch := 1.0 + (fbm(x, z, 1500, 4) + fbm(x, z, 9000, 4) * 0.8) * 0.34
	out = Color(out.r * patch, out.g * patch, out.b * patch).lerp(Color(1.0, 0.36, 0.04), s.lava)
	out.a = s.lava
	return out
