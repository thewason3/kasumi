import { village, loadVillage } from "./village";
import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import { toon, field } from "../shaders/ink";
export const V = T.Vector3,
  scene = new T.Scene();
export let world: R.World;
export const river = (z: number) => -9 + 3 * Math.sin(z * 0.13);
export function height(x: number, z: number) {
  if (village) return 0;
  const bank = T.MathUtils.smoothstep(Math.abs(x - river(z)), 2, 7);
  return (
    -1.25 +
    bank *
      (2.1 +
        (0.85 * Math.sin(0.14 * x) +
          1.1 * Math.sin(z * 0.16) +
          1.6 * Math.cos(0.09 * (x + z))) *
          Math.min(1, Math.hypot(x, z) / 42))
  );
}
export function ray(
  p: T.Vector3,
  d: T.Vector3,
  len: number,
  exclude?: R.RigidBody,
  all = false,
) {
  return world.castRayAndGetNormal(
    new R.Ray(p, d),
    len,
    true,
    all ? undefined : R.QueryFilterFlags.ONLY_FIXED,
    undefined,
    undefined,
    exclude,
  );
}
let seed = 134;
export function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
export type Tree = { base: T.Vector3; r: number; top: number };
export const trees: Tree[] = [];
export const trunkByCollider = new Map<number, Tree>();
export const trunks: T.Vector3[] = [];
export const sun = new T.DirectionalLight(0xffebba, 2.25);
export const spawns = village
  ? [
      [0, 33],
      [4, 9],
      [23, 0],
      [-23, -1],
      [2, -12],
      [-16, -17],
    ]
  : [
      [0, 24],
      [4, 8],
      [14, 3],
      [-22, -4],
      [6, -24],
      [-19, -20],
    ];
