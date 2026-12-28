shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never;
uniform float opacity=0.0;
uniform float phase=0.0;
void vertex(){
	MODELVIEW_MATRIX=VIEW_MATRIX*mat4(INV_VIEW_MATRIX[0]*length(MODEL_MATRIX[0].xyz), INV_VIEW_MATRIX[1]*length(MODEL_MATRIX[1].xyz), INV_VIEW_MATRIX[2], MODEL_MATRIX[3]);
}
void fragment(){
	vec2 p=UV*2.-1.;
	float r=length(p);
	float a=atan(p.y,p.x);
	float cloud=r+.07*sin(a*5.+phase)+.043*cos(a*9.-phase)+.025*sin(a*15.+phase);
	ALBEDO=mix(vec3(.085,.10,.145),vec3(.46,.39,.34),smoothstep(-.8,.91,-p.y));
	ALPHA=opacity*(1.-smoothstep(.18,.98,cloud));
}
