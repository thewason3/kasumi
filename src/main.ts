import { costumes } from "./physics/cast";
import { VillageLife, walking } from "./physics/life";
let life: VillageLife | undefined;
import { village, exploring } from "./physics/village";
import { ninjas } from "./combat/ninjas";
import { clash, release, clearElements, arts } from "./combat/elements";
import { Avatar, roster } from "./animation/avatar";
import { separateLandings } from "./physics/landing";
import { feedback, clearFeedback } from "./engine/feedback";
import { CpuRenderer } from "./engine/cpu";
import { batchRigs } from "./animation/rig";
import { unlock, sound } from "./engine/sound";
let syncRigs: () => void;
import * as T from "three";
import {
  createWorld,
  clearCanopy,
  scene,
  world,
  V,
  trunks,
  spawns,
  sun,
  height,
  ray,
} from "./physics/world";
import { clock, field, toon } from "./shaders/ink";
import { CameraController, InputManager, loop } from "./engine/core";
import {
  fighters,
  moves,
  Fighter,
  resetBattle,
  impact,
  projectiles,
  dt,
  blocked,
  duration,
} from "./combat/fighter";
import { particles, burst, updateWaves } from "./combat/effects";
import { Brain } from "./ai/brain";
const el = (id: string) => document.getElementById(id)!;
const canvas = document.querySelector("canvas")!,
  play = document.querySelector("button")!;
const probe = document.createElement("canvas").getContext("webgl2");
const debug = probe?.getExtension("WEBGL_debug_renderer_info");
const software =
  probe &&
  debug &&
  /swiftshader|llvmpipe/i.test(
    probe.getParameter(debug.UNMASKED_RENDERER_WEBGL),
  );
const context = software
  ? null
  : canvas.getContext("webgl2", { antialias: true });
probe?.getExtension("WEBGL_lose_context")?.loseContext();
const renderer = context
    ? new T.WebGLRenderer({ canvas, context, antialias: true })
    : new CpuRenderer(canvas),
  input = new InputManager(),
  view = new CameraController(),
  camera = view.camera;
let resolution = context ? Math.min(devicePixelRatio, 1.15) : 1,
  cost = 0,
  frames = 0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
onresize = () => {
  renderer.setPixelRatio(resolution);
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
};
window.dispatchEvent(new Event("resize"));
const zone = new T.Mesh(
  new T.CylinderGeometry(1, 1, 54, 100, 1, true),
  field("zone"),
);
zone.position.y = 16;
scene.add(zone);
const relic = new T.Group(),
  beacon = new T.Mesh(
    new T.CylinderGeometry(0.13, 0.66, 29, 16),
    new T.MeshBasicMaterial({
      color: 0xffdb54,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    }),
  );
beacon.position.y = 14;
relic.add(beacon);
scene.add(relic);
relic.visible = false;
const scroll = new T.Group();
relic.add(scroll);
for (const [y, h, r, c] of [
  [0, 1, 0.23, 0xffda81],
  [0.5, 0.14, 0.28, 0x9e1c1a],
  [-0.5, 0.14, 0.28, 0x9e1c1a],
  [0, 0.16, 0.25, 0xc3331f],
]) {
  const m = new T.Mesh(new T.CylinderGeometry(r, r, h, 16), toon(c));
  m.position.y = y;
  scroll.add(m);
}
scroll.rotation.z = 1.18;
relic.position.set(0, height(0, 4), 4);
const icons = [
  [
    "Clic",
    "Taijutsu",
    "M2 8L6 4 9 10 8 2 12 2 13 9 14 2 18 3 17 10 21 5 23 8 19 19 14 23 6 20Z",
  ],
  ["F", "Dash", "M1 4H8L16 12 8 20H1L9 12ZM11 4H16L24 12 16 20H11L19 12Z"],
  ["C", "Chakra", "M12 0L20 12 12 24 4 12ZM2 2L5 6 1 12ZM22 2L19 6 23 12Z"],
  ["Q", "Kunai", "M23 1L18 14 12 15 5 22 2 19 9 12 10 6Z"],
  [
    "E · Medio",
    "Katon",
    "M11 0Q24 10 20 18Q17 24 12 23Q18 18 11 12Q13 16 8 18L9 23Q0 19 5 8L8 13Q14 6 11 0",
  ],
  [
    "R",
    "Kawarimi",
    "M1 11L7 3 8 6Q21 2 23 13Q17 7 10 11L11 14ZM23 15L17 23 16 20Q3 24 1 13Q7 19 14 15L13 12Z",
  ],
];
el("skills").innerHTML = icons
  .map(
    ([k, name, path]) =>
      '<div class="slot"><strong>' +
      k +
      '</strong><svg viewBox="0 0 24 24"><path d="' +
      path +
      '"/></svg>' +
      '<span class="artName">' +
      name +
      "</span>" +
      '<div class="cd"></div></div>',
  )
  .join("");
