import { Avatar } from "./avatar";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { outline, toon } from "../shaders/ink";
import { V } from "../physics/world";
// Perfiles de sastrería y mechones curvos. El eje Y recorre cada pieza.
function profile(rows: number[][], segments = 12) {
  const mesh = new T.LatheGeometry(
    rows.map(([r, y]) => new T.Vector2(r, y)),
    segments,
  );
  const pos = mesh.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const [, , depth = 1, bend = 0] = rows[i % rows.length];
    pos.setZ(i, pos.getZ(i) * depth + bend);
  }
  mesh.computeVertexNormals();
  return mesh;
}
const shapes = {
  vest: profile([
    [0.01, -0.08],
    [0.225, -0.07, 0.64],
    [0.185, 0.1, 0.72],
    [0.198, 0.24, 0.74],
    [0.255, 0.43, 0.68],
    [0.25, 0.51, 0.61],
    [0.126, 0.595, 0.81],
    [0.01, 0.6],
  ]),
  trouser: profile(
    [
      [0.01, -0.45],
      [0.084, -0.43],
      [0.102, -0.36, 1.13],
      [0.092, -0.33],
      [0.112, -0.29],
      [0.128, -0.12],
      [0.109, 0.01],
      [0.01, 0.04],
    ],
    9,
  ),
  boot: profile(
    [
      [0.01, -0.406],
      [0.076, -0.4],
      [0.065, -0.27],
      [0.09, -0.126],
      [0.08, -0.025],
      [0.01, 0],
    ],
    9,
  ),
  lock: profile(
    [
      [0.01, -0.35],
      [0.83, -0.22],
      [1, 0.12, 0.65],
      [0.74, 0.48, 0.6, -0.25],
      [0.41, 0.75, 0.48, -0.64],
      [0.006, 1, 0.4, -1.4],
    ],
    6,
  ),
  collar: profile(
    [
      [0.12, -0.06],
      [0.2, -0.055, 0.93],
      [0.215, 0.012, 0.94],
      [0.187, 0.052, 0.94],
      [0.203, 0.1, 0.92],
      [0.12, 0.115],
    ],
    14,
  ),

  round: new T.SphereGeometry(1, 10, 7),
  tube: new T.CylinderGeometry(0.86, 1, 1, 10),
  tip: new T.ConeGeometry(1, 1, 6),
  belt: new T.BoxGeometry(),
};
function joint(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const o = new T.Group();
  parent.add(o);
  o.position.set(x, y, z);
  return o;
}
function part(
  parent: T.Object3D,
  k: keyof typeof shapes,
  c: number,
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  d: number,
  ink = true,
) {
  const m = new T.Mesh(shapes[k], toon(c));
  parent.add(m);
  m.position.set(x, y, z);
  m.scale.set(a, b, d);
  m.castShadow = true;
  if (ink) m.add(new T.Mesh(shapes[k], outline));
  return m;
}
const navy = 0x182038,
  black = 0x10142a,
  skin = 0xffba87,
  cloth = 0x303856,
  gold = 0xffb93b;