export async function createWorld() {
  await R.init();
  world = new R.World({ x: 0, y: -24, z: 0 });
  scene.fog = new T.FogExp2(0xffebc8, village ? 0.01 : 0.016);
  scene.add(
    new T.HemisphereLight(0xfffaff, 0xadc3cf, 1.68),
    sun,
    sun.target,
    new T.Mesh(new T.SphereGeometry(230, 32, 20), field("sky")),
  );
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -32,
    right: 32,
    top: 32,
    bottom: -32,
    near: 0.2,
    far: 110,
  });
  sun.shadow.normalBias = 0.045;
  if (village) {
    world.createCollider(
      R.ColliderDesc.cuboid(85, 1, 85).setTranslation(0, -1, 0).setFriction(0),
    );
    await loadVillage(scene, world);
    world.step();
    return;
  }
  const n = 160,
    g = new T.PlaneGeometry(n, n, n, n).rotateX(-Math.PI / 2),
    pos = g.attributes.position,
    H = new Float32Array(pos.count),
    colors = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      y = height(x, z);
    pos.setY(i, y);
    H[(x + 80) * 161 + z + 80] = y;
    colors.push(
      ...new T.Color(
        y < 0.18
          ? 0xe0bb7a
          : Math.abs(x - 2 * Math.sin(z * 0.28)) < 2.25
            ? 0xd8a76c
            : 0x91bc59,
      )
        .multiplyScalar(0.88 + rand() * 0.2)
        .toArray(),
    );
  }
  g.computeVertexNormals();
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const ground = new T.Mesh(
    g,
    Object.assign(toon(0xfffffe), { vertexColors: true }),
  );
  ground.receiveShadow = true;
  scene.add(ground);
  world.createCollider(
    R.ColliderDesc.heightfield(
      n,
      n,
      H,
      new V(n, 1, n),
      R.HeightFieldFlags.FIX_INTERNAL_EDGES,
    ),
  );
  const w = new T.PlaneGeometry(11, 160, 1, 160).rotateX(-Math.PI / 2);
  for (let i = 0; i < w.attributes.position.count; i++)
    w.attributes.position.setX(
      i,
      w.attributes.position.getX(i) + river(w.attributes.position.getZ(i)),
    );
  scene.add(new T.Mesh(w, field("river")));
  const shapes = {
    rock: new T.DodecahedronGeometry(1, 0),
    crown: new T.DodecahedronGeometry(1, 0),
    top: new T.CylinderGeometry(1, 1, 1, 16),
    wood: new T.CylinderGeometry(0.8, 1, 1, 10),
    box: new T.BoxGeometry(),
    leaf: new T.ConeGeometry(1, 1, 4),
  };
  const groups = new Map<string, T.Matrix4[]>();
  function prop(
    type: keyof typeof shapes,
    c: number,
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    d: number,
    roll = 0,
    yaw = 0,
  ) {
    const key = type + " " + c;
    if (!groups.has(key)) groups.set(key, []);
    groups
      .get(key)!
      .push(
        new T.Matrix4().compose(
          new V(x, y, z),
          new T.Quaternion().setFromEuler(new T.Euler(0, yaw, roll)),
          new V(a, b, d),
        ),
      );
  }
  function block(
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    c: number,
    color: number,
  ) {
    prop("box", color, x, y, z, a, b, c);
    world.createCollider(
      R.ColliderDesc.cuboid(a / 2, b / 2, c / 2)
        .setFriction(0)
        .setTranslation(x, y, z),
    );
  }
  for (let i = 0; i < 220; i++) {
    const x = rand() * 144 - 72,
      z = rand() * 144 - 72,
      y = height(x, z);
    if (
      Math.abs(x) < 5 ||
      Math.abs(x - river(z)) < 6 ||
      Math.abs(z) < 4 ||
      spawns.some(([a, b]) => Math.hypot(a - x, b - z) < 4)
    )
      continue;
    const r = 1 + rand() * 1.3,
      h = 8 + rand() * 8;
    trunks.push(new V(x, y, z));
    const tree = { base: new V(x, y, z), r: r * 0.94, top: y + h };
    trees.push(tree);
    // El disco de apoyo coincide con la cara superior del cilindro físico.
    prop("top", 0x643e2b, x, tree.top - 0.14, z, tree.r, 0.28, tree.r);
    prop(
      "top",
      0xffc461,
      x,
      tree.top - 0.074,
      z,
      tree.r + 0.012,
      0.057,
      tree.r + 0.012,
    );
    prop("top", 0xd39357, x, tree.top, z, tree.r * 0.9, 0.014, tree.r * 0.9);
    prop(
      "top",
      0x9b603c,
      x,
      tree.top + 0.008,
      z,
      tree.r * 0.62,
      0.01,
      tree.r * 0.62,
    );
    prop(
      "top",
      0xe3ac6b,
      x,
      tree.top + 0.016,
      z,
      tree.r * 0.55,
      0.01,
      tree.r * 0.55,
    );
    prop("wood", 0x684336, x, y + h / 2 - 1, z, r, h + 2, r);
    const trunk = world.createCollider(
      R.ColliderDesc.cylinder(h / 2 + 1, r * 0.94)
        .setFriction(0)
        .setTranslation(x, y + h / 2 - 1, z),
    );
    trunkByCollider.set(trunk.handle, tree);
    for (let j = 0; j < 6; j++) {
      const t = j * 1.047,
        s = Math.sin(t),
        c = Math.cos(t);
      prop(
        "wood",
        0x593832,
        x + s * r,
        y + 0.42,
        z + c * r,
        0.45,
        2.3,
        0.48,
        0.64,
        t - Math.PI / 2,
      );
      prop(
        "wood",
        0x583935,
        x + 2 * s,
        y + h - 2,
        z + 2 * c,
        0.49,
        6,
        0.51,
        1,
        t - Math.PI / 2,
      );
      prop(
        "crown",
        [0x277461, 0x599d42, 0x90bb49, 0x387f46, 0x3a8753, 0x659f3e][j],
        x + 3 * s,
        y + h - 2.45 + rand() * 0.66,
        z + 3 * c,
        3.8,
        1.54,
        3.9,
        0.1,
        t,
      );
    }
  }
  for (let i = 0; i < 105; i++) {
    const x = rand() * 124 - 62,
      z = rand() * 124 - 62,
      r = 0.6 + rand() * 2;
    if (
      Math.abs(x) < 5 ||
      Math.abs(z) < 4 ||
      spawns.some(([a, b]) => Math.hypot(a - x, b - z) < 4)
    )
      continue;
    const y = height(x, z);
    prop("rock", 0x697678, x, y, z, r, r * 0.86, r, 0.15, x);
    world.createCollider(
      R.ColliderDesc.ball(r * 0.83)
        .setFriction(0)
        .setTranslation(x, y, z),
    );
  }
  for (let i = 0; i < 11000; i++) {
    const x = rand() * 112 - 56,
      z = rand() * 112 - 56,
      y = height(x, z);
    if (y < 0.2 || Math.abs(x - 2 * Math.sin(z * 0.28)) < 2.4) continue;
    prop(
      "leaf",
      i % 3 ? 0x73a33f : 0xc5d955,
      x,
      y + 0.1,
      z,
      0.11,
      0.23 + rand() * 0.5,
      0.11,
      rand() - 0.5,
    );
  }
  // Pasarela, pórticos lacados y restos del santuario
  for (let i = -15; i <= 15; i++)
    block(-9 + i * 0.52, 0.47, 0, 0.515, 0.36, 4, i % 2 ? 0x965742 : 0xaf704e);
  for (const s of [-1, 1]) {
    for (let i = -2; i <= 2; i++)
      block(-9 + i * 3, 0.95, s * 1.86, 0.24, 1.7, 0.24, 0xad3522);
    block(-9, 1.5, s * 1.86, 13, 0.17, 0.19, 0xb72f17);
    for (const z of [12, -9]) {
      block(s * 3, 3, z, 0.63, 8, 0.63, 0xb9321d);
      block(s * 3, 1, z, 0.85, 2, 0.85, 0x323042);
      block(s * 3, 6.9, z, 1, 0.36, 1, 0xeba447);
    }
    for (let i = 0; i < 5; i++)
      block(s * 8, 1.5, -6 - i * 2, 2, 5 + (i % 3), 1.96, 0x7b8281);
  }
  for (const z of [12, -9]) {
    block(0, 7.32, z, 10, 0.55, 1, 0x302d3c);
    block(0, 6.87, z, 9, 0.37, 0.73, 0xd74421);
    block(0, 5.92, z, 8, 0.32, 0.43, 0xc2381c);
    prop("box", 0x342a35, 0, 6.33, z, 0.86, 1.4, 0.83);
    prop("box", 0xffbc44, 0, 6.34, z + 0.43, 0.36, 0.36, 0.04, 0.78);
  }
  for (let i = 0; i < 42; i++) {
    const t = i * 2.4;
    prop(
      "rock",
      0x62888a,
      85 * Math.sin(t),
      0,
      85 * Math.cos(t),
      15,
      13 + rand() * 26,
      18,
      0.1,
    );
    prop(
      "rock",
      0xfff8e7,
      74 * Math.sin(t),
      24 + rand() * 9,
      74 * Math.cos(t),
      11,
      3,
      6,
    );
  }
  for (const [key, list] of groups) {
    const [type, c] = key.split(" "),
      m = new T.InstancedMesh(
        shapes[type as keyof typeof shapes],
        toon(+c),
        list.length,
      );
    list.forEach((v, i) => m.setMatrixAt(i, v));
    if (type === "crown")
      list.forEach((matrix, index) => {
        const center = new V().setFromMatrixPosition(matrix);
        center.y *= 2;
        foliage.push({ mesh: m, matrix, index, center, hidden: false });
      });
    m.name = type;
    m.receiveShadow = type !== "leaf";
    m.castShadow = type !== "leaf";
    scene.add(m);
  }
  world.step();
}

// Comprimir la copa solo si corta la línea de visión. El eje vertical
// se amplía porque las hojas forman elipsoides bajos y anchos.
const foliage: {
  mesh: T.InstancedMesh;
  matrix: T.Matrix4;
  index: number;
  center: T.Vector3;
  hidden: boolean;
}[] = [];
const sight = new T.Line3(),
  near = new V(),
  small = new T.Matrix4(),
  tiny = new V(0.001, 0.001, 0.001);
export function clearCanopy(p: T.Vector3, eye: T.Vector3) {
  sight.start.copy(p).setY(2 * p.y);
  sight.end.copy(eye).setY(2 * eye.y);
  for (const leaf of foliage) {
    sight.closestPointToPoint(leaf.center, true, near);
    const hidden =
      near.distanceToSquared(leaf.center) < (leaf.hidden ? 24 : 20);
    if (hidden === leaf.hidden) continue;
    leaf.hidden = hidden;
    leaf.mesh.setMatrixAt(
      leaf.index,
      hidden ? small.copy(leaf.matrix).scale(tiny) : leaf.matrix,
    );
    leaf.mesh.instanceMatrix.needsUpdate = true;
  }
}