const cooldowns = document.querySelectorAll<HTMLElement>(".cd");
let player: Fighter,
  brains: Brain[] = [],
  time = 0,
  radius = 54,
  running = false,
  finished = false,
  owner: Fighter | undefined,
  stage = 0,
  remaining = 0,
  started = false;
let lock: Fighter | undefined;
let melee: Fighter | undefined;
let kickBuffer = 0,
  buffer = 0,
  castBuffer = 0,
  chargeTimer = 0;
const slider = el("sensitivity") as HTMLInputElement;
try {
  slider.value = localStorage.getItem("kasumi.sensitivity") ?? "100";
} catch {}
function setGain() {
  input.sensitivity = Number(slider.value) * 0.000042;
  el("sensitivityValue").textContent = slider.value + "%";
}
slider.oninput = () => {
  setGain();
  try {
    localStorage.setItem("kasumi.sensitivity", slider.value);
  } catch {}
};
setGain();

const shadows: T.Mesh[] = [];
const shadowShape = new T.CircleGeometry(0.43, 18);
const down = new V(0, -1, 0),
  axis = new V(0, 0, 1);

const stages = [
  [30, 54],
  [22, 35],
  [18, 35],
  [22, 18],
  [12, 18],
  [23, 5],
  [16, 0],
];
function ring() {
  if (exploring) {
    zone.visible = false;
    radius = Infinity;
    return;
  }
  let t = time;
  stage = 0;
  radius = 54;
  for (const [seconds, to] of stages) {
    if (t < seconds) {
      remaining = seconds - t;
      radius = T.MathUtils.lerp(radius, to, t / seconds);
      break;
    }
    t -= seconds;
    radius = to;
    stage++;
    remaining = 0;
  }
  zone.scale.set(radius, 1, radius);
  zone.visible = radius > 0.05;
}
function pause(end = false) {
  if (!running) return;
  running = false;
  input.active = false;
  kickBuffer = buffer = castBuffer = chargeTimer = 0;
  el("skills").classList.remove("selecting");
  el("elements").classList.remove("selecting");
  melee = undefined;
  finished = end;
  el("lineup").hidden = !end;
  input.clear();
  if (document.pointerLockElement) document.exitPointerLock();
  el("menu").hidden = false;
  el("hud").hidden = true;
  el("mode").textContent = end
    ? "Fin de la partida  /  " + Math.floor(time) + " s"
    : "Partida en pausa";
  el("title").textContent = end
    ? player.hp
      ? "Victoria · Último en pie"
      : "Derrota · Has caído"
    : village
      ? "Aldea Kasumi"
      : "El valle del sello";
  el("story").textContent = end
    ? "Puesto " +
      (1 + fighters.slice(1).filter((f) => f.hp > 0).length) +
      " de 6. " +
      (player.buff
        ? "Has capturado el pergamino."
        : "El pergamino quedó fuera de tu alcance.")
    : "Ajusta la sensibilidad aquí. Mueve el ratón para girar. Mantén clic izquierdo o J para encadenar golpes.";
  play.textContent = end ? "Volver a jugar  ↻" : "Continuar  →";
}
document.onpointerlockchange = () => {
  if (!document.pointerLockElement && !input.cursor) pause();
};
window.addEventListener("blur", () => pause());
window.addEventListener("keydown", (e) => {
  if (e.code === "Tab" && running) {
    e.preventDefault();
    if (!e.repeat) cursorMode(!input.cursor);
    return;
  }
  if (e.code === "Escape" || e.code === "KeyP") pause();
});

let facing = -0.55,
  demo = Infinity,
  dragStart = 0;
const preview = el("preview"),
  combo = el("combo");