export class Rig {
  avatar?: Avatar;
  useAvatar(avatar: Avatar) {
    this.avatar = avatar;
    this.root.add(avatar.scene);
    this.hips.visible = false;
  }
  root = new T.Group();
  hips = joint(this.root);
  body = joint(this.hips);
  head = joint(this.body, 0, 0.605, 0);
  limbs: T.Group[][] = [];
  tails: T.Group[][] = [];
  phase = 0;
  lean = 0;
  mixer?: T.AnimationMixer;
  clips = new Map<string, T.AnimationAction>();
  playing?: T.AnimationAction;
  constructor(c: number, id = 0) {
    const b = this.body,
      h = this.head;
    const hair = [0x182039, 0xbcd0e3, 0x582b26, 0x113840, 0x452039, 0x201e29][
      id
    ];
    const coat = [0x2c4260, 0x302d54, 0x493549, 0x174951, 0x532440, 0x253834][
      id
    ];
    h.scale.setScalar(0.714);
    part(b, "vest", coat, 0, 0, 0, 1, 1, 1);
    part(b, "tube", black, 0, 0.048, 0, 0.221, 0.105, 0.166);
    part(b, "tube", c, 0, 0.057, 0, 0.225, 0.055, 0.17, false);
    part(b, "collar", c, 0, 0.545, 0, 1, 1, 1).rotation.z = 0.12;
    part(b, "collar", c, 0, 0.525, 0, 0.99, 0.58, 1.07, false).rotation.z =
      -0.15;
    // Insignia solar, costuras del chaleco y bandolera
    part(b, "round", gold, 0, 0.39, -0.168, 0.072, 0.072, 0.014, false);
    part(b, "round", coat, 0.015, 0.407, -0.179, 0.053, 0.053, 0.012, false);
    part(
      b,
      "belt",
      black,
      0,
      0.277,
      -0.165,
      0.057,
      0.648,
      0.021,
      false,
    ).rotation.z = -0.8;
    part(
      b,
      "belt",
      gold,
      0.16,
      0.43,
      -0.185,
      0.067,
      0.046,
      0.018,
      false,
    ).rotation.z = -0.8;
    for (const sign of [-1, 1]) {
      part(
        b,
        "belt",
        0x54748a,
        0.134 * sign,
        0.3,
        -0.122,
        0.02,
        0.26,
        0.022,
        false,
      ).rotation.z = -0.2 * sign;
      part(
        b,
        "belt",
        black,
        0.084 * sign,
        0.35,
        0.151,
        0.038,
        0.41,
        0.027,
        false,
      ).rotation.z = sign * 0.46;
    }
    part(b, "round", 0x563936, 0.17, 0.012, -0.12, 0.095, 0.097, 0.072);
    part(b, "round", gold, 0.17, 0.02, -0.192, 0.017, 0.017, 0.009, false);
    part(h, "round", skin, 0, 0.19, 0, 0.211, 0.261, 0.22);
    part(h, "round", navy, 0, 0.092, 0.037, 0.208, 0.15, 0.217);
    part(h, "round", hair, 0, 0.292, -0.039, 0.254, 0.254, 0.254);
    if (id % 2 === 0) {
      part(h, "round", hair, 0, 0.415, -0.23, 0.149, 0.151, 0.163);
      part(
        h,
        "tube",
        gold,
        0,
        0.408,
        -0.244,
        0.105,
        0.084,
        0.111,
        false,
      ).rotation.x = 1.28;
      for (let i = -1; i < 2; i++)
        part(
          h,
          "lock",
          hair,
          i * 0.047,
          0.413,
          -0.294,
          0.101,
          0.36,
          0.137,
          false,
        ).rotation.set(-1.35, 0.13 * i, 0.21 * i);
    }
    for (let i = 0; i < 13; i++) {
      const t = i * 2.4;
      const spike = part(
        h,
        "lock",
        i % 2 ? hair : new T.Color(hair).multiplyScalar(1.48).getHex(),
        0.17 * Math.cos(t),
        0.395 + 0.045 * Math.sin(i * 7),
        0.15 * Math.sin(t) - 0.07,
        0.114,
        0.206 + (id % 3) * 0.054,
        0.096,
        false,
      );
      spike.rotation.set(-0.6 + Math.sin(t) * 0.63, 0, -0.85 * Math.cos(t));
    }
    part(h, "tube", c, 0, 0.298, 0, 0.25, 0.098, 0.25);
    part(h, "belt", 0xb7caca, 0, 0.3, 0.245, 0.26, 0.087, 0.024, false);
    for (const s of [-1, 1]) {
      part(
        h,
        "belt",
        black,
        0.09 * s,
        0.218,
        0.192,
        0.079,
        0.036,
        0.041,
        false,
      ).rotation.z = s * 0.18;
      const arm = joint(b, s * 0.244, 0.474),
        elbow = joint(arm, 0, -0.32),
        leg = joint(this.hips, s * 0.108, -0.032),
        knee = joint(leg, 0, -0.412);
      this.limbs.push([arm, elbow, leg, knee]);
      part(arm, "round", navy, 0, -0.132, 0, 0.088, 0.206, 0.095);
      part(arm, "round", coat, 0, -0.05, 0, 0.106, 0.132, 0.118);
      part(arm, "tube", c, 0, -0.124, 0, 0.1, 0.041, 0.103, false);
      part(elbow, "boot", black, 0, 0.009, 0, 0.89, 0.7, 0.91);
      part(elbow, "tube", 0xb0c4cd, 0, -0.113, 0, 0.079, 0.137, 0.083, false);
      part(elbow, "tube", gold, 0, -0.205, 0, 0.077, 0.025, 0.081, false);
      part(elbow, "round", black, 0, -0.294, 0.01, 0.066, 0.104, 0.079);
      part(
        elbow,
        "round",
        navy,
        -s * 0.049,
        -0.276,
        0.046,
        0.034,
        0.055,
        0.034,
        false,
      );
      part(leg, "trouser", navy, 0, 0, 0, 0.93, 1, 1);
      part(knee, "boot", cloth, 0, 0, 0, 1, 1, 1);
      for (let i = 0; i < 3; i++)
        part(
          knee,
          "tube",
          0xc4d3db,
          0,
          -0.075 - i * 0.036,
          0,
          0.093,
          0.028,
          0.098,
          false,
        ).rotation.z = 0.09 * s;
      part(knee, "round", black, 0, -0.379, 0.046, 0.084, 0.078, 0.155);
      part(knee, "tube", black, 0, -0.319, 0, 0.085, 0.118, 0.084, false);
      if (s > 0) part(leg, "tube", c, 0, -0.208, 0, 0.123, 0.049, 0.135, false);
      let anchor = joint(h, 0.075 * s, 0.29, -0.206);
      const chain = [];
      for (let i = 0; i < 7; i++) {
        chain.push(anchor);
        part(
          anchor,
          "belt",
          c,
          0,
          0,
          -0.07,
          0.113 - i * 0.009,
          0.013,
          0.16,
          false,
        );
        anchor = joint(anchor, 0, 0, -0.14);
      }
      this.tails.push(chain);
    }
  }
  // Clips opcionales con nombres idle, run, air, charge, strike1..3, cast, throw
  async replace(url: string, external: string[] = []) {
    const [model, ...files] = await Promise.all(
      [url, ...external].map((path) => new GLTFLoader().loadAsync(path)),
    );
    this.avatar?.scene.removeFromParent();
    this.avatar = undefined;
    const box = new T.Box3().setFromObject(model.scene),
      scale = 1.96 / box.getSize(new V()).y;
    model.scene.scale.multiplyScalar(scale);
    model.scene.position.y = -0.9 - box.min.y * scale;
    model.scene.traverse((m) => (m.castShadow = true));
    this.root.add(model.scene);
    this.hips.visible = false;
    this.mixer = new T.AnimationMixer(model.scene);
    for (const f of [model, ...files])
      for (const clip of f.animations)
        this.clips.set(clip.name.toLowerCase(), this.mixer.clipAction(clip));
  }
  update(
    dt: number,
    t: number,
    speed: number,
    air: boolean,
    charge: boolean,
    act: string,
    p: number,
    wall: boolean,
    hurt = 0,
    dash = 0,
    guard = false,
    detail = true,
  ) {
    if (this.avatar) {
      this.hips.visible = !detail;
      this.avatar.scene.visible = detail;
      if (detail) {
        this.avatar.update(
          dt,
          speed,
          air,
          charge,
          act,
          p,
          wall,
          hurt,
          dash,
          guard,
        );
        return;
      }
    }
    const clip =
      this.clips.get(
        act || (charge ? "charge" : air ? "air" : speed > 1 ? "run" : "idle"),
      ) ?? this.clips.get("idle");
    if (clip && clip !== this.playing) {
      this.playing?.fadeOut(0.12);
      clip.reset().fadeIn(0.12).play();
      this.playing = clip;
    }
    this.mixer?.update(dt);
    const damp = (a: number, b: number) => T.MathUtils.damp(a, b, 19, dt);
    this.phase += dt * Math.min(speed, 11) * 1.65;
    const melee = act.startsWith("strike");
    const run = Math.min(1, speed / 6) * (melee && p > 0.05 ? 0 : 1),
      stride = Math.sin(this.phase) * run,
      fast = speed > 8 && !melee;
    const strike = Math.sin(
        Math.PI * T.MathUtils.clamp((p - 0.13) / 0.71, 0, 1),
      ),
      wind = Math.sin(Math.PI * Math.min(1, p * 3));
    const kick = act === "strike3" || act === "strike6" || act === "strike7",
      seal = act === "cast" || charge;
    this.lean = damp(
      this.lean,
      wall ? 1.18 : charge ? 0.23 : run * (fast ? 0.86 : 0.45) + strike * 0.32,
    );
    this.hips.position.y =
      -0.022 +
      0.018 * Math.sin(t * 4) -
      Math.abs(stride) * 0.095 -
      (charge ? 0.13 : 0);
    this.body.rotation.set(
      this.lean - Math.max(0, hurt) * 2.5,
      (act === "strike2" ? 1 : -1) * (strike * 0.38 - wind * 0.29) +
        stride * 0.17,
      stride * 0.1,
    );
    this.hips.rotation.y = damp(
      this.hips.rotation.y,
      kick ? -strike * 0.35 : -stride * 0.15,
    );
    this.hips.rotation.z = damp(
      this.hips.rotation.z,
      kick ? strike * 0.32 : stride * 0.034,
    );
    this.head.rotation.y = -this.body.rotation.y * 0.64;
    this.head.rotation.x = -this.lean * 0.76;
    this.limbs.forEach(([a, e, l, k], i) => {
      const s = i * 2 - 1,
        punch =
          act === (i ? "strike1" : "strike2") ||
          act === (i ? "strike4" : "strike5") ||
          (i && act === "throw");
      a.rotation.z = damp(a.rotation.z, s * (seal ? 0.63 : 0.19 + run * 0.12));
      a.rotation.x = damp(
        a.rotation.x,
        seal
          ? -0.9
          : punch
            ? wind * 0.67 - strike * 1.86
            : fast
              ? 0.6
              : stride * s * 0.95 - 0.21,
      );
      e.rotation.x = damp(
        e.rotation.x,
        seal ? -1.77 : punch ? -1.3 + strike * 1.25 : fast ? -0.21 : -0.65,
      );
      e.rotation.z = damp(e.rotation.z, seal ? -s * 1.65 : 0);
      l.rotation.x = damp(
        l.rotation.x,
        kick && i
          ? -strike * 1.9
          : air && !wall
            ? -0.7 + s * 0.47
            : stride * s - 0.22 - (charge ? 0.37 : 0),
      );
      k.rotation.x = damp(
        k.rotation.x,
        kick && i
          ? 0.13
          : air && !wall
            ? 1.05
            : 0.38 + Math.max(0, -stride * s) * 0.97 + (charge ? 0.72 : 0),
      );
      if (melee) {
        // Guardias asimétricas y extensión directa hacia el contrincante.
        const extend = punch ? strike : 0;
        a.rotation.order = "YXZ";
        a.rotation.y = s * (extend * 0.16 - strike * (kick ? 0.04 : 0.17));
        a.rotation.x = -0.28 - 1.59 * extend + 0.32 * wind;
        a.rotation.z = s * (0.21 - 0.18 * extend);
        e.rotation.x = -1.97 + extend * 1.9;
        e.rotation.z = -s * 0.22 * (1 - extend);
        if (kick && i) {
          l.rotation.order = "YXZ";
          l.rotation.y = 0.25 * strike;
          l.rotation.x = -0.21 - 1.57 * strike - 0.6 * wind;
          k.rotation.x = 0.36 + wind * 1.14 - 0.31 * strike;
        }
      } else {
        a.rotation.y = 0;
        l.rotation.y = 0;
      }
      let lag = -0.49 + run * 0.58;
      this.tails[i].forEach((bone, j) => {
        bone.rotation.x = T.MathUtils.damp(
          bone.rotation.x,
          lag + 0.09 * Math.sin(t * 10 - j * 0.7),
          12,
          dt,
        );
        lag = bone.rotation.x * 0.38;
        bone.rotation.y = damp(
          bone.rotation.y,
          (j === 0 ? s * 0.28 : 0) + 0.105 * Math.sin(7 * t - j * 0.7 + i),
        );
      });
    });
  }
}

