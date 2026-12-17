import * as T from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { Avatar, roster } from "../src/animation/avatar";
import { ninjas } from "../src/combat/ninjas";
const data = await roster();
const scene = new T.Scene();
const lights = [
  [1, 2, 3, 2.2, 0xffe6c9],
  [-2, 1, -1, 4.3, 0xb7e2ff],
  [1, 2, -2, 3, 0xffd79e],
];
for (const [x, y, z, intensity, color] of lights) {
  const l = new T.DirectionalLight(color, intensity);
  l.position.set(x, y, z);
  scene.add(l);
}
scene.add(new T.HemisphereLight(0xfffaff, 0xc1cffe, 1.6));
const renderers = ["face", "full"].map((id) => {
  const r = new T.WebGLRenderer({
    canvas: document.getElementById(id) as HTMLCanvasElement,
    alpha: true,
    preserveDrawingBuffer: true,
    antialias: true,
  });
  r.setPixelRatio(devicePixelRatio);
  r.setSize(960, 1080);
  return r;
});
let model: T.Object3D;
async function show(id: number) {
  const n = ninjas[id];
  const tone = [
    "#ff785a",
    "#ce9aff",
    "#ffb950",
    "#56eddb",
    "#ff88bf",
    "#ccf770",
  ][id];
  document.body.style.setProperty("--tone", tone);
  document.body.style.setProperty("--glow", tone + "65");
  document.querySelector("h1")!.textContent = n.name;
  document.querySelector("#arts")!.textContent = n.arts
    .map((a) => ["Fuego", "Viento", "Rayo", "Tierra", "Agua"][a])
    .join("  /  ");
  document.querySelector("footer")!.textContent = "0" + (id + 1) + "  /  06";
  if (model) scene.remove(model);
  const a = new Avatar(data, id);
  model = a.scene;
  scene.add(model);
  a.update(0.12, 0, false, false, "idle", 0.08, false, 0, 0, false);
  for (const [j, r] of renderers.entries()) {
    const scale = j ? 392 : 1570;
    const cam = new T.OrthographicCamera(
      -480 / scale,
      480 / scale,
      540 / scale,
      -540 / scale,
      0.01,
      20,
    );
    cam.position.set(0, 0, 5);
    model.rotation.y = j ? -0.52 : 0.32;
    model.position.set(
      (j ? 258 : -190) / scale,
      j ? -0.92 : -1.62 * n.height + 0.016,
      0,
    );
    r.render(scene, cam);
  }
  return n.name;
}
async function exportModel(id: number) {
  const a = new Avatar(data, id);
  a.scene.position.set(0, 0, 0);
  const parent = new T.Group();
  parent.name = ninjas[id].name;
  parent.add(a.scene);
  parent.updateMatrixWorld(true);
  const buffer = (await new GLTFExporter().parseAsync(parent, {
    binary: true,
    animations: data.animations,
  })) as ArrayBuffer;
  return await new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(new Blob([buffer]));
  });
}
Object.assign(window, { show, exportModel });
