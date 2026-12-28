shader_type spatial;
render_mode specular_schlick_ggx;
uniform sampler2D deck : source_color, filter_linear_mipmap, repeat_disable;
varying vec2 location;
varying float warmth;
uniform vec4 shot_path;
uniform vec3 radiance;
varying vec3 bounce;
void vertex(){
	vec2 vfx=(MODEL_MATRIX*vec4(VERTEX,1.)).xz-shot_path.xy;
	vec2 span=shot_path.zw-shot_path.xy;
	vfx-=span*clamp(dot(span,vfx)/max(.001,dot(span,span)),0.,1.);
	bounce=radiance/(1.+dot(vfx,vfx)*.55);
	location=VERTEX.xz;
	vec2 d=abs(location)-vec2(4.5,5.625);
	d.y=abs(abs(location.y)-5.625)-3.375;
	vec2 outside=max(d,vec2(0.));
	warmth=1./(1.+dot(outside,outside)*.52);
}
void fragment(){
	vec3 base=texture(deck,UV).rgb;
	float steel=UV2.x;
	float pit=UV2.y;
	float patina=base.r*.68+COLOR.r*.16;
	float dust=clamp(patina*1.8,0.,1.);
	float flicker=sin(TIME*2.3+location.x*1.8+location.y*1.25);
	float rim=warmth*(.90+.08*flicker);
	float scratch=abs(base.r-base.b);
	vec3 amber=vec3(1.,.32,.055);
	vec3 cold=vec3(.77,.83,.90);
	vec3 floor_tone=mix(cold,vec3(.98,.90,.78),dust*.61);
	vec3 reflection=amber*rim*(.19+.34*steel)*(.66+base.r);
	if(OUTPUT_IS_SRGB){
		base*=vec3(.63,.63,.64);
		reflection*=.97;
	}
	ALBEDO=base*COLOR.rgb*floor_tone*(1.-.88*pit);
	METALLIC=steel*.45;
	ROUGHNESS=clamp(.82-steel*.41+.13*dust-scratch*.12,.29,.91);
	vec3 molten=vec3(.76,.065,.003)+vec3(.42,.46,.066)*smoothstep(.06,.59,base.g+.065*flicker);
	EMISSION=bounce+mix(reflection,molten,pit);
}
