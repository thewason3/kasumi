import * as T from "three";
import {
  GLTFLoader,
  type GLTF,
} from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { ninjas } from "../combat/ninjas";

// Una descarga. SkeletonUtils crea poses independientes sin duplicar los clips.
const loader = new GLTFLoader();
export async function roster() {
  const data = await loader.loadAsync(
    import.meta.env.BASE_URL + "models/kasumi.glb?v=2.3",
  );
  for (const clip of data.animations) clip.optimize();
  return data;
}
const base = [
  0xe43438, 0x932236, 0xff7143, 0x263655, 0x485f80, 0x17203e, 0x35476d,
  0xffbc91,
];
const colors = [
  [0x9c3033, 0x61232c, 0xaa6a48, 0x27303c, 0x516176, 0, 0, 0xdca07d],
  [0x664f77, 0x41334f, 0xaa6a48, 0x322d39, 0x655a66, 0, 0, 0xd2a283],
  [0x9a522d, 0x66381e, 0xaa6a48, 0x463932, 0x785746, 0, 0, 0x955835],
  [0x1b6166, 0x174245, 0xaa6a48, 0x223a42, 0x43616b, 0, 0, 0xc28a6c],
  [0x912e51, 0x5e2737, 0xaa6a48, 0x382637, 0x735462, 0, 0, 0xe4aa8d],
  [0x657143, 0x363f27, 0xaa6a48, 0x303931, 0x505c4a, 0, 0, 0xaf7553],
];
const fabric = new T.MeshStandardMaterial({ roughness: 0.78, metalness: 0.04 });
fabric.vertexColors = true;
fabric.flatShading = false;
fabric.side = T.DoubleSide;
function paint(mesh: T.SkinnedMesh, id: number) {
  const g = mesh.geometry.clone();
  const col = g.getAttribute("color");
  const rgb = new T.Color(),
    old = base.map((n) => new T.Color(n)),
    palette = colors[id].map((n) => new T.Color(n));
  for (let i = 0; i < col.count; i++) {
    rgb.fromBufferAttribute(col, i);
    const j = old.findIndex(
      (o) =>
        Math.max(
          Math.abs(o.r - rgb.r),
          Math.abs(o.g - rgb.g),
          Math.abs(o.b - rgb.b),
        ) < 0.001,
    );
    if (j !== -1) col.setXYZ(i, palette[j].r, palette[j].g, palette[j].b);
  }
  mesh.geometry = g;
  mesh.material = fabric;
  mesh.castShadow = true;
  mesh.frustumCulled = false;
}
export class Avatar {
  scene: T.Object3D;
  mixer: T.AnimationMixer;
  clips = new Map<string, T.AnimationAction>();
  current?: T.AnimationAction;
  airborne = false;
  landing = 0;
  constructor(data: GLTF, id: number) {
    this.scene = clone(data.scene);
    this.scene.position.y = -0.89;
    const { width, height } = ninjas[id];
    this.scene.scale.set(width, height, width);
    const parts: T.SkinnedMesh[] = [];
    this.scene.traverse((m) => {
      if (m instanceof T.SkinnedMesh) parts.push(m);
    });
    for (const mesh of parts) {
      if (mesh.name.startsWith("Style") && mesh.name !== "Style" + id) {
        mesh.removeFromParent();
        continue;
      }
      paint(mesh, id);
    }
    this.mixer = new T.AnimationMixer(this.scene);
    for (const clip of data.animations) {
      const action = this.mixer.clipAction(clip);
      this.clips.set(clip.name, action);
      if (/^(strike|cast|throw|land|hurt|dash)/.test(clip.name)) {
        action.setLoop(T.LoopOnce, 1);
        action.clampWhenFinished = true;
      }
    }
  }
  update(
    dt: number,
    speed: number,
    air: boolean,
    charge: boolean,
    act: string,
    p: number,
    wall: boolean,
    hurt: number,
    dash: number,
    guard: boolean,
  ) {
    if (this.airborne && !air && !wall) this.landing = 0.23;
    this.airborne = air && !wall;
    this.landing -= dt;
    const approaching = act.startsWith("strike") && p === 0 && speed > 8;
    let name = act;
    if (dash > 0) name = "dash";
    else if (approaching) name = "sprint";
    else if (!act) {
      if (hurt > 0) name = "hurt";
      else if (wall) name = "climb";
      else if (air) name = "air";
      else if (charge) name = "charge";
      else if (this.landing > 0 && speed < 1) name = "land";
      else if (speed > 8) name = "sprint";
      else if (speed > 1) name = "run";
      else name = guard ? "guard" : "idle";
    }
    const next = this.clips.get(name)!;
    const synced =
      !!act &&
      act !== "block" &&
      act !== "waterRun" &&
      !approaching &&
      dash <= 0;
    if (next !== this.current) {
      const duration =
        synced || name === "hurt" || name === "dash"
          ? 0.047
          : name === "land"
            ? 0.063
            : 0.116;
      if (this.current) this.current.fadeOut(duration);
      next.reset().setEffectiveWeight(1).play();
      if (this.current) next.fadeIn(duration);
      this.current = next;
    }
    next.paused = synced || name === "dash" || name === "hurt";
    if (next.paused) {
      const phase =
        name === "dash"
          ? 1 - dash / 0.17
          : name === "hurt"
            ? 1 - hurt / 0.14
            : p;
      next.time = T.MathUtils.clamp(phase, 0, 0.9999) * next.getClip().duration;
    }
    next.timeScale =
      name === "run"
        ? T.MathUtils.clamp(speed / 5.8, 0.65, 1.42)
        : name === "sprint"
          ? T.MathUtils.clamp(speed / 10, 0.84, 1.32)
          : 1;
    this.mixer.update(dt);
  }
}
