import { Campaign } from "./campaign";
import { ray } from "./world";
import { ninjas } from "../combat/ninjas";
import * as T from "three";
import {
  type GLTF,
  GLTFLoader,
} from "three/examples/jsm/loaders/GLTFLoader.js";
import { Avatar } from "../animation/avatar";
import type { Fighter } from "../combat/fighter";
import type { InputManager, CameraController } from "../engine/core";
import { sound } from "../engine/sound";
import { places, showRoom, navigate, exploreHud } from "./village";

export async function walking() {
  const motion = await new GLTFLoader().loadAsync(
    import.meta.env.BASE_URL + "models/paseo.glb?v=2.6",
  );
  return motion.animations;
}
const doors = ["mercado", "armas", "academia", "hospital"].map((id) =>
  places.find((p) => p.id === id)!,
);
const names = ["Ramen del Alba", "Armería", "Academia", "Hospital"];
const offers = [
  "Mina · Un caldo para recuperar chakra.",
  "Taro · Prueba mis kunais ligeros.",
  "Maestra Aya · Completa la secuencia y patrullaremos juntos.",
  "Nao · Descansa un momento.",
];
const actions = ["Comer", "Equipar kunais", "Comenzar práctica", "Descansar"];
const lessons = ["J · Puñetazo", "K · Patada", "Q · Lanzar kunai"];
const locals = [
  ["Haru", "El restaurante queda al este del mercado. Prueba el caldo."],
  ["Ena", "Sigue la avenida hasta la plaza. La academia está a la izquierda."],
  ["Riku", "En la armería te prestan kunais ligeros. Pulsa Q para probarlos."],
  ["Nami", "Puedes correr por las fachadas con Shift si te queda chakra."],
  ["Itsu", "Tras la práctica, Aya y dos aprendices te acompañarán."],
  ["Noa", "Las dianas están en el patio al oeste de la academia."],
];
const routes = [
  [
    [-2, 29],
    [-2, 2],
    [-16, 2],
    [-16, 16],
    [-2, 16],
  ],
  [
    [2, 22],
    [2, 39],
    [2, 16],
    [16, 16],
    [16, 2],
    [2, 2],
  ],
  [
    [-2, 10],
    [-2, 39],
    [-2, 2],
  ],
  [
    [2, 4],
    [2, -15],
    [-2, -15],
    [-2, 4],
  ],
  [
    [-11, 1],
    [-29, 1],
    [-29, -2],
    [-11, -2],
  ],
  [
    [10, -2],
    [28, -2],
    [28, 2],
    [10, 2],
  ],
];
class Resident {
  avatar: Avatar;
  root = new T.Group();
  next = 1;
  wait = 0;
  speed = 0;
  constructor(data: GLTF, id: number, x: number, z: number, scale = 1) {
    this.avatar = new Avatar(data, id, scale === 1 ? 0x287e7a : 0x93633b);
    this.root.add(this.avatar.scene);
    this.root.scale.setScalar(scale);
    this.root.position.set(x, 0.89 * scale, z);
  }
  face(x: number, z: number) {
    const p = this.root.position;
    this.root.rotation.y = Math.atan2(x - p.x, z - p.z);
  }
  animate(dt: number) {
    this.avatar.update(dt, this.speed, false, false, "", 0, false, 0, 0, false);
  }
  patrol(route: number[][], dt: number) {
    this.wait -= dt;
    this.speed = 0;
    if (this.wait > 0) return;
    const [x, z] = route[this.next],
      p = this.root.position;
    const gap = Math.hypot(x - p.x, z - p.z);
    if (gap < 0.04) {
      this.wait = 1.8;
      this.next = (this.next + 1) % route.length;
      return;
    }
    this.face(x, z);
    this.speed = 1.68;
    this.root.translateZ(Math.min(gap, this.speed * dt));
  }
}
type Write = (id: string, s: string) => void;
export class VillageLife {
  readonly campaign: Campaign;
  start(f: Fighter) {
    this.campaign.start(f);
    this.equipped = this.campaign.save.equipped;
    if (this.campaign.save.squad) this.recruit(f);
  }

