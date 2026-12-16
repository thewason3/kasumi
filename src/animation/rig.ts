import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { outline, toon } from "../shaders/ink";
import { V } from "../physics/world";
const shapes = {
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
  root = new T.Group();
  hips = joint(this.root);
  body = joint(this.hips);
  head = joint(this.body, 0, 0.63, 0);
  limbs: T.Group[][] = [];
  tails: T.Group[][] = [];
  phase = 0;
  lean = 0;
  mixer?: T.AnimationMixer;
  clips = new Map<string, T.AnimationAction>();
  playing?: T.AnimationAction;
  constructor(c: number) {
    const b = this.body,
      h = this.head;
    part(b, "tube", navy, 0, 0.26, 0, 0.264, 0.54, 0.166).rotation.z = Math.PI;
    part(b, "round", cloth, 0, 0.4, 0, 0.308, 0.23, 0.19);
    part(b, "tube", c, 0, 0.045, 0, 0.253, 0.133, 0.189);
    part(b, "tube", black, 0, -0.043, 0, 0.25, 0.069, 0.18);
    part(b, "belt", 0x885039, 0.19, -0.04, -0.15, 0.18, 0.19, 0.12);
    part(b, "tube", c, 0, 0.596, 0, 0.267, 0.19, 0.24);
    part(
      b,
      "belt",
      gold,
      0,
      0.35,
      -0.193,
      0.124,
      0.124,
      0.02,
      false,
    ).rotation.z = 0.785;
    part(h, "round", skin, 0, 0.175, 0, 0.209, 0.254, 0.215);
    part(h, "round", navy, 0, 0.094, 0.037, 0.207, 0.144, 0.21);
    part(h, "round", black, 0, 0.278, -0.032, 0.254, 0.237, 0.255);
    for (let i = 0; i < 13; i++) {
      const t = i * 2.4;
      const spike = part(
        h,
        "tip",
        i % 2 ? navy : black,
        0.17 * Math.cos(t),
        0.46 + 0.05 * Math.sin(i * 7),
        0.15 * Math.sin(t) - 0.07,
        0.114,
        0.32,
        0.13,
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
      const arm = joint(b, s * 0.292, 0.45),
        elbow = joint(arm, 0, -0.32),
        leg = joint(this.hips, s * 0.131, -0.04),
        knee = joint(leg, 0, -0.385);
      this.limbs.push([arm, elbow, leg, knee]);
      part(arm, "round", navy, 0, -0.122, 0, 0.12, 0.227, 0.127);
      part(arm, "tube", c, 0, -0.21, 0, 0.121, 0.066, 0.125);
      part(elbow, "tube", 0xe6d6bc, 0, -0.123, 0, 0.074, 0.265, 0.08);
      part(elbow, "round", black, 0, -0.285, 0, 0.09, 0.114, 0.11);
      part(leg, "round", navy, 0, -0.194, 0, 0.143, 0.265, 0.146);
      part(knee, "tube", cloth, 0, -0.154, 0, 0.096, 0.34, 0.095);
      for (let i = 0; i < 3; i++)
        part(
          knee,
          "tube",
          0xeadabe,
          0,
          -0.08 - 0.034 * i,
          0,
          0.107,
          0.027,
          0.105,
          false,
        );
      part(knee, "round", black, 0, -0.37, 0.045, 0.114, 0.088, 0.168);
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
          0.09 - i * 0.006,
          0.027,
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
  ) {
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
    this.phase += dt * speed * 1.65;
    const run = Math.min(1, speed / 6),
      stride = Math.sin(this.phase) * run,
      fast = speed > 8;
    const strike = Math.sin(
        Math.PI * T.MathUtils.clamp((p - 0.22) * 1.5, 0, 1),
      ),
      wind = Math.sin(Math.PI * Math.min(1, p * 3));
    const kick = act === "strike3",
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
      this.lean,
      (act === "strike2" ? -1 : 1) * (strike * 0.94 - wind * 0.39) +
        stride * 0.17,
      stride * 0.1,
    );
    this.head.rotation.x = -this.lean * 0.76;
    this.limbs.forEach(([a, e, l, k], i) => {
      const s = i * 2 - 1,
        punch = act === (i ? "strike1" : "strike2") || (i && act === "throw");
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
            : stride * s - 0.21 - (charge ? 0.37 : 0),
      );
      k.rotation.x = damp(
        k.rotation.x,
        kick && i
          ? 0.13
          : air && !wall
            ? 1.05
            : 0.33 + Math.max(0, -stride * s) * 0.97 + (charge ? 0.72 : 0),
      );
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
        edge ? outline : toon(0xffffff),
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
  const hidden = new T.Matrix4().makeTranslation(0, -1000, 0);
  return () => {
    for (const r of rigs) r.root.updateMatrixWorld(true);
    for (const { mesh, items } of batches) {
      items.forEach(({ rig, node }, i) =>
        mesh.setMatrixAt(
          i,
          rig.root.visible && rig.hips.visible ? node.matrixWorld : hidden,
        ),
      );
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}
