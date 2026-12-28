shader_type spatial;
render_mode blend_mix, cull_disabled, depth_draw_opaque;

varying vec3 local_pos;

void vertex() {
	local_pos = VERTEX;
}

void fragment() {
	if (UV.x < 0.0) {
		discard;
	}
	vec3 shallow = vec3(0.02, 0.39, 0.42);
	vec3 deep = vec3(0.003, 0.03, 0.15);
	vec3 c = mix(shallow, deep, clamp(UV.x / 90.0, 0.0, 1.0));
	ALBEDO = mix(c, vec3(0.48, 0.73, 0.89), UV.y);
	float wave = (1.0 - UV.y) * 0.08;
	vec3 n = normalize(vec3(sin(local_pos.x * 0.11 + TIME) * wave, 1.0, cos(local_pos.z * 0.13 + TIME) * wave));
	NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.0)).xyz);
	ROUGHNESS = 0.08;
	ALPHA = mix(clamp(0.55 + UV.x / 15.0, 0.0, 1.0), 1.0, UV.y);
}
