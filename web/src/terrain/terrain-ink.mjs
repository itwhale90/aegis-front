import * as T from '../../../assets/three/three.module.min.js';

// One lit scene and its orthographic depth buffer feed all four treatments.
export function inkStudy(renderer,views){
 const w=640,h=512;
 const target=new T.WebGLRenderTarget(w,h,{depthTexture:new T.DepthTexture(w,h),magFilter:T.NearestFilter,minFilter:T.NearestFilter});
 const outputs=views?.map(view=>{
  const c=document.createElement('canvas');
  c.width=w;c.height=h;view.append(c);return c.getContext('2d');
 });
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const shader=new T.ShaderMaterial({
  depthTest:false,depthWrite:false,
  uniforms:{resolution:{value:new T.Vector2(w,h)},lit:{value:target.texture},depthMap:{value:target.depthTexture},pixel:{value:0},ink:{value:0},weight:{value:1},scale:{value:2},depthScale:{value:70}},
  vertexShader:`varying vec2 vUv;
  void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 vUv;
  uniform sampler2D lit,depthMap;
  uniform vec2 resolution;
  uniform float pixel,ink,weight,scale,depthScale;
  float depth(vec2 p){return texture2D(depthMap,p).x*depthScale;}
  void main(){
   vec2 size=resolution;
   float stepSize=mix(1.,scale,pixel);
   vec2 p=(floor(vUv*size/stepSize)+.5)*stepSize/size;
   vec4 col=texture2D(lit,p);
   if(pixel>.5){
    // Keep thin lane markings visible across sampling phases.
    vec2 d=(stepSize-1.)*.5/size;
    col=.25*(texture2D(lit,p+d)+texture2D(lit,p-d)+texture2D(lit,p+vec2(d.x,-d.y))+texture2D(lit,p+vec2(-d.x,d.y)));
    // Quantise in display space to keep the shadow colours distinct.
    vec3 rgb=sqrt(col.rgb);
    rgb=floor(rgb*18.+.5)/18.;
    col.rgb=rgb*rgb;
   }
   if(ink>.5){
    vec2 r=vec2(stepSize,0.)/size;
    float z=depth(p);
    float nearZ=min(min(depth(p+r),depth(p-r)),min(depth(p+r.yx),depth(p-r.yx)));
    vec2 wide=vec2(weight,0.)/size;
    float outer=min(min(depth(p+wide),depth(p-wide)),min(depth(p+wide.yx),depth(p-wide.yx)));
    float edge=max(smoothstep(.065,.19,z-outer),smoothstep(.07,.21,z-nearZ)*weight/3.);
    if(weight<1.5)edge*=.76;
    col=mix(col,vec4(.006,.009,.018,1.),edge*.91);
   }
   gl_FragColor=col;
   #include <colorspace_fragment>
  }`
 });
 scene.add(new T.Mesh(new T.PlaneGeometry(2,2),shader));
 function paint(world,eye,panel){
  if(!outputs){
   const {width,height}=renderer.domElement;
   target.setSize(width,height);
   shader.uniforms.resolution.value.set(width,height);
  }
  renderer.setRenderTarget(target);renderer.render(world,eye);renderer.setRenderTarget(null);
  shader.uniforms.depthScale.value=eye.far-eye.near;
  if(!outputs){
   shader.uniforms.weight.value=2;
   shader.uniforms.ink.value=1;
   renderer.render(scene,camera);
   return;
  }
  shader.uniforms.weight.value=Number(document.querySelector('#weight').value);
  shader.uniforms.scale.value=Number(document.querySelector('#pixel').value);
  outputs.forEach((ctx,i)=>{
   if(panel!==undefined&&panel!==i)return;
   const style=panel===undefined?i:1; // Angle study keeps every view at C2.
   shader.uniforms.pixel.value=style>=2?1:0;
   shader.uniforms.ink.value=style%2;
   renderer.render(scene,camera);
   ctx.clearRect(0,0,w,h);ctx.drawImage(renderer.domElement,0,0);
  });
 }
 paint.dispose=()=>{target.dispose();shader.dispose();scene.children[0].geometry.dispose();};
 return paint;
}