  room = -1;
  squad = false;
  private visitors: Resident[] = [];
  private team: Resident[] = [];
  private staff: Resident[] = [];
  private trail: T.Vector3[] = [];
  private markers: HTMLElement[] = [];
  private notice = "";
  private until = 0;
  private lesson = -1;
  private equipped = false;
  private meal = 0;
  private prompt = "";
  private light = new T.PointLight(0xffebc9, 46, 13);
  constructor(
    private scene: T.Scene,
    private data: GLTF | null,
    private gpu: boolean,
    walk?: T.AnimationClip[],
  ) {
    this.light.visible = false;
    scene.add(this.light);
    for (const door of doors) {
      const tag = document.createElement("div");
      tag.className = "door";
      tag.textContent = door.name;
      document.getElementById("hud")!.append(tag);
      this.markers.push(tag);
    }
    if (data && walk)
      this.data = data = { ...data, animations: [...data.animations, ...walk] };
    this.campaign = new Campaign(scene, data, gpu);
    if (!data) return;
    this.visitors = routes.map(
      (route, i) =>
        new Resident(
          data,
          [2, 4, 1, 5, 3, 0][i],
          route[0][0],
          route[0][1],
          0.91 + 0.035 * (i % 4),
        ),
    );
    this.staff = doors.map(
      (_, i) =>
        new Resident(
          data,
          [4, 2, 0, 3][i],
          -30 + i * 20 + (i === 2 ? 1.45 : -1.1),
          i === 2 ? -2.8 : -3.75,
        ),
    );
    for (const r of [...this.visitors, ...this.staff]) {
      r.root.visible = false;
      scene.add(r.root);
    }
    for (const r of this.staff) r.root.position.y -= 10;
  }
  private say(text: string) {
    this.notice = text;
    this.until = 4.3;
    sound(420, 670, 0.13);
  }
  private recruit(player: Fighter) {
    this.squad = true;
    if (!this.data || this.team.length) return;
    const id = player.ninja;
    const mentor = this.staff[2];
    this.team = [
      mentor,
      ...[1, 3, 5, 4, 2]
        .filter((n) => ninjas[n] !== id)
        .slice(0, 2)
        .map((n) => new Resident(this.data!, n, 0, 0)),
    ];
    for (const r of this.team.slice(1)) {
      r.root.visible = false;
      this.scene.add(r.root);
    }
  }
  private transfer(
    n: number,
    f: Fighter,
    input: InputManager,
    view: CameraController,
  ) {
    const door = doors[n < 0 ? this.room : n];
    this.room = n;
    showRoom(n);
    this.trail = [];
    this.lesson = -1;
    this.until = 0;
    const p =
      n < 0
        ? new T.Vector3(door.x, 0.92, door.z)
        : new T.Vector3(-30 + 20 * n, -9.06, 1.15);
    f.travel.cancel();
    f.cancelCombo();
    f.body.setTranslation(p, true);
    f.body.setLinvel(new T.Vector3(), true);
    f.previous.copy(p);
    input.clear();
    input.pitch = 0.12;
    input.yaw = n < 0 ? Math.PI : 0;
    f.dir.set(0, 0, n < 0 ? 1 : -1);
    view.reset();
    this.light.visible = n >= 0;
    this.light.position.set(p.x, -5.5, 0.5);
    if (n >= 0)
      this.staff[n]?.root.position.set(
        p.x + (n === 2 ? 1.45 : -1.1),
        -9.11,
        n === 2 ? -2.8 : -3.75,
      );
    sound(290, 490, 0.17);
  }
  tick(f: Fighter, i: InputManager, view: CameraController, dt: number) {
    const keys = i.edges,
      p = f.p;
    this.campaign.tick(f, keys, dt, this.room);
    this.until -= dt;
    this.meal -= dt;
    if (this.meal > 0) f.chakra = Math.min(100, f.chakra + dt * 14);
    if (this.equipped) f.cd.throw = Math.max(0, f.cd.throw - dt);
    this.prompt = "";
    const n = this.room;
    if (n >= 0) {
      if (keys.has("KeyB") || p.y < -12) {
        this.transfer(-1, f, i, view);
        return true;
      }
      this.staff[n]?.face(p.x, p.z);
      if (keys.has("KeyH") && this.lesson === -1) {
        if (n === 0) {
          f.chakra = 100;
          this.meal = 60;
          this.say("Mina · Regeneración de chakra durante un minuto.");
        }
        if (n === 1) {
          this.equipped = true;
          this.campaign.save.equipped = true;
          this.campaign.persist();
          this.say(
            "Taro · Kunais equipados. Ahora puedes lanzarlos el doble de rápido.",
          );
        }
        if (n === 2) {
          this.lesson = 0;
          this.until = 0;
        }
        if (n === 3) {
          f.hp = f.chakra = 100;
          for (const k of ["dash", "throw", "swap", "cast"] as const)
            f.cd[k] = 0;
          this.say("Nao · Salud, chakra y técnicas recuperados.");
        }
      }
      if (this.lesson >= 0) {
        if (
          f.action === ["strike1", "strike3", "throw"][this.lesson] &&
          f.poseTime > 0.45
        ) {
          this.lesson++;
          sound(440, 800, 0.15);
          if (this.lesson === 3) {
            this.lesson = -1;
            this.recruit(f);
            this.campaign.save.squad = true;
            this.campaign.persist();
            this.say(
              "Aya · ¡Bien hecho! Sal con B y guía nuestra patrulla por las calles.",
            );
          }
        }
      }
      this.prompt =
        (this.lesson >= 0
          ? "Práctica " + (this.lesson + 1) + " / 3　" + lessons[this.lesson]
          : "H · " + actions[n]) + "　 B · Salir";
      return false;
    }
    navigate(keys);
    const door = doors.findIndex(
      (d) => Math.hypot(d.x - p.x, d.z - p.z) < 2.2 && p.y < 2.1,
    );
    let nearest = -1,
      dist = 2.6;
    this.visitors.forEach((r, j) => {
      r.patrol(routes[j], dt);
      const gap = p.distanceTo(r.root.position);
      if (gap < dist) {
        nearest = j;
        dist = gap;
      }
    });
    if (door >= 0 && !this.campaign.battle) {
      this.prompt = "B · Entrar en " + names[door];
      if (keys.has("KeyB")) {
        this.transfer(door, f, i, view);
        return true;
      }
    }
    if (nearest >= 0) {
      const [name, line] = locals[nearest];
      this.prompt += "　H · Hablar con " + name;
      if (keys.has("KeyH")) {
        const r = this.visitors[nearest];
        r.wait = 4.5;
        r.face(p.x, p.z);
        this.say(name + " · " + line);
      }
    }
    if (this.squad && p.y >= 3) this.trail = [];
    if (this.squad && f.ground && p.y < 1.2) {
      if (this.trail.length && p.distanceTo(this.trail[0]) > 1.5)
        this.trail = [];
      if (!this.trail.length || p.distanceTo(this.trail[0]) > 0.23)
        this.trail.unshift(p.clone());
      if (this.trail.length > 40) this.trail.pop();
      this.team.forEach((r, j) => {
        const idx = (j + 1) * 7;
        const q = this.trail[idx];
        if (!q) return;
        const prior = this.trail[idx - 1];
        // En calles anchas dejan libre la línea de visión de la cámara.
        const axis = prior.clone().sub(q).setY(0).normalize();
        const offset = new T.Vector3(axis.z, 0, -axis.x).multiplyScalar(
          j === 1 ? -1 : 1,
        );
        const target = q.clone();
        if (!ray(q, offset, 1.52)) target.addScaledVector(offset, 1.1);
        const delta = target.clone().sub(r.root.position);
        const gap = delta.length();
        if (gap > 4 || ray(r.root.position, delta.clone().normalize(), gap)) {
          r.root.position.copy(target);
        } else if (gap > 0.01) {
          r.root.position.addScaledVector(
            delta,
            Math.min(1, (dt * Math.max(3, f.speed + 1)) / gap),
          );
        }
        r.speed = gap > 0.06 ? Math.max(f.speed, 1.68) : 0;
        r.face(target.x + axis.x, target.z + axis.z);
      });
    }
    return false;
  }
  render(
    p: T.Vector3,
    camera: T.Camera,
    dt: number,
    yaw: number,
    write: Write,
  ) {
    const inside = this.room >= 0;
    if (!inside) exploreHud(p, yaw, write);
    else {
      write("stats", names[this.room]);
      write("mission", offers[this.room]);
    }
    const buffs = [
      this.squad ? "Patrulla · 4" : "",
      this.equipped ? "Kunais ligeros" : "",
      this.meal > 0 ? "Caldo · " + Math.ceil(this.meal) + " s" : "",
    ].filter(Boolean);
    write("perks", buffs.join(" · "));
    write("talk", (this.until > 0 ? this.notice + "<br>" : "") + this.prompt);
    camera.updateMatrixWorld();
    this.campaign.render(p, camera, dt, yaw, this.room, write);
    this.markers.forEach((tag, j) => {
      const d = doors[j],
        v = new T.Vector3(d.x * 1.15, 3.12, d.z + (j > 1 ? -1 : 0));
      tag.hidden =
        inside ||
        p.distanceTo(v) > 16 ||
        Math.abs(v.project(camera).z) > 1 ||
        Math.abs(v.x) > 0.91 ||
        Math.abs(v.y) > 0.8;
      if (!tag.hidden) {
        tag.style.left = 50 + v.x * 50 + "%";
        tag.style.top = 50 - v.y * 50 + "%";
      }
    });
    this.visitors.forEach(
      (r) =>
        (r.root.visible =
          !inside && p.distanceTo(r.root.position) < (this.gpu ? 27 : 12)),
    );
    this.staff.forEach((r, j) => (r.root.visible = j === this.room));
    if (!inside)
      this.team.forEach(
        (r, j) => (r.root.visible = this.trail.length > (j + 1) * 7 && p.y < 3),
      );
    else this.team.slice(1).forEach((r) => (r.root.visible = false));
    for (const r of [...this.visitors, ...this.staff, ...this.team.slice(1)])
      if (r.root.visible) r.animate(dt);
  }
}
