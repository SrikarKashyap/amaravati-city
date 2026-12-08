import * as T from 'three';
// Retain the photographic environment for reflections; grade the visible sky continuously with solar time.
export function buildAtmosphere(scene){
 const source=scene.background;scene.background=null;
 const uniforms={sky:{value:source},sunDirection:{value:new T.Vector3(.7,.35,-.5).normalize()},warmth:{value:1},night:{value:0}};
 const material=new T.ShaderMaterial({uniforms,side:T.BackSide,depthWrite:false,depthTest:false,toneMapped:false,
 vertexShader:`varying vec3 ray;void main(){ray=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}`,
 fragmentShader:`uniform sampler2D sky;uniform vec3 sunDirection;uniform float warmth;uniform float night;varying vec3 ray;
 void main(){vec3 d=normalize(ray);vec2 uv=vec2(atan(d.z,d.x)*.159154943+.5,asin(clamp(d.y,-1.,1.))*.318309886+.5);vec3 photo=texture2D(sky,uv).rgb;photo=photo/(photo+vec3(1.));
 float horizon=pow(1.-max(d.y,0.),3.);vec3 cool=mix(vec3(.38,.52,.65),vec3(.77,.83,.88),horizon);vec3 golden=mix(vec3(.42,.51,.58),vec3(.98,.76,.42),horizon);
 vec3 color=mix(cool,golden,warmth);float clouds=dot(photo,vec3(.21,.72,.07));color*=.83+clouds*.37;
 float alignment=max(0.,dot(d,sunDirection));float glow=pow(alignment,18.)*.38+pow(alignment,180.)*.8+pow(alignment,4000.)*2.;color+=vec3(1.,.72,.35)*glow*warmth;color=mix(color,vec3(.018,.032,.060),night);gl_FragColor=vec4(color,1.);}`});
 const sky=new T.Mesh(new T.SphereGeometry(1,24,16),material);sky.frustumCulled=false;sky.renderOrder=-1000;scene.add(sky);
 return {update(camera,day){sky.position.copy(camera.position);const a=(day-6)/14*Math.PI;uniforms.sunDirection.value.set(-550*Math.cos(a),Math.max(40,Math.sin(a)*700),-300).normalize();uniforms.warmth.value=T.MathUtils.smoothstep(day,15.5,18.2);uniforms.night.value=T.MathUtils.smoothstep(day,18.8,20.);}};
}
