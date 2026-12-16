import * as T from "three";
// El modo compatible rasteriza la misma piel ponderada de Blender en espacio local.
const cache = new WeakMap<
  T.SkinnedMesh,
  {
    positions: T.BufferAttribute;
    normals: T.BufferAttribute;
    matrices: Float32Array;
  }
>();
const mat = new T.Matrix4();
export function deform(mesh: T.SkinnedMesh) {
  const g = mesh.geometry.attributes,
    skeleton = mesh.skeleton;
  let state = cache.get(mesh);
  if (!state) {
    const attr = () =>
      new T.BufferAttribute(new Float32Array(3 * g.position.count), 3);
    state = {
      positions: attr(),
      normals: attr(),
      matrices: new Float32Array(16 * skeleton.bones.length),
    };
    cache.set(mesh, state);
  }
  const { positions, normals, matrices: m } = state;
  for (let j = 0; j < skeleton.bones.length; j++) {
    mat
      .multiplyMatrices(mesh.bindMatrixInverse, skeleton.bones[j].matrixWorld)
      .multiply(skeleton.boneInverses[j])
      .multiply(mesh.bindMatrix);
    mat.toArray(m, 16 * j);
  }
  const pos = g.position,
    normal = g.normal,
    weight = g.skinWeight,
    index = g.skinIndex;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i),
      a = normal.getX(i),
      b = normal.getY(i),
      c = normal.getZ(i);
    let px = 0,
      py = 0,
      pz = 0,
      nx = 0,
      ny = 0,
      nz = 0;
    for (let j = 0; j < 4; j++) {
      const w = weight.getComponent(i, j);
      if (w === 0) break;
      const k = index.getComponent(i, j) * 16;
      px += w * (m[k] * x + m[k + 4] * y + m[k + 8] * z + m[k + 12]);
      py += w * (m[k + 1] * x + m[k + 5] * y + m[k + 9] * z + m[k + 13]);
      pz += w * (m[k + 2] * x + m[k + 6] * y + m[k + 10] * z + m[k + 14]);
      nx += w * (m[k] * a + m[k + 4] * b + m[k + 8] * c);
      ny += w * (m[k + 1] * a + m[k + 5] * b + m[k + 9] * c);
      nz += w * (m[k + 2] * a + m[k + 6] * b + m[k + 10] * c);
    }
    positions.setXYZ(i, px, py, pz);
    normals.setXYZ(i, nx, ny, nz);
  }
  return state;
}
