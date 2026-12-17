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
    import.meta.env.BASE_URL + "models/kasumi.glb?v=2.3.1",
  );
  for (const clip of data.animations) clip.optimize();
  return data;
}
const base = [
  0xe43438, 0x932236, 0xff7143, 0x263655, 0x485f80, 0x17203e, 0x35476d,
  0xffbc91,
];
const colors = [
  [0x654e95, 0x372f5a, 0xaa6a48, 0x5e6185, 0xacafd5, 0, 0, 0xdca07d],
  [0xb12837, 0x781927, 0xaa6a48, 0x202740, 0x4e526f, 0, 0, 0xd2a283],
  [0xb79046, 0x544a24, 0xaa6a48, 0x455743, 0x758760, 0, 0, 0x955835],
  [0x7688ba, 0x43537c, 0xaa6a48, 0x313754, 0xa2aed2, 0, 0, 0xc28a6c],
  [0x65864c, 0x405335, 0xaa6a48, 0x293e37, 0x628476, 0, 0, 0xe4aa8d],
  [0xc74738, 0x8a2f32, 0xaa6a48, 0x242a3a, 0x535e78, 0, 0, 0xaf7553],
];
const fabric = new T.MeshToonMaterial({
  vertexColors: true,
  side: T.DoubleSide,
});
function paint(mesh: T.SkinnedMesh, id: number, dye?: number, role?: string) {
  const g = mesh.geometry.clone();
  const col = g.getAttribute("color");
  const rgb = new T.Color(),
    old = base.map((n) => new T.Color(n)),
    palette = colors[id].map((n) => new T.Color(n));
  if (dye) {
    palette[0].lerp(new T.Color(dye), 0.84);
    palette[1].lerp(new T.Color(dye).multiplyScalar(0.48), 0.84);
    palette[3].lerp(new T.Color(0x3d3931), 0.58);
    palette[4].lerp(new T.Color(0xffdfa1), 0.52);
  }
  const isStyle = mesh.name.startsWith("Style");
  const hair =
    role === "Sakura"
      ? 0xf194a8
      : role === "Naruto"
        ? 0xffc326
        : role === "Kakashi"
          ? 0xbcc1d4
          : role === "Sasuke"
            ? 0x151528
            : 0;
  if (hair) {
    palette[7].setHex(0xefba94);
    palette[0].setHex(role === "Naruto" ? 0xf36b15 : 0x23283b);
    palette[1].setHex(role === "Sasuke" ? 0x533974 : 0x151925);
    palette[3].setHex(role === "Naruto" ? 0xf36b15 : 0x1a2639);
    palette[4].setHex(role === "Naruto" ? 0x252432 : 0x28354b);
  }
  const pos = g.getAttribute("position");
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
    if (hair && isStyle) {
      const y = pos.getY(i),
        z = pos.getZ(i),
        x = Math.abs(pos.getX(i));
      if (
        id === 2 &&
        z > 0.006 &&
        y > 1.54 &&
        y < 1.71 &&
        rgb.r > rgb.g * 1.45 &&
        rgb.r > 0.06
      ) {
        const shade = Math.min(1.15, rgb.r * 2.8);
        col.setXYZ(i, 0.95 * shade, 0.58 * shade, 0.38 * shade);
      }
      if (
        y > 1.27 &&
        (y > 1.7 || z < 0.04 || x > 0.079) &&
        rgb.r < 0.26 &&
        rgb.g < 0.23 &&
        rgb.b < 0.22
      ) {
        const shade = 0.76 + rgb.r * 1.2;
        rgb.setHex(hair).multiplyScalar(shade);
        col.setXYZ(i, rgb.r, rgb.g, rgb.b);
      }
    }
    if (
      role === "Naruto" &&
      !isStyle &&
      pos.getY(i) < 1.04 &&
      pos.getY(i) > 0.26 &&
      Math.abs(pos.getX(i)) < 0.234 &&
      rgb.r < 0.18
    ) {
      col.setXYZ(i, 0.91, 0.168, 0.012);
    }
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
  constructor(data: GLTF, id: number, dye?: number, role?: string) {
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
      paint(mesh, id, dye, role);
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
      else if (speed > 1)
        name =
          speed < 2.6 && this.clips.has("walk")
            ? "walk"
            : this.clips.has("jog")
              ? "jog"
              : "run";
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
      name === "run" || name === "jog"
        ? T.MathUtils.clamp(speed / 5.8, 0.65, 1.42)
        : name === "sprint"
          ? T.MathUtils.clamp(speed / 10, 0.84, 1.32)
          : 1;
    this.mixer.update(dt);
  }
}
