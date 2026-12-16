import * as T from "three";
import { scene, V } from "../physics/world";
const count = 1100,
  mesh = new T.InstancedMesh(
    new T.OctahedronGeometry(),
    new T.MeshBasicMaterial(),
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
