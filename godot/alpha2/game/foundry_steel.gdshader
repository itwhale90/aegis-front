shader_type spatial;
render_mode specular_schlick_ggx;
varying float heat;
varying float wear;
uniform vec4 shot_path;
uniform vec3 radiance;
varying vec3 bounce;
void vertex(){
	vec2 vfx=(MODEL_MATRIX*vec4(VERTEX,1.)).xz-shot_path.xy;
	vec2 span=shot_path.zw-shot_path.xy;
	vfx-=span*clamp(dot(span,vfx)/max(.001,dot(span,span)),0.,1.);
	bounce=radiance/(1.+dot(vfx,vfx)*.55);
	vec3 p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	vec2 offset=max(vec2(0.),vec2(abs(p.x)-4.5,abs(abs(p.z)-5.625)-3.375));
	heat=1./(1.+.24*dot(offset,offset)+.32*p.y*p.y);
	wear=clamp(.6+.20*sin(p.x*7.+p.y*6.)+.2*cos(p.z*3.4),0.,1.);
}
void fragment(){
	vec3 tint=COLOR.rgb;
	float lamp=step(1.5,UV.x);
	float rim=1.-abs(dot(NORMAL,VIEW));
	float gloss=rim*rim*rim;
	ALBEDO=tint*mix(.96,1.22,wear);
	METALLIC=.48;
	ROUGHNESS=.31+.26*wear;
	vec3 warm=vec3(1.,.36,.075);
	EMISSION=bounce*(.30+.36*gloss)+warm*(heat*(.16+.61*gloss)+lamp*1.85)+vec3(.19,.23,.29)*gloss+vec3(.02,.018,.015);
}
