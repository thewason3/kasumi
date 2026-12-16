import * as T from "three";
import { scene, V } from "../physics/world";
const count = 1100,
  mesh = new T.InstancedMesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      name: "embers",
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 coord;varying vec3 tint;
       void main(){
         coord=position.xy;tint=instanceColor;
         vec4 center=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
         center.xy+=coord*instanceMatrix[0][0];
         gl_Position=projectionMatrix*center;
       }`,
      fragmentShader: `varying vec2 coord;varying vec3 tint;
       void main(){
         float d=length(coord);
         float halo=1.-smoothstep(.12,1.,d);
         vec3 hot=mix(tint,vec3(1.),.64*(1.-smoothstep(0.,.42,d)));
         gl_FragColor=vec4(hot,halo*.89);
         #include <colorspace_fragment>
       }`,
    }),
    count,
  );
const pool = Array.from({ length: count }, () => ({
  p: new V(),
  v: new V(),
  size: 0,
  life: 0,
  color: new T.Color(),
}));
let index = 0;
scene.add(mesh);
mesh.frustumCulled = false;
mesh.setColorAt(0, new T.Color());
mesh.renderOrder = 2;
export function burst(
  p: T.Vector3,
  color: number,
  n: number,
  speed: number,
  size: number,
  life = 0.38,
  lift = 1,
  radius = 0.12,
) {
  for (let j = 0; j < n; j++) {
    const a = pool[index++ % count];
    a.p
      .randomDirection()
      .multiplyScalar(radius * Math.random())
      .add(p);
    a.v.randomDirection().multiplyScalar(speed * Math.random());
    a.v.y += lift;
    a.size = size * (0.4 + Math.random());
    a.color.set(color);
    a.life = life * (0.5 + Math.random() * 0.5);
  }
}
const dummy = new T.Object3D();
export function particles(dt: number) {
  let i = 0;
  for (const a of pool)
    if ((a.life -= dt) > 0) {
      dummy.position.copy(a.p.addScaledVector(a.v, dt));
      dummy.scale.setScalar(a.size * Math.min(1, a.life * 6));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i++, a.color);
    }
  mesh.count = i;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

// Anillos de choque y arcos de ataque reutilizables.
const ringGeo = new T.RingGeometry(0.92, 1, 40);
const arcGeo = new T.RingGeometry(0.83, 1, 28, 1, -1.22, 2.44);
const waves = Array.from({ length: 24 }, () => {
  const obj = new T.Mesh(
    ringGeo,
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  obj.visible = false;
  scene.add(obj);
  return { obj, life: 0, total: 1, scale: 1 };
});
let wi = 0;
export function ripple(
  p: T.Vector3,
  color: number,
  radius: number,
  seconds: number,
  dir?: T.Vector3,
  tilt = 0,
) {
  const w = waves[wi++ % waves.length];
  w.scale = radius;
  w.total = w.life = seconds;
  const o = w.obj;
  o.position.copy(p);
  o.material.color.setHex(color);
  o.material.opacity = 1;
  o.visible = true;
  o.geometry = dir ? arcGeo : ringGeo;
  o.scale.setScalar(0.01);
  o.rotation.set(-Math.PI / 2, dir ? Math.atan2(-dir.z, dir.x) : 0, 0, "YXZ");
  if (tilt) o.rotateX(tilt);
}
export function updateWaves(seconds: number) {
  for (const w of waves)
    if (w.life > 0) {
      w.life = Math.max(0, w.life - seconds);
      const f = w.life / w.total;
      w.obj.scale.setScalar((1 - 0.88 * f * f) * w.scale);
      w.obj.material.opacity = f;
      w.obj.visible = f > 0;
    }
}
// Mantener estable el número de luces evita recompilar los shaders al disparar.
export const ember = new T.PointLight(0xff611c, 0, 11);
scene.add(ember);