preview.onpointerdown = (e) => {
  preview.setPointerCapture(e.pointerId);
  dragStart = e.clientX;
};
preview.onpointermove = (e) => {
  if (!preview.hasPointerCapture(e.pointerId)) return;
  facing += (e.clientX - dragStart) * 0.012;
  dragStart = e.clientX;
};
combo.onclick = () => {
  demo = 0;
};
play.onclick = () => {
  if (!started || finished) view.reset();
  if (!started) {
    if (exploring)
      for (const f of fighters.slice(1)) {
        f.hp = 0;
        f.body.setEnabled(false);
        f.rig.root.visible = false;
        f.aura.visible = false;
      }
    life?.start(player);
    camera.clearViewOffset();
    player.rig.root.rotation.y = Math.PI;
    preview.hidden =
      combo.hidden =
      el("lineup").hidden =
      el("portrait").hidden =
        true;
    demo = Infinity;
  }
  if (finished) {
    resetBattle(spawns);
    lock = undefined;
    clearFeedback();
    updateWaves(5);
    particles(5);
    time = 0;
    owner = undefined;
    ring();
    finished = false;
    input.yaw = 0;
    input.pitch = 0.2;
    brains = fighters.slice(1).map((f) => new Brain(f));
    view.reset();
  }
  el("lineup").hidden = true;
  unlock();
  sound(330, 660, 0.3);
  started = running = input.active = true;
  input.clear();
  el("menu").hidden = true;
  el("hud").hidden = false;
  capture();
};
function capture() {
  try {
    canvas.requestPointerLock?.()?.catch(() => {});
  } catch {
    /* La cámara también admite el puntero libre. */
  }
}
function cursorMode(show: boolean) {
  input.cursor = show;
  input.resetPointer();
  el("skills").classList.toggle("selecting", show);
  el("elements").classList.toggle("selecting", show);
  if (show) {
    if (document.pointerLockElement) document.exitPointerLock();
  } else capture();
}
const shortcuts = ["hit", "KeyF", "KeyC", "KeyQ", "KeyE", "KeyR"];
el("skills")
  .querySelectorAll<HTMLElement>(".slot")
  .forEach((node, index) => {
    node.onclick = () => {
      if (!running || !input.cursor) return;
      if (shortcuts[index] === "KeyC") chargeTimer = chargeTimer > 0 ? 0 : 1.5;
      else input.edges.add(shortcuts[index]);
      cursorMode(false);
    };
  });
canvas.onclick = () => {
  if (running && input.cursor) cursorMode(false);
};
const slot = el("skills").children[4] as HTMLElement;
const school = el("schools"),
  elements = el("elements");
