import * as T from "three";
const paints = new Map<number, T.MeshStandardMaterial>();
export function toon(color: number) {
  if (!paints.has(color)) {
    const m = new T.MeshStandardMaterial({
      color,
      roughness: 1,
      flatShading: true,
    });
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 float nl=dot(normal,normalize(mat3(viewMatrix)*vec3(.6,1.,.35)));
 vec3 inkLight=mix(vec3(.68,.76,.9),vec3(1.08,1.03,.95),smoothstep(.24,.28,nl));
 outgoingLight=inkLight*(outgoingLight*.72+diffuseColor.rgb*.28);
 #include <opaque_fragment>`,
      );
    };
    paints.set(color, m);
  }
  return paints.get(color)!;
}
export const outline = new T.ShaderMaterial({
  side: T.BackSide,
  vertexShader: `void main(){
 vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);
 v.xyz+=normalize(normalMatrix*mat3(instanceMatrix)*normal)*.014;
 gl_Position=projectionMatrix*v;}`,
  fragmentShader: "void main(){gl_FragColor=vec4(.034,.05,.097,1.);}",
});
export const clock = { value: 0 };
export function field(mode: "river" | "zone" | "aura" | "sky") {
  return new T.ShaderMaterial({
    name: mode,
    transparent: mode !== "sky",
    side: T.DoubleSide,
    depthWrite: mode === "river",
    uniforms: { t: clock },
    vertexShader: `uniform float t;varying vec3 p; varying vec2 u;
 void main(){u=uv;vec3 v=position;
 ${mode === "aura" ? "v.xz*=1.+.12*sin(v.y*12.-t*8.+v.x*4.);" : ""}
 p=(modelMatrix*vec4(v,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform float t; varying vec3 p; varying vec2 u;
 void main(){${
   {
     zone: `float a=fract(p.y*.24-t*.28+.09*sin(p.x+p.z+t));float b=sin((u.x*120.+u.y*6.)*6.283);
 gl_FragColor=vec4(.84,.27,.64,.13+.18*step(.92,a)+.09*step(.96,b)+.25*exp(-abs(p.y-1.)*.42));`,
     river: `float f=sin(p.x*7.+sin(p.z*2.+t)*2.+t*2.)+sin(p.z*6.+p.x*3.+t*3.);gl_FragColor=vec4(mix(vec3(.13,.66,.75),vec3(.76,1.,1.),smoothstep(1.61,1.78,f)),.83);`,
     aura: `gl_FragColor=vec4(.14,.75,1.,.08+.12*sin(25.*u.y-t*9.+sin(u.x*30.))); `,
     sky: `vec3 d=normalize(p-cameraPosition);gl_FragColor=vec4(mix(vec3(1.,.92,.73),vec3(.24,.69,.96),smoothstep(-.06,.5,d.y))+vec3(.35,.27,.17)*smoothstep(.994,.996,dot(d,normalize(vec3(-.44,.32,-1.)))),1.);`,
   }[mode]
 }}`,
  });
}
