import * as T from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Actor, cast, dress, prop } from "./cast";
import {
  Fighter,
  fighters,
  restoreFighter,
  resetBattle,
  blocked,
} from "../combat/fighter";
import { spawns } from "./world";
import { sound } from "../engine/sound";
import { burst } from "../combat/effects";
const el = (id: string) => document.getElementById(id)!;
type Point = [number, number];
type Objective = { label: string; at: Point; hp?: number };
const jobs: {
  title: string;
  story: string;
  xp: number;
  coins: number;
  steps: Objective[];
}[] = [
  {
    title: "D · Remedios del mercado",
    story: "Sakura necesita tres paquetes de hierbas para el hospital.",
    xp: 80,
    coins: 70,
    steps: [
      { label: "Hierbas del mercado", at: [-2, 21] },
      { label: "Raíces de la plaza", at: [3, 3] },
      { label: "Flores del hospital", at: [8, -2] },
    ],
  },
  {
    title: "C · La puerta del sur",
    story: "Ayuda a Towa a detener a los dos asesinos que cruzaron el bosque.",
    xp: 130,
    coins: 110,
    steps: [
      { label: "Asesino del pinar", at: [-2, 47], hp: 80 },
      { label: "Asesina del río", at: [2, 44], hp: 105 },
    ],
  },
  {
    title: "B · La mensajera perdida",
    story:
      "Sasuke perdió el contacto con Suzu. Derrota al captor y acompáñala al hospital.",
    xp: 160,
    coins: 150,
    steps: [
      { label: "Captor de Suzu", at: [-23, 18], hp: 130 },
      { label: "Liberar a Suzu", at: [-28, 18] },
      { label: "Escoltar a Suzu al hospital", at: [9, -3] },
    ],
  },
  {
    title: "A · El maestro renegado",
    story:
      "Kakashi ha localizado al cabecilla en el campo de práctica. Acaba con su incursión.",
    xp: 240,
    coins: 200,
    steps: [{ label: "Jefe · Kuro, el exiliado", at: [-27, -6], hp: 195 }],
  },
  {
    title: "S · Asedio al Consejo",
    story:
      "Kaede te pide que protejas la torre junto a su guardia. El general llega tras su avanzada.",
    xp: 340,
    coins: 320,
    steps: [
      { label: "Vanguardia de ceniza", at: [0, -5], hp: 125 },
      { label: "Jefe · General Enso", at: [0, -10], hp: 285 },
    ],
  },
];
const ranks = ["Estudiante", "Genin", "Chūnin", "Jōnin", "Capitán ANBU"];
const limits = [0, 80, 210, 610, 950];
const key = "kasumi.campaign.1";
const fresh = () => ({
  version: 1,
  xp: 0,
  coins: 50,
  potions: 1,
  hero: 0,
  job: 0,
  step: -1,
  wins: 0,
  squad: false,
  equipped: false,
});
type Save = ReturnType<typeof fresh>;
function validate(value: string): Save {
  const obj = JSON.parse(value),
    s = fresh();
  for (const name of Object.keys(s) as (keyof Save)[]) {
    const x = obj[name];
    if (
      typeof x !== typeof s[name] ||
      (typeof x === "number" &&
        (!Number.isSafeInteger(x) || x < (name === "step" ? -1 : 0)))
    )
      throw Error();
    Object.assign(s, { [name]: x });
  }
  if (
    s.version !== 1 ||
    s.hero >= 6 ||
    s.job >= jobs.length ||
    s.step > jobs[s.job].steps.length
  )
    throw Error();
  return s;
}
export class Campaign {
  save = fresh();
  private local = true;
  private actors: Actor[];
  private parcel = prop("Parcel");
  private escort: T.Vector3[] = [];
  private enemy?: Fighter;
  private guardTime = 0;
  private focus = 0;
  private message = "";
  private timer = 0;
  private journal = false;
  private guidance = "";
  private target = new T.Vector3();
  private prompt = "";
  private get job() {
    return jobs[this.save.job];
  }
  private get rank() {
    return limits.filter((n) => this.save.xp >= n).length - 1;
  }
  get battle() {
    return !!this.enemy;
  }
  constructor(
    private scene: T.Scene,
    data: GLTF | null,
    private gpu: boolean,
  ) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) this.save = validate(raw);
    } catch {
      this.local = false;
    }
    this.actors = cast.map((o) => new Actor(o, data, scene));
    scene.add(this.parcel);
    this.parcel.visible = false;
    el("backups").hidden = false;
    el("download").onclick = () => {
      const a = document.createElement("a");
      a.download = "Kasumi-" + this.save.xp + "XP.json";
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(this.save)], { type: "application/json" }),
      );
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    };
    const file = el("restore") as HTMLInputElement;
    file.onchange = async () => {
      try {
        const f = file.files?.[0];
        if (!f) return;
        if (f.size > 8192) throw Error();
        const s = validate(await f.text());
        if (
          confirm(
            "¿Reemplazar el progreso actual por la partida de " +
              s.xp +
              " XP y " +
              s.coins +
              " ryō?",
          )
        ) {
          localStorage.setItem(key, JSON.stringify(s));
          location.reload();
        }
      } catch {
        el("saved").textContent = "No se pudo restaurar la partida.";
      }
      file.value = "";
    };
    this.status();
  }
  private status() {
    el("saved").textContent =
      (this.local ? "Guardado local" : "Sin guardado local") +
      " · " +
      ranks[this.rank] +
      " · " +
      this.save.xp +
      " XP · " +
      this.save.coins +
      " ryō";
  }
  persist() {
    try {
      localStorage.setItem(key, JSON.stringify(this.save));
      this.local = true;
    } catch {
      this.local = false;
    }
    this.status();
  }
  start(f: Fighter) {
    this.save.hero = f.identity;
    this.persist();
    f.power = 1 + 0.15 * this.rank;
    const enemy = fighters[1];
    if (enemy.rig.avatar) dress(enemy.rig.avatar, "Shadow");
    if (fighters[2].rig.avatar) dress(fighters[2].rig.avatar!, "Chief");
  }
  private notify(msg: string) {
    this.timer = 4;
    this.message = msg;
    sound(490, 840, 0.18);
  }
  private progress() {
    this.save.step++;
    this.persist();
    if (this.save.step === this.job.steps.length)
      this.notify("Objetivo cumplido · Regresa a " + cast[this.save.job].name);
    else this.notify("Siguiente · " + this.job.steps[this.save.step].label);
  }
  private pay(f: Fighter) {
    const prior = this.rank,
      s = this.save,
      j = this.job;
    s.xp += j.xp;
    s.coins += j.coins;
    s.job = (s.job + 1) % jobs.length;
    s.step = -1;
    s.wins++;
    f.power = 1 + 0.15 * this.rank;
    this.persist();
    this.notify(
      "+" +
        j.xp +
        " XP · +" +
        j.coins +
        " ryō" +
        (prior < this.rank ? " · Ascenso a " + ranks[this.rank] : ""),
    );
  }
  private reset() {
    resetBattle(spawns);
    for (const r of fighters.slice(1)) {
      r.hp = 0;
      r.body.setEnabled(false);
      r.rig.root.visible = r.aura.visible = false;
    }
    this.enemy = undefined;
    this.notify(
      "El equipo médico te ha reanimado. Puedes reintentar el objetivo.",
    );
  }
  tick(f: Fighter, keys: Set<string>, dt: number, room: number) {
    const s = this.save;
    this.timer -= dt;
    this.guardTime -= dt;
    this.focus -= dt;
    if (this.focus > 0) f.cd.cast = Math.max(0, f.cd.cast - dt * 0.5);
    if (room < 0 && keys.has("KeyU")) {
      if (this.actors[8].root.position.distanceTo(f.p) < 3) {
        this.focus = 90;
        this.notify(
          "Naruto · Recarga de técnicas un 50 % más rápida durante 90 s",
        );
      }
      if (this.actors[10].root.position.distanceTo(f.p) < 3) {
        if (s.coins >= 35) {
          s.coins -= 35;
          s.potions++;
          this.persist();
          this.notify("Mugi · Tónico comprado");
        } else this.notify("Necesitas 35 ryō");
      }
    }
    this.prompt = "";
    this.parcel.visible = false;
    if (keys.has("KeyI")) this.journal = !this.journal;
    if (keys.has("KeyO")) {
      if (!s.potions) this.notify("Compra tónicos dentro del hospital con L.");
      else if (f.hp > 0 && (f.hp < 100 || f.chakra < 100)) {
        f.hp = Math.min(100, f.hp + 50);
        f.chakra = Math.min(100, f.chakra + 40);
        s.potions--;
        this.persist();
        this.notify("Tónico · +50 salud y +40 chakra");
      }
    }
    if (room >= 0) {
      this.journal = false;
      this.guidance =
        room === 3
          ? "L · Comprar tónico por 35 ryō"
          : "B · Sal para continuar la misión";
      if (room === 3 && keys.has("KeyL")) {
        if (s.coins >= 35) {
          s.coins -= 35;
          s.potions++;
          this.persist();
          this.notify("Tónico comprado · O para usar");
        } else this.notify("Necesitas 35 ryō");
      }
      return;
    }
    if (!f.hp) {
      this.reset();
      return;
    }
    if (this.enemy && !this.enemy.hp) {
      this.enemy = undefined;
      this.progress();
      return;
    }
    const p = f.p,
      leader = cast[s.job],
      step = this.job.steps[s.step];
    const [x, z] = step?.at ?? [leader.x, leader.z];
    this.target.set(x, 0.9, z);
    if (!step) {
      this.guidance = (s.step < 0 ? "Habla con " : "Cobra con ") + leader.name;
      if (this.target.distanceTo(p) < 3) {
        this.prompt =
          s.step < 0 ? "L · Aceptar misión" : "L · Cobrar recompensa";
        if (keys.has("KeyL")) {
          if (s.step < 0) this.progress();
          else this.pay(f);
        }
      }
      return;
    }
    this.guidance = step.label;
    const gap = p.distanceTo(this.target);
    if (step.hp) {
      if (!this.enemy && gap < 10 && p.y < 3 && !blocked(p, this.target)) {
        const boss = step.hp > 150,
          e = fighters[boss ? 2 : 1];
        restoreFighter(e, x, gap < 1.2 ? z + 1.8 : z);
        e.alias = step.label;
        e.hp = e.maxHp = step.hp;
        e.power = boss ? 1.2 : 0.85;
        e.rig.root.scale.setScalar(boss ? 1.13 : 1);
        e.inv = 0.45;
        this.enemy = e;
        this.notify(step.label + " · T para fijar el objetivo");
      }
      if (this.enemy) {
        const e = this.enemy;
        this.target.copy(e.p);
        this.guidance = e.alias + " · ♥ " + Math.ceil(e.hp);
        const guard = this.actors.find(
          (a) =>
            a.info.gear === "Anbu" &&
            a.root.position.distanceTo(e.p) < 10 &&
            !blocked(a.root.position, e.p),
        );
        if (guard && this.guardTime <= 0) {
          this.guardTime = 3.6;
          const a = guard.root.position;
          guard.root.rotation.y = Math.atan2(e.p.x - a.x, e.p.z - a.z);
          for (let j = 0; j < 12; j++)
            burst(
              a.clone().lerp(e.p, j / 12),
              0x65dfff,
              2,
              0.3,
              0.09,
              1,
              0.15,
              0,
            );
          e.damage(9, f, 1, "Apoyo ANBU");
        }
      }
    } else if (s.job === 2 && s.step === 2) {
      const r = this.actors[5],
        q = r.root.position;
      if (this.escort.length && p.distanceTo(this.escort[0]) > 2)
        this.escort = [];
      if (!this.escort.length || p.distanceTo(this.escort[0]) > 0.24)
        this.escort.unshift(p.clone());
      if (this.escort.length > 10) this.escort.pop();
      const tail = this.escort.at(-1)!;
      if (p.y < 1.5 && f.ground) {
        r.speed = q.distanceTo(tail) > 0.02 ? f.speed : 0;
        r.root.rotation.y = Math.atan2(p.x - q.x, p.z - q.z);
        q.copy(tail);
      }
      if (gap < 2.5 && q.distanceTo(this.target) < 5) {
        this.escort = [];
        this.progress();
      }
    } else {
      if (s.job === 0) {
        this.parcel.position.set(
          x,
          0.24 + 0.1 * Math.sin(performance.now() * 0.003),
          z,
        );
        this.parcel.rotation.y += dt;
        this.parcel.visible = true;
      }
      if (gap < 2.4) {
        this.prompt =
          s.job === 0 ? "L · Recoger paquete" : "L · Liberar a Suzu";
        if (keys.has("KeyL")) {
          this.parcel.visible = false;
          this.progress();
        }
      }
    }
  }
  render(
    p: T.Vector3,
    camera: T.Camera,
    dt: number,
    yaw: number,
    room: number,
    write: (id: string, t: string) => void,
  ) {
    const s = this.save,
      job = this.job;
    if (room < 0 && this.actors[8].root.position.distanceTo(p) < 3)
      this.prompt = "U · Entrenar con Naruto";
    if (room < 0 && this.actors[10].root.position.distanceTo(p) < 3)
      this.prompt = "U · Tónico por 35 ryō";
    this.actors.forEach((a, j) => {
      const active =
        room < 0 && (j !== 5 || (s.job === 2 && s.step >= 0 && s.step < 3));
      if (j === 5 && s.step !== 2) a.root.position.set(a.info.x, 0.9, a.info.z);
      a.show(active, camera, dt, p, this.gpu ? 33 : 14);
    });
    const d = this.target.clone().sub(p);
    const a = Math.atan2(d.x, -d.z) + yaw;
    const arrow = "↑↗→↘↓↙←↖"[((Math.round((a * 4) / Math.PI) % 8) + 8) % 8];
    const next = limits[this.rank + 1];
    write(
      "career",
      ranks[this.rank] +
        "　" +
        s.xp +
        (next ? " / " + next : "") +
        " XP　" +
        s.coins +
        " ryō<br><small>O · Tónicos " +
        s.potions +
        "　 I · Diario" +
        (this.focus > 0 ? " · " + Math.ceil(this.focus) + " s" : "") +
        (this.local ? "" : "　⚠ SIN GUARDAR") +
        "</small>",
    );
    write(
      "quest",
      "<small>" +
        job.title +
        "</small><br>" +
        this.guidance +
        (room < 0 ? "　" + arrow + " " + Math.ceil(d.length()) + " m" : "") +
        (this.prompt ? "<br><b>" + this.prompt + "</b>" : ""),
    );
    const board = el("journal");
    board.hidden = !this.journal;
    if (this.journal)
      write(
        "journal",
        "<small>DIARIO　 /　 " +
          s.wins +
          " COMPLETADAS</small><h2>" +
          job.title +
          "</h2>" +
          job.story +
          "<p>" +
          job.steps
            .map(
              (st, j) =>
                (s.step > j ? "✓ " : s.step === j ? "◆ " : "○ ") + st.label,
            )
            .join("<br>") +
          "</p><b>" +
          job.xp +
          " XP　 " +
          job.coins +
          " ryō</b><hr>Técnicas +" +
          this.rank * 15 +
          " % de daño · " +
          (next
            ? "Ascenso a " + ranks[this.rank + 1] + " con " + next + " XP"
            : "Rango máximo") +
          "<br><small>L · Interactuar cerca del objetivo　 I · Cerrar</small>",
      );
    write("reward", this.timer > 0 ? this.message : "");
    const pin = el("objective");
    const v = this.target.clone();
    v.y += 1.85;
    v.project(camera);
    pin.hidden =
      room >= 0 ||
      this.battle ||
      Math.abs(v.z) > 1 ||
      Math.abs(v.x) > 0.94 ||
      Math.abs(v.y) > 0.9;
    if (!pin.hidden) {
      pin.style.left = 50 + v.x * 50 + "%";
      pin.style.top = 50 - v.y * 50 + "%";
    }
    const mapPin = el("jobPin");
    mapPin.setAttribute(
      "transform",
      "translate(" + this.target.x + " " + this.target.z + ")",
    );
  }
}