function select(id: number) {
  if (!player.ninja.arts.includes(id)) return;
  const art = arts[id];
  player.element = id;
  for (const row of [school, elements]) {
    Array.from(row.children).forEach((item, i) =>
      item.setAttribute("aria-pressed", String(player.ninja.arts[i] === id)),
    );
  }
  const hue = "#" + art.color.toString(16).padStart(6, "0");
  slot.style.borderColor = hue;
  slot.querySelector("svg")!.style.fill = hue;
  slot.querySelector("path")!.setAttribute("d", art.path);
  slot.querySelector(".artName")!.textContent = art.name;
  el("schoolInfo").textContent =
    art.name +
    " · " +
    art.effect +
    " · ◆ " +
    art.cost +
    " · Ventaja contra " +
    arts[(id + 1) % 5].label.toLowerCase();
}
function setupArts() {
  const rigs = fighters.map((f) => f.rig);
  const lineup = el("lineup");
  function pick(id: number) {
    if (started && !finished) return;
    // La ranura 0 conserva el control local. Intercambiamos los modelos y las identidades.
    fighters.forEach((f, slot) => {
      const identity = slot === 0 ? id : slot === id ? 0 : slot;
      f.rig = rigs[identity];
      f.equip(identity);
    });
    Array.from(lineup.children).forEach((b, i) =>
      b.setAttribute("aria-pressed", String(i === id)),
    );
    el("hero").textContent = player.ninja.name;
    el("portrait").textContent = player.ninja.name + " · " + player.ninja.clan;
    demo = Infinity;
    loadArts();
  }
  ninjas.forEach(({ name }, id) => {
    const b = document.createElement("button");
    b.textContent = name;
    b.title = "Referencia de clan · " + ninjas[id].clan;
    b.onclick = () => pick(id);
    lineup.append(b);
  });
  pick(life?.campaign.save.hero ?? 0);
  let scrollAt = 0;
  window.addEventListener(
    "wheel",
    (e) => {
      if (!running || input.cursor || e.ctrlKey || !e.deltaY) return;
      e.preventDefault();
      if (performance.now() < scrollAt) return;
      scrollAt = performance.now() + 95;
      const list = player.ninja.arts;
      select(
        list[
          (list.indexOf(player.element) + Math.sign(e.deltaY) + list.length) %
            list.length
        ],
      );
    },
    { passive: false },
  );
}
function loadArts() {
  for (const row of [school, elements]) {
    row.replaceChildren();
    player.ninja.arts.forEach((id, key) => {
      const art = arts[id];
      const node = document.createElement("button");
      node.type = "button";
      node.style.setProperty(
        "--hue",
        "#" + art.color.toString(16).padStart(6, "0"),
      );
      node.title =
        art.name +
        " · " +
        art.effect +
        " · ◆ " +
        art.cost +
        " · " +
        art.cd +
        " s";
      node.innerHTML =
        '<svg viewBox="0 0 24 24"><path d="' +
        art.path +
        '"/></svg><span>' +
        art.label +
        "</span>" +
        ("<kbd>" + (key + 1) + "</kbd>");
      node.onclick = () => {
        if (row === elements && !input.cursor) return;
        select(id);
        if (row === elements) {
          input.edges.add("KeyE");
          cursorMode(false);
        }
      };
      row.appendChild(node);
    });
  }
  select(player.element);
}
const stride = new V();
function step() {
  if (!running) return;
  impact.freeze = Math.max(0, impact.freeze - dt);
  for (const f of fighters) if (f.hp) f.previous.copy(f.p);

  time += dt;
  ring();
  if (life?.tick(player, input, view, dt)) {
    stride.setScalar(0);
    return;
  }
  if (life && input.edges.has("KeyZ")) player.strolling = !player.strolling;
  const p = player.p,
    keys = input.edges,
    d = input.move(),
    aim = input.forward();

  const near = fighters
    .slice(1)
    .filter((f) => f.hp > 0)
    .sort((a, b) => a.p.distanceTo(p) - b.p.distanceTo(p));
  // Convergencia entre el centro de la cámara y la mano. Asistencia limitada al cono de mira.
  const origin = p.clone().add(new V(0, 0.31, 0));
  let target = camera.position.clone().addScaledVector(aim, 22),
    best = 0.985;
  for (const f of near) {
    const score = f.p.sub(camera.position).normalize().dot(aim);
    if (score > best && !blocked(origin, f.p)) {
      best = score;
      target = f.p;
    }
  }
  if (keys.has("KeyT")) {
    lock = lock
      ? undefined
      : near
          .filter(
            (f) =>
              f.p.distanceTo(p) < 32 &&
              !blocked(origin, f.p) &&
              f.p.sub(p).normalize().dot(aim) > -0.05,
          )
          .sort(
            (a, b) =>
              b.p.sub(camera.position).normalize().dot(aim) -
              a.p.sub(camera.position).normalize().dot(aim),
          )[0];
    if (lock) sound(550, 880, 0.12);
  }
  if (
    lock &&
    (!lock.hp || lock.p.distanceTo(p) > 36 || blocked(origin, lock.p))
  )
    lock = undefined;
  if (lock) target = lock.p;
  const shot = target.sub(origin).normalize(),
    front = aim.clone().setY(0).normalize();
  if (keys.has("KeyR") || (player.hurt > 0 && keys.has("ShiftLeft")))
    player.swap(player.last?.hp ? player.last : near[0]);
  // El objetivo de cuerpo a cuerpo es independiente del bloqueo de cámara.
  const inReach = (enemy: Fighter) => {
    const delta = enemy.p.sub(p);
    const distance = delta.length();
    return (
      enemy.hp > 0 &&
      Math.abs(delta.y) <
        (!player.ground && (keys.has("KeyK") || kickBuffer > 0) ? 2.6 : 1.25) &&
      distance <= 5 &&
      (enemy === lock ||
        delta.setY(0).normalize().dot(front) >
          (distance < 1.65 ? -0.36 : 0.18)) &&
      !blocked(p, enemy.p)
    );
  };
  const prior = player.comboTarget;
  melee =
    lock && inReach(lock)
      ? lock
      : prior && inReach(prior)
        ? prior
        : near.find(inReach);
  const counter = player.counter;
  player.counter = undefined;
  const block =
    input.down("guard") ||
    keys.has("guard") ||
    input.down("KeyG") ||
    keys.has("KeyG");
  player.guard(
    block && !counter && !keys.has("KeyF") && !keys.has("Space"),
    lock ? lock.p.sub(p).setY(0).normalize() : front,
  );
  if (counter?.hp && inReach(counter)) {
    player.strike(counter, front);
    buffer = 0;
  }
  if (player.guarding) kickBuffer = buffer = 0;
  if (melee && !lock && melee.p.distanceTo(p) < 3 && player.chain > 0)
    shot.copy(melee.p.sub(origin)).normalize();
  if (keys.has("KeyK")) kickBuffer = 0.27;
  if (keys.has("hit") || keys.has("KeyJ")) buffer = 0.23;
  for (const key of keys) {
    if (/^Digit[12]$/.test(key)) {
      const id = player.ninja.arts[Number(key.slice(-1)) - 1];
      if (id === undefined) continue;
      select(id);
      keys.add("KeyE");
    }
  }
  if (
    keys.has("KeyE") &&
    player.chakra >= arts[player.element].cost &&
    player.cd.cast <= 0.12
  ) {
    castBuffer = 0.35;
    buffer = 0;
  }
  if (castBuffer > 0) {
    if (keys.has("KeyF") || keys.has("KeyR")) castBuffer = 0;
    else if (
      !player.action &&
      player.hurt <= 0 &&
      !player.guarding &&
      !player.cd.cast
    ) {
      player.start("cast", shot);
      castBuffer = 0;
    } else castBuffer = Math.max(0, castBuffer - dt);
  }
  buffer = Math.max(0, buffer - dt);
  kickBuffer = Math.max(0, kickBuffer - dt);
  const attack =
    kickBuffer > 0 || buffer > 0 || input.down("hit") || input.down("KeyJ");
  if (
    attack &&
    !player.guarding &&
    !player.action &&
    player.hurt <= 0 &&
    castBuffer === 0 &&
    !keys.has("KeyE") &&
    !keys.has("KeyF")
  ) {
    player.strike(
      melee,
      front,
      kickBuffer > 0 ? (!player.ground ? 6 : input.down("KeyS") ? 7 : 3) : 0,
    );
    kickBuffer = buffer = 0;
  }
  if (keys.has("KeyQ")) player.start("throw", shot);
  if (player.action === "cast" && !player.fired && (lock || input.manual)) {
    player.aim.copy(shot);
    player.dir.copy(shot).setY(0).normalize();
  }
  if (keys.has("KeyF") && !d.lengthSq()) player.dir.copy(front);
  if (keys.has("KeyF") && input.down("KeyA") !== input.down("KeyD")) {
    d.set(Math.cos(input.yaw), 0, -Math.sin(input.yaw)).multiplyScalar(
      input.down("KeyD") ? 1 : -1,
    );
  }
  if (
    player.action ||
    player.guarding ||
    player.hurt > 0 ||
    keys.has("KeyF") ||
    keys.has("KeyC")
  )
    chargeTimer = 0;
  if (life) {
    const direct =
      player.wall ||
      player.action ||
      player.hurt > 0 ||
      keys.has("KeyF") ||
      input.down("ShiftLeft") ||
      input.down("ShiftRight");
    if (direct) stride.copy(d);
    else stride.lerp(d, 1 - Math.exp(-(d.lengthSq() ? 19 : 29) * dt));
    if (stride.lengthSq() < 0.002) stride.setScalar(0);
    d.copy(stride);
  }
  player.move(
    d,
    !player.guarding && (input.down("ShiftLeft") || input.down("ShiftRight")),
    keys.has("Space"),
    keys.has("KeyF"),
    input.down("KeyC") || chargeTimer > 0,
    front,
  );
  chargeTimer = Math.max(0, chargeTimer - dt);
  keys.clear();
  relic.visible = !exploring && time >= 2 && !owner;
  for (const b of brains)
    if (b.f.hp)
      b.tick(time, radius, relic.visible ? relic.position : undefined);
  separateLandings(fighters, dt);
  world.step();
  projectiles();
  for (const f of fighters)
    if (f.hp) {
      const pos = f.p;
      if (relic.visible && pos.distanceTo(relic.position) < 2.35) {
        if (!f.id) sound(560, 1120, 0.6);
        f.buff = true;
        owner = f;
        relic.visible = false;
        burst(pos, 0xffce36, 90, 4, 0.17, 0.9);
      }
      if (Math.hypot(pos.x, pos.z) > radius || radius === 0)
        f.damage(dt * (stage >= 6 ? 22 : 5 + stage));
      if (pos.y < -15) f.damage(100);
    }
  if (!exploring && (!player.hp || fighters.filter((f) => f.hp).length <= 1))
    pause(true);
}
const last = new Map<string, string>();
function write(id: string, html: string) {
  if (last.get(id) !== html) {
    el(id).innerHTML = html;
    last.set(id, html);
  }
}
function hud(dt: number) {
  const p = player.p,
    alive = fighters.filter((f) => f.hp > 0).length;
  el("hp").style.width = player.hp + "%";
  el("ch").style.width = player.chakra + "%";
  write(
    "values",
    "♥ " + Math.ceil(player.hp) + "  ◆ " + Math.floor(player.chakra),
  );
  const art = arts[player.element];
  const shrinking = stage % 2 === 1 || stage === 6;
  if (life) life.render(p, camera, dt, input.yaw, write);
  else {
    write(
      "stats",
      alive +
        " / 6  VIVOS<br><small>" +
        (shrinking ? "Cierre" : "Zona") +
        " · " +
        Math.ceil(remaining) +
        " s</small>",
    );
    write(
      "mission",
      "<small>Rango C　◆　Pergamino</small><br>" +
        (owner
          ? owner === player
            ? "Capturado · Velocidad y chakra ↑"
            : "Capturado por un rival"
          : time < 2
            ? "Buscando señal…"
            : "Recógelo a " + Math.round(p.distanceTo(relic.position)) + " m"),
    );
  }
  const outside = Math.hypot(p.x, p.z) > radius;
  const to = (outside ? new V() : relic.position.clone())
    .sub(p)
    .setY(0)
    .normalize();
  const angle = Math.atan2(to.x, -to.z) + input.yaw;
  const arrow = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"][
    ((Math.round((angle * 4) / Math.PI) % 8) + 8) % 8
  ];
  const branch =
    player.wall && player.chakra >= 8
      ? player.travel.destination(p, input.forward().setY(0).normalize())
      : undefined;
  const turn = branch
    ? Math.atan2(branch.x - p.x, p.z - branch.z) + input.yaw
    : 0;
  const guide = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"][
    ((Math.round((turn * 4) / Math.PI) % 8) + 8) % 8
  ];
  write(
    "hint",
    outside
      ? arrow + "  ¡Regresa al círculo!"
      : player.travel.flying
        ? "Salto ninja"
        : player.wall
          ? player.chakra >= 8
            ? branch
              ? guide + " Árbol · Espacio"
              : "Espacio · Rebote"
            : "Ascenso · Chakra ↓"
          : player.onTree
            ? "Copa · Espacio para saltar"
            : player.travel.water
              ? "Carrera sobre el agua · Chakra ↓"
              : player.travel.wading
                ? "Vadeo · Shift con 6 de chakra"
                : player.charge
                  ? player.focus === 1 &&
                    player.chakra >= art.cost + 15 &&
                    !player.cd.cast
                    ? "E · " + art.name + " potenciado"
                    : "Concentrando chakra  " +
                      Math.floor(player.focus * 100) +
                      "%"
                  : relic.visible
                    ? arrow + "  Pergamino secreto"
                    : "",
  );
  const punching = player.action.startsWith("strike");
  write(
    "closeHint",
    input.cursor
      ? "Elige una técnica · Tab para volver"
      : player.defending > 0 && player.action
        ? "Contraataque"
        : player.guarding
          ? player.defending > 0
            ? "Bloqueo · Daño reducido"
            : "Guardia"
          : punching
            ? (player.directKick ? "" : player.combo + " / 6   ·   ") +
              moves[player.combo - 1].name
            : melee
              ? "Clic · Combo　 K · Patada"
              : input.autoYaw !== undefined
                ? "Avance automático · X para parar"
                : input.down("KeyV")
                  ? "Vista libre"
                  : "",
  );
  el("cross").classList.toggle("ready", !!melee);
  el("flash").style.opacity = String(outside ? 0.65 : impact.flash * 3);
  (["dash", "throw", "cast", "swap"] as const).forEach((key, i) => {
    const c = cooldowns[[1, 3, 4, 5][i]],
      v = player.cd[key],
      low = key === "cast" && player.chakra < art.cost;
    c.style.height =
      (low
        ? 100
        : (100 * v) / (key === "cast" ? player.castCooldown : duration[key])) +
      "%";
    const label = v ? String(Math.ceil(v)) : low ? "◆" + art.cost : "";
    if (c.textContent !== label) c.textContent = label;
  });
}
function draw(delta: number, alpha = 1) {
  if (started && !running) return;
  clock.value += delta;
  const dtAnim = impact.freeze > 0 ? 0 : delta;
  for (const f of fighters)
    if (f.hp) {
      const root = f.rig.root;
      root.position.copy(f.p);
      if (started && root.position.distanceToSquared(f.previous) < 3)
        root.position.lerp(f.previous, 1 - alpha);
      const angle =
        !started && f === player
          ? (Number.isFinite(demo) ? -1.31 : facing) +
            0.12 * Math.sin(clock.value * 0.72)
          : Math.atan2(f.dir.x, f.dir.z);
      root.rotation.y +=
        Math.atan2(
          Math.sin(angle - root.rotation.y),
          Math.cos(angle - root.rotation.y),
        ) *
        (1 - Math.exp(-(life && f === player && !f.action ? 15 : 22) * dtAnim));
      let action = f.guarding ? "block" : f.action,
        phase = f.poseTime;
      if (!action && f.hurt <= 0 && f.rig.avatar) {
        if (f.travel.flying) {
          action = "bound";
          phase = f.travel.phase;
        } else if (f.travel.water && f.ground && !f.wall) action = "waterRun";
      }
      if (!started && f === player && Number.isFinite(demo)) {
        let t = demo;
        const idx = moves.findIndex((m) => {
          if (t < m.time) return true;
          t -= m.time;
          return false;
        });
        if (idx >= 0) {
          action = "strike" + (idx + 1);
          phase = t / moves[idx].time;
          demo += delta * 0.56;
          el("portrait").textContent = moves[idx].name;
        } else {
          demo = Infinity;
          el("portrait").textContent =
            player.ninja.name + " · " + player.ninja.clan;
        }
      }
      f.rig.update(
        dtAnim,
        clock.value,
        f.speed,
        running && !f.ground,
        f.charge,
        action,
        phase,
        f.wall,
        f.hurt,
        Math.max(0, f.cd.dash - (duration.dash - 0.17)),
        f.chain > 0 || (f === player && !!melee),
        !!context || f === player || f.p.distanceToSquared(player.p) < 400,
      );
      f.aura.visible = f.charge;
      f.aura.position.copy(f.p);
    }
  if (!context)
    for (const f of fighters) {
      const shadow = shadows[f.id],
        p = f.rig.root.position;
      const floor = f.hp ? ray(p, down, 5) : null;
      shadow.visible = !!floor;
      if (!floor) continue;
      shadow.position.copy(p).addScaledVector(down, floor.timeOfImpact - 0.054);
      if (f.travel.water) shadow.position.y = 0.03;
      shadow.quaternion.setFromUnitVectors(axis, new V().copy(floor.normal));
      shadow.scale.set(1, 0.67, 1);
    }
  syncRigs();
  particles(dtAnim);
  updateWaves(delta);
  scroll.position.y = 1.45 + 0.23 * Math.sin(time * 3);
  scroll.rotation.y = time * 2;
  if (relic.visible) burst(relic.position, 0xffd74d, 2, 0.65, 0.085, 1, 3, 0.7);
  sun.target.position.copy(player.p);
  sun.position.copy(player.p).add(new V(24, 41, 14));
  view.shake = Math.max(view.shake, impact.shake);
  impact.shake = 0;
  impact.flash = Math.max(0, impact.flash - delta);
  // Seguimiento a frecuencia de pantalla, con la misma interpolación que los modelos.
  if (started && lock?.hp) {
    const offset = lock.rig.root.position.clone().sub(player.rig.root.position);
    const yaw = Math.atan2(-offset.x, -offset.z);
    const pitch = Math.atan2(
      0.88 - offset.y,
      Math.max(3.4, Math.hypot(offset.x, offset.z)),
    );
    const angle = Math.atan2(
      Math.sin(yaw - input.yaw),
      Math.cos(yaw - input.yaw),
    );
    const margin =
      0.71 * (1 - T.MathUtils.smoothstep(offset.length(), 1.25, 3.6));
    input.yaw +=
      (angle - T.MathUtils.clamp(angle, -margin, margin)) *
      (1 - Math.exp(-14 * delta));
    input.pitch = T.MathUtils.damp(
      input.pitch,
      T.MathUtils.clamp(pitch, -0.7, 0.65),
      11,
      delta,
    );
  }
  if (started)
    view.update(
      player.rig.root.position,
      input,
      delta,
      player.action ? 0 : player.speed,
      (!!melee &&
        melee.p.distanceTo(player.p) < 3 &&
        (player.chain > 0 || player.guarding || !!lock)) ||
        (!!player.opponent && player.action.startsWith("strike")),
    );
  else {
    camera.position.copy(player.p).add(new V(-0.43, 0.28, 2.49));
    camera.lookAt(player.p.add(new V(0, -0.06, 0)));
    camera.setViewOffset(
      innerWidth,
      innerHeight,
      -innerWidth * 0.26,
      0,
      innerWidth,
      innerHeight,
    );
  }
  if (running) {
    hud(dtAnim);
    feedback(view, delta, lock);
  }
  clearCanopy(player.p, camera.position);
  renderer.render(scene, camera);
}
async function init() {
  const [, data, walk] = await Promise.all([
    createWorld(),
    roster().catch((err) => {
      console.warn("Usando el modelo de reserva", err);
      return null;
    }),
    exploring ? walking().catch(() => undefined) : undefined,
    exploring ? costumes() : undefined,
  ]);
  spawns.forEach(([x, z], id) => {
    const f = new Fighter(id, x, z);
    if (data)
      f.rig.useAvatar(
        new Avatar(
          walk ? { ...data, animations: [...data.animations, ...walk] } : data,
          id,
        ),
      );
    if (!context) {
      const shadow = new T.Mesh(
        shadowShape,
        new T.MeshBasicMaterial({
          color: 0x172030,
          transparent: true,
          opacity: 0.34,
          depthWrite: false,
        }),
      );
      shadows.push(shadow);
      scene.add(shadow);
    }
    if (id) {
      brains.push(new Brain(f));
    } else player = f;
  });
  if (exploring) life = new VillageLife(scene, data, !!context, walk);
  setupArts();
  syncRigs = batchRigs(
    scene,
    fighters.map((f) => f.rig),
  );
  world.step();
  ring();
  draw(0.016);
  el("mode").textContent =
    (exploring ? "Campaña ninja" : "Battle Royale · 1 vs. 5") +
    (context ? "" : " · Modo compatible") +
    " · 2.6";
  if (village) el("title").textContent = "Aldea Kasumi";
  if (exploring)
    el("story").textContent =
      "L · Misión　I · Diario　B · Entrar o salir　H · Hablar　Z · Pasear";
  el("routes").innerHTML =
    (exploring ? "" : '<a href="?map=aldea">Explorar aldea</a>') +
    (exploring || !village
      ? '<a href="?modo=combate">Combate urbano</a>'
      : "") +
    (village ? '<a href="?map=valle">Valle · 1 vs. 5</a>' : "");
  combo.hidden = !data;
  play.disabled = false;
  play.textContent = exploring
    ? "Explorar aldea →"
    : village
      ? "Combatir →"
      : "Entrar al valle　→";

  loop(step, draw, (seconds) => {
    if (!running) return;
    input.update(seconds);
    if (input.manual) lock = undefined;
    cost += seconds;
    if (++frames === 45) {
      const previous = resolution;
      if (cost > 0.96)
        resolution = Math.max(context ? 0.65 : 0.78, resolution - 0.11);
      if (cost < 0.79)
        resolution = Math.min(
          devicePixelRatio,
          context ? 1.15 : 1,
          resolution + 0.05,
        );
      frames = cost = 0;
      if (previous !== resolution) {
        renderer.setPixelRatio(resolution);
        if (!context) renderer.setSize(innerWidth, innerHeight);
      }
    }
  });
  if (import.meta.env.DEV)
    Object.assign(window, {
      game: {
        life,
        spell: { clash, release, clearElements, arts },
        ray,
        V,
        trunks,
        fighters,
        get brains() {
          return brains;
        },
        input,
        step,
        draw,
        world,
        player,
        view,
        projectiles,
        skip: (v: number) => (time = v),
        get time() {
          return time;
        },
      },
    });
}
init().catch((e) => {
  play.textContent = "Error al cargar";
  console.error(e);
});
