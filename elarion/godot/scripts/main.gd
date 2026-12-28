# Geography explorer: left half of the screen moves, right half looks.
extends Node3D

var gen: WorldGen
var streamer := WorldStreamer.new()
var camera := Camera3D.new()
var label := Label.new()
var yaw := 0.3
var pitch := -0.25
var walk := false
var lift := 0.0
var move := Vector2.ZERO
var move_finger := -1
var move_start := Vector2.ZERO

func _ready() -> void:
	var data: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://data/world.json"))
	gen = WorldGen.new(data)
	streamer.setup(gen)
	add_child(streamer)
	camera.near = 1.0
	camera.far = 1500000.0
	add_child(camera)
	_setup_sky()
	_setup_ui()
	_goto("verdania")

func _setup_sky() -> void:
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-42, 35, 0)
	sun.light_color = Color(1.0, 0.93, 0.8)
	add_child(sun)
	var env := Environment.new()
	var sky := Sky.new()
	var mat := ProceduralSkyMaterial.new()
	mat.sky_top_color = Color(0.22, 0.47, 0.86)
	mat.sky_horizon_color = Color(0.7, 0.82, 0.94)
	mat.ground_horizon_color = Color(0.7, 0.82, 0.94)
	sky.sky_material = mat
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.fog_enabled = true
	env.fog_light_color = Color(0.7, 0.82, 0.94)
	env.fog_density = 0.00002
	env.fog_sky_affect = 0.0
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)

func _setup_ui() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	label.position = Vector2(16, 12)
	layer.add_child(label)
	var bar := HFlowContainer.new()
	bar.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	bar.offset_top = -64
	bar.alignment = FlowContainer.ALIGNMENT_CENTER
	layer.add_child(bar)
	for id in WorldGen.IDS:
		_button(bar, id.capitalize()).pressed.connect(_goto.bind(id))
	_button(bar, "Walk / Fly").pressed.connect(func(): walk = not walk)
	for pair in [["Up", 1.0], ["Down", -1.0]]:
		var b := _button(bar, pair[0])
		b.button_down.connect(_set_lift.bind(pair[1]))
		b.button_up.connect(_set_lift.bind(0.0))

func _set_lift(value: float) -> void:
	lift = value
	if value != 0.0:
		walk = false

func _button(parent: Control, text: String) -> Button:
	var b := Button.new()
	b.text = text
	b.custom_minimum_size = Vector2(96, 52)
	b.focus_mode = Control.FOCUS_NONE
	parent.add_child(b)
	return b

func _goto(id: String) -> void:
	var p: Array = gen.w.viewpoints[id]
	streamer.cam_x = p[0]
	streamer.cam_z = p[1]
	streamer.origin_x = p[0]
	streamer.origin_z = p[1]
	streamer.cam_y = maxf(gen.sample(p[0], p[1]).h, 0.0) + 1500.0
	walk = false

func _unhandled_input(event: InputEvent) -> void:
	var half := get_viewport().get_visible_rect().size.x / 2.0
	if event is InputEventScreenTouch:
		if event.pressed and event.position.x < half and move_finger < 0:
			move_finger = event.index
			move_start = event.position
		elif not event.pressed and event.index == move_finger:
			move_finger = -1
			move = Vector2.ZERO
	elif event is InputEventScreenDrag:
		if event.index == move_finger:
			move = ((event.position - move_start) / 100.0).limit_length(1.0)
		else:
			yaw -= event.relative.x * 0.005
			pitch = clampf(pitch - event.relative.y * 0.005, -1.5, 1.5)

func _process(delta: float) -> void:
	var s := gen.sample(streamer.cam_x, streamer.cam_z)
	var ground := maxf(maxf(s.h, s.water), 0.0)
	var speed := 8.0 if walk else minf(60000.0, 30.0 + maxf(streamer.cam_y - ground, 2.0) * 0.8)
	var dir := Vector3(move.x, 0.0, move.y).rotated(Vector3.UP, yaw)
	streamer.cam_x += dir.x * speed * delta
	streamer.cam_z += dir.z * speed * delta
	streamer.cam_y = ground + 1.8 if walk else clampf(streamer.cam_y + lift * speed * delta, ground + 3.0, 200000.0)
	if absf(streamer.cam_x - streamer.origin_x) > 4096.0 or absf(streamer.cam_z - streamer.origin_z) > 4096.0:
		streamer.origin_x = streamer.cam_x
		streamer.origin_z = streamer.cam_z
	camera.position = Vector3(streamer.cam_x - streamer.origin_x, streamer.cam_y, streamer.cam_z - streamer.origin_z)
	camera.rotation = Vector3(pitch, yaw, 0.0)
	streamer.update_world()
	var best := 0
	for i in 6:
		if s.w[i] > s.w[best]:
			best = i
	label.text = "%s\nX %.2f km  Z %.2f km\n%d fps, %s" % [WorldGen.IDS[best].capitalize(), streamer.cam_x / 1000.0, streamer.cam_z / 1000.0, Engine.get_frames_per_second(), streamer.stats()]
