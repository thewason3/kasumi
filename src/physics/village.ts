import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import R from "@dimforge/rapier3d-compat";

const params = new URLSearchParams(location.search);
export const village = params.get("map") !== "valle";
export const exploring = village && params.get("modo") !== "combate";

// Entrada pública, en metros. Los guiones pueden referirse al id sin depender del orden.
export const places = [
  { id: "plaza", name: "Plaza del Sol", x: 0, z: 0 },
  { id: "consejo", name: "Torre del Consejo", x: 0, z: -16 },
  { id: "academia", name: "Academia", x: -9, z: -3 },
  { id: "dojo", name: "Campo de práctica", x: -27, z: -7 },
  { id: "hospital", name: "Hospital", x: 9, z: -3 },
  { id: "mercado", name: "Mercado · Ramen", x: 3, z: 27 },
  { id: "armas", name: "Armería", x: -3, z: 27 },
  { id: "puerta", name: "Puerta sur", x: 0, z: 40 },
];
let destination = 0;
const sections = new Map<T.Object3D, number>();
export function showRoom(room: number) {
  plan.hidden = true;
  sections.forEach((id, mesh) => (mesh.visible = room === id));
}
const visited = new Set<string>();
const plan = document.getElementById("plan")!;
export async function loadVillage(scene: T.Scene, world: R.World) {
  const model = await new GLTFLoader().loadAsync(
    import.meta.env.BASE_URL + "models/aldea.glb?v=2.6",
  );
  const material = new T.MeshLambertMaterial({ vertexColors: true });
  let footprints = "";
  model.scene.traverse((node) => {
    if (node instanceof T.Mesh) {
      const local = node.name.match(/^Local(\d+)/);
      sections.set(node, local ? Number(local[1]) : -1);
      node.visible = !local;
      node.material = material;
      node.castShadow = !node.name.startsWith("Plaza");
      node.receiveShadow = true;
    }
    if (!node.userData.solids) return;
    for (const [x, y, z, w, h, d] of JSON.parse(node.userData.solids)) {
      const shape =
        d === 0
          ? R.ColliderDesc.cylinder(h / 2, w / 2)
          : R.ColliderDesc.cuboid(w / 2, h / 2, d / 2);
      world.createCollider(shape.setTranslation(x, y, z).setFriction(0));
      if (Math.abs(y - h / 2) < 0.1 && w >= 1)
        footprints +=
          d === 0
            ? `<circle cx="${x}" cy="${z}" r="${w / 2}"/>`
            : `<rect x="${x - w / 2}" y="${z - d / 2}" width="${w}" height="${d}"/>`;
    }
  });
  scene.add(model.scene);
  if (!exploring) return;
  plan.innerHTML = `<svg viewBox="-78 -78 156 156"><g fill="#537689">${footprints}</g><text y="-61" fill="white" font-size="7" text-anchor="middle">↑ N</text>${places.map(({ x, z }, i) => `<g transform="translate(${x} ${z})"><circle r="3.6" fill="#ffce79"/><text y="1.8" text-anchor="middle" font-size="5">${i + 1}</text></g>`).join("")}<circle id="jobPin" stroke="#f09677" stroke-width="1.6" r="6.5" fill="none"/><circle id="pin" stroke="#ffe596" stroke-width="1" r="5" fill="none"/><path id="you" d="M0 -5 L3 3 L0 2 L-3 3 Z" fill="#56ffff" stroke="#14253b" stroke-width=".5"/></svg><div><b>ALDEA KASUMI</b>${places.map(({ name }, i) => `<p>${i + 1} · ${name}</p>`).join("")}<small>N · Destino<br>M · Cerrar</small></div>`;
}
export function navigate(keys: Set<string>) {
  if (keys.has("KeyM")) plan.hidden = !plan.hidden;
  if (keys.has("KeyN")) destination = (destination + 1) % places.length;
}
export function exploreHud(
  p: T.Vector3,
  yaw: number,
  write: (id: string, text: string) => void,
) {
  const goal = places[destination];
  const distance = (s: typeof goal) => Math.hypot(p.x - s.x, p.z - s.z);
  const here = places.find((s) => distance(s) < 2.8 && p.y < 3);
  if (here) visited.add(here.id);
  const a = Math.atan2(goal.x - p.x, p.z - goal.z) + yaw;
  const arrow =
    "↑↗→↘↓↙←↖"[((Math.round((a * 4) / Math.PI) % 8) + 8) % 8] || "↑";
  write(
    "stats",
    (here?.name ?? "Kasumi") +
      "<br><small>" +
      visited.size +
      " / " +
      places.length +
      " lugares</small>",
  );
  write(
    "mission",
    "<small>M · MAPA　 N · DESTINO</small><br>" +
      goal.name +
      "　" +
      (goal === here ? "✓" : arrow + " " + Math.ceil(distance(goal)) + " m"),
  );
  if (!plan.hidden) {
    document
      .getElementById("you")!
      .setAttribute(
        "transform",
        `translate(${p.x} ${p.z}) rotate(${(-yaw * 180) / Math.PI})`,
      );
    document
      .getElementById("pin")!
      .setAttribute("transform", `translate(${goal.x} ${goal.z})`);
    plan
      .querySelectorAll("p")
      .forEach(
        (item, i) =>
          (item.style.color =
            i === destination
              ? "#ffce79"
              : visited.has(places[i].id)
                ? "#59e8d7"
                : "white"),
      );
  }
}