// Un lote por geometría y pasada. Se mantienen las jerarquías para calcular las poses.
export function batchRigs(scene: T.Scene, rigs: Rig[]) {
  const fabric = toon(0xffffff);
  fabric.flatShading = false;
  const batches: {
    mesh: T.InstancedMesh;
    items: { rig: Rig; node: T.Mesh }[];
  }[] = [];
  for (const shape of Object.values(shapes))
    for (const edge of [false, true]) {
      const items: { rig: Rig; node: T.Mesh }[] = [];
      for (const rig of rigs)
        rig.hips.traverse((node) => {
          if (
            node instanceof T.Mesh &&
            node.geometry === shape &&
            (node.material === outline) === edge
          ) {
            items.push({ rig, node });
            node.visible = false;
          }
        });
      if (!items.length) continue;
      const mesh = new T.InstancedMesh(
        shape,
        edge ? outline : fabric,
        items.length,
      );
      mesh.frustumCulled = false;
      mesh.castShadow = !edge;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      if (!edge)
        items.forEach(({ node }, i) =>
          mesh.setColorAt(i, (node.material as T.MeshStandardMaterial).color),
        );
      scene.add(mesh);
      batches.push({ mesh, items });
    }

  return () => {
    for (const r of rigs)
      if (r.hips.visible && r.root.visible) r.root.updateMatrixWorld(true);
    for (const { mesh, items } of batches) {
      let count = 0;
      for (const { rig, node } of items) {
        if (!rig.root.visible || !rig.hips.visible) continue;
        mesh.setMatrixAt(count, node.matrixWorld);
        if (mesh.instanceColor)
          mesh.setColorAt(
            count,
            (node.material as T.MeshStandardMaterial).color,
          );
        count++;
      }
      mesh.count = count;
      mesh.visible = count > 0;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}
