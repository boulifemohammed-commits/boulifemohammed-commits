shader_type spatial;
render_mode cull_disabled, diffuse_toon, specular_disabled;

void fragment() {
	// Vertex colours are authored in sRGB.
	vec3 c = pow(COLOR.rgb, vec3(2.2));
	ALBEDO = c;
	ROUGHNESS = 0.9;
	EMISSION = c * COLOR.a * 1.5; // alpha carries lava glow
}
