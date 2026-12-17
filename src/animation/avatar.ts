import * as T from "three";
import {
  GLTFLoader,
  type GLTF,
} from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { toon } from "../shaders/ink";

// Una descarga. SkeletonUtils crea poses independientes sin duplicar los clips.
const loader = new GLTFLoader();
export async function roster() {
  const data = await loader.loadAsync(
    import.meta.env.BASE_URL + "models/kasumi.glb?v=2.2",
  );
  for (const clip of data.animations) clip.optimize();
  return data;
}
const base = [
  0xe43438, 0x932236, 0xff7143, 0x263655, 0x485f80, 0x17203e, 0x35476d,
  0xffbc91,
];
const colors = [
  base,
  [
    0xb474ff, 0x632ba3, 0xeabaff, 0x302950, 0x645986, 0xb9cce6, 0xf3f6ff,
    0xffccac,
  ],
  [
    0xff9429, 0x9b4619, 0xffd754, 0x443045, 0x8c5860, 0x5a241c, 0x994f30,
    0xc37d57,
  ],
  [
    0x1be1bf, 0x117165, 0x85fff6, 0x154456, 0x32778a, 0x152630, 0x246776,
    0xe9a982,
  ],
  [
    0xff569e, 0x991845, 0xff9ba4, 0x462044, 0x8b527c, 0x650f36, 0xad3d5a,
    0xffc49f,
  ],
  [
    0xa2db41, 0x577924, 0xdeff82, 0x293e3a, 0x5c8074, 0x231a26, 0x5a4654,
    0xba7354,
  ],
];
const fabric = toon(0xfffffd);
fabric.vertexColors = true;
fabric.flatShading = false;
fabric.side = T.DoubleSide;
const line = new T.MeshBasicMaterial({ color: 0x090e1e, side: T.BackSide });
line.name = "silhouette";
line.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace(
    "#include <begin_vertex>",
    "#include <begin_vertex>\ntransformed+=normal*.006;",
  );
};
const styles = [0, 1, 2, 1, 0, 2];
function paint(mesh: T.SkinnedMesh, id: number) {
  const g = mesh.geometry.clone();
  const col = g.getAttribute("color");
  const rgb = new T.Color(),
    old = base.map((n) => new T.Color(n)),
    palette = colors[id].map((n) => new T.Color(n));
  if (id)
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
  constructor(data: GLTF, id: number, hardware: boolean) {
    this.scene = clone(data.scene);
    this.scene.position.y = -0.89;
    const parts: T.SkinnedMesh[] = [];
    this.scene.traverse((m) => {
      if (m instanceof T.SkinnedMesh) parts.push(m);
    });
    for (const mesh of parts) {
      if (mesh.name.startsWith("Style") && mesh.name !== "Style" + styles[id]) {
        mesh.removeFromParent();
        continue;
      }
      paint(mesh, id);
      if (hardware) {
        const edge = new T.SkinnedMesh(mesh.geometry, line);
        edge.bind(mesh.skeleton, mesh.bindMatrix);
        edge.frustumCulled = false;
        mesh.add(edge);
      }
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
