import * as T from "three";
import {
  GLTFLoader,
  type GLTF,
} from "three/examples/jsm/loaders/GLTFLoader.js";
import { Avatar } from "../animation/avatar";
const kit = new Map<string, T.Mesh>();
export async function costumes() {
  const g = await new GLTFLoader().loadAsync(
    import.meta.env.BASE_URL + "models/roles.glb?v=2.6",
  );
  const cloth = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  g.scene.traverse((obj) => {
    if (obj instanceof T.Mesh) {
      obj.position.setScalar(0);
      obj.material = cloth;
      obj.castShadow = true;
      kit.set(obj.name, obj);
    }
  });
}
export function prop(key: string) {
  return kit.get(key)?.clone() ?? new T.Group();
}
export function dress(a: Avatar, key: string) {
  function add(item: string, bone: string, offset: number) {
    const m = prop(item);
    m.position.y = -offset;
    a.scene.getObjectByName(bone)?.add(m);
  }
  if (["Sakura", "Kakashi", "Naruto", "Sasuke"].includes(key)) {
    add(key, "Head", 1.48);
    add(
      key === "Naruto" ? "Sun" : key === "Sasuke" ? "Collar" : "Flak",
      "Chest",
      1.26,
    );
    if (key !== "Sasuke") add("Sheath", "ThighR", 0);
  } else if (key === "Anbu") {
    add("AnbuFace", "Head", 1.48);
    add("AnbuVest", "Chest", 1.26);
    add("Armband", "UpperR", 0);
    add("Sheath", "ThighR", 0);
  } else if (key === "Chief" || key === "Shadow") {
    add("Shadow", "Head", 1.48);
    add("Cloud", "Chest", 1.26);
    if (key === "Chief") add("Chief", "Head", 1.48);
  } else if (key === "Kage" || key === "Scout") {
    add(key, "Head", 1.48);
    add(key === "Kage" ? "Sage" : "Courier", "Chest", 1.26);
  } else add(key, "Chest", 1.26);
}
export const cast = [
  {
    name: "Sakura",
    job: "Ninja médica",
    look: 4,
    gear: "Sakura",
    dye: 0x248a6f,
    x: 1.6,
    z: 30,
  },
  {
    name: "Towa",
    job: "ANBU · Puerta sur",
    look: 0,
    gear: "Anbu",
    dye: 0x353349,
    x: -1.8,
    z: 38,
  },
  {
    name: "Sasuke",
    job: "Rastreador",
    look: 2,
    gear: "Sasuke",
    dye: 0xc79647,
    x: -5.9,
    z: 1.5,
  },
  {
    name: "Kakashi",
    job: "Instructor",
    look: 1,
    gear: "Kakashi",
    dye: 0x373448,
    x: -2.8,
    z: -14,
  },
  {
    name: "Kaede",
    job: "Kage",
    look: 5,
    gear: "Kage",
    dye: 0xb33921,
    x: 0,
    z: -16,
  },
  {
    name: "Suzu",
    job: "Mensajera",
    look: 1,
    gear: "Courier",
    dye: 0xf0802a,
    x: -28,
    z: 18,
  },
  {
    name: "Noe",
    job: "ANBU · Escolta",
    look: 4,
    gear: "Anbu",
    dye: 0x353349,
    x: 2.8,
    z: -14,
  },
  {
    name: "Jun",
    job: "ANBU · Puerta sur",
    look: 1,
    gear: "Anbu",
    dye: 0x353349,
    x: 2.4,
    z: 40,
  },
  {
    name: "Naruto",
    job: "Entrenamiento",
    look: 2,
    gear: "Naruto",
    dye: 0xf16d18,
    x: 3,
    z: 9,
  },
  {
    name: "Yori",
    job: "ANBU · Escolta",
    look: 0,
    gear: "Anbu",
    dye: 0x353349,
    x: -2.8,
    z: -17,
  },
  {
    name: "Mugi",
    job: "Vendedor",
    look: 5,
    gear: "Scout",
    dye: 0x765621,
    x: -3,
    z: 9,
  },
];
export class Actor {
  root = new T.Group();
  tag = document.createElement("div");
  body?: Avatar;
  speed = 0;
  constructor(
    public info: (typeof cast)[number],
    data: GLTF | null,
    scene: T.Scene,
  ) {
    this.root.position.set(info.x, 0.894, info.z);
    this.root.rotation.y = info.z > 35 ? Math.PI : 0;
    if (data) {
      this.body = new Avatar(data, info.look, info.dye, info.gear);
      dress(this.body, info.gear);
      this.root.add(this.body.scene);
    }
    this.tag.className = "door person";
    this.tag.hidden = true;
    this.tag.innerText = info.name + " · " + info.job;
    document.getElementById("hud")!.append(this.tag);
    scene.add(this.root);
    this.root.visible = false;
  }
  show(
    active: boolean,
    cam: T.Camera,
    dt: number,
    p: T.Vector3,
    range: number,
  ) {
    const at = this.root.position,
      gap = p.distanceTo(at);
    this.root.visible = active && gap < range;
    if (this.root.visible) {
      if (gap < 3) this.root.rotation.y = Math.atan2(p.x - at.x, p.z - at.z);
      this.body?.update(
        dt,
        this.speed,
        false,
        false,
        "",
        0,
        false,
        0,
        0,
        false,
      );
    }
    const v = at
      .clone()
      .add(new T.Vector3(0, 1.25, 0))
      .project(cam);
    this.tag.hidden =
      !this.root.visible ||
      gap > 6.5 ||
      Math.abs(v.z) > 1 ||
      Math.abs(v.x) > 0.87 ||
      Math.abs(v.y) > 0.8;
    if (!this.tag.hidden) {
      this.tag.style.left = 50 + v.x * 50 + "%";
      this.tag.style.top = 50 - v.y * 50 + "%";
    }
  }
}
