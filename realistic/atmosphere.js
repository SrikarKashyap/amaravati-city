import * as T from 'three';
// Retain the photographic environment for reflections; grade the visible sky continuously with solar time.
export function buildAtmosphere(scene){
 let activeStyle=null;const source=scene.background;scene.background=null;
 const uniforms={sky:{value:source},sunDirection:{value:new T.Vector3(.7,.35,-.5).normalize()},warmth:{value:1},night:{value:0},styleAmount:{value:0},styleTop:{value:new T.Color()},styleHorizon:{value:new T.Color()},styleGlow:{value:0},styleCloud:{value:0}};
 const material=new T.ShaderMaterial({uniforms,side:T.BackSide,depthWrite:false,depthTest:false,toneMapped:false,
 vertexShader:`varying vec3 ray;void main(){ray=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}`,
 fragmentShader:`uniform sampler2D sky;uniform vec3 sunDirection;uniform float warmth;uniform float night;uniform float styleAmount;uniform vec3 styleTop;uniform vec3 styleHorizon;uniform float styleGlow;uniform float styleCloud;varying vec3 ray;
 void main(){vec3 d=normalize(ray);vec2 uv=vec2(atan(d.z,d.x)*.159154943+.5,asin(clamp(d.y,-1.,1.))*.318309886+.5);vec3 photo=texture2D(sky,uv).rgb;photo=photo/(photo+vec3(1.));
 float horizon=pow(1.-max(d.y,0.),3.);vec3 cool=mix(vec3(.30,.47,.65),vec3(.74,.82,.87),horizon);vec3 golden=mix(vec3(.37,.48,.61),vec3(.94,.78,.54),horizon);
 vec3 color=mix(cool,golden,warmth);float clouds=dot(photo,vec3(.21,.72,.07));color*=.88+clouds*.28;
 float alignment=max(0.,dot(d,sunDirection));float glow=pow(alignment,18.)*.38+pow(alignment,180.)*.8+pow(alignment,4000.)*2.;color+=vec3(1.,.72,.35)*glow*warmth;color=mix(color,vec3(.018,.032,.060),night);vec3 styled=mix(styleTop,styleHorizon,horizon);styled*=1.-styleCloud*.35+clouds*styleCloud;styled+=vec3(1.,.79,.55)*glow*styleGlow;color=mix(color,styled,styleAmount);gl_FragColor=vec4(color,1.);}`});
 const sky=new T.Mesh(new T.SphereGeometry(1,24,16),material);sky.frustumCulled=false;sky.renderOrder=-1000;scene.add(sky);
 return {setStyle(style){activeStyle=style;uniforms.styleAmount.value=style?1:0;if(style){uniforms.styleTop.value.setHex(style.top).convertLinearToSRGB();uniforms.styleHorizon.value.setHex(style.horizon).convertLinearToSRGB();uniforms.styleGlow.value=style.glow;uniforms.styleCloud.value=style.cloud;}},update(camera,day){sky.position.copy(camera.position);const a=(day-6)/14*Math.PI;uniforms.sunDirection.value.set(-550*Math.cos(a),Math.max(40,Math.sin(a)*700),-300).normalize();if(activeStyle?.direction)uniforms.sunDirection.value.fromArray(activeStyle.direction).normalize();uniforms.warmth.value=T.MathUtils.smoothstep(day,15.5,18.2);uniforms.night.value=T.MathUtils.smoothstep(day,18.8,20.);}};
}
