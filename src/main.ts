import { CpuRenderer } from "./engine/cpu";
import { batchRigs } from "./animation/rig";
import { unlock, sound } from "./engine/sound";
let syncRigs: () => void;
import * as T from "three";
import {
  createWorld,
  scene,
  world,
  V,
  trunks,
  spawns,
  sun,
  height,
} from "./physics/world";
import { clock, field, toon } from "./shaders/ink";
import { CameraController, InputManager, loop } from "./engine/core";
import {
  fighters,
  Fighter,
  resetBattle,
  impact,
  projectiles,
  dt,
  blocked,
  duration,
} from "./combat/fighter";
import { particles, burst } from "./combat/effects";
import { Brain } from "./ai/brain";
const el = (id: string) => document.getElementById(id)!;
const canvas = document.querySelector("canvas")!,
  play = document.querySelector("button")!;
const context = canvas.getContext("webgl2", { antialias: true });
const renderer = context
    ? new T.WebGLRenderer({ canvas, context, antialias: true })
    : new CpuRenderer(canvas),
  input = new InputManager(),
  view = new CameraController(),
  camera = view.camera;
const gl = context,
  debug = gl?.getExtension("WEBGL_debug_renderer_info");
const software =
  gl &&
  debug &&
  /swiftshader|llvmpipe/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
if (software) sun.shadow.mapSize.set(512, 512);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
onresize = () => {
  renderer.setPixelRatio(Math.min(devicePixelRatio, software ? 0.55 : 1.4));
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
    "E",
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
      name +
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
const bars: HTMLElement[] = [];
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
  finished = end;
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
    : "El valle del sello";
  el("story").textContent = end
    ? "Puesto " +
      (1 + fighters.slice(1).filter((f) => f.hp > 0).length) +
      " de 6. " +
      (player.buff
        ? "Has capturado el pergamino."
        : "El pergamino quedó fuera de tu alcance.")
    : "Apunta con el ratón. Si el cursor queda libre, mantén el botón derecho para girar la cámara.";
  play.textContent = end ? "Volver a jugar  ↻" : "Continuar  →";
}
document.onpointerlockchange = () => {
  if (!document.pointerLockElement) pause();
};
window.addEventListener("blur", () => pause());
window.addEventListener("keydown", (e) => {
  if (e.code === "Escape" || e.code === "KeyP") pause();
});
play.onclick = () => {
  if (finished) {
    resetBattle(spawns);
    particles(5);
    time = 0;
    owner = undefined;
    ring();
    finished = false;
    input.yaw = 0;
    input.pitch = 0.2;
    brains = fighters.slice(1).map((f) => new Brain(f));
    view.target.setScalar(0);
    view.update(player.p, input, 0.1);
  }
  unlock();
  sound(330, 660, 0.3);
  started = running = true;
  input.clear();
  el("menu").hidden = true;
  el("hud").hidden = false;
  canvas.requestPointerLock()?.catch(() => {});
};
function step() {
  if (!running) return;
  if (impact.freeze > 0) {
    impact.freeze -= dt;
    return;
  }
  time += dt;
  ring();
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
  const shot = target.sub(origin).normalize(),
    front = aim.clone().setY(0).normalize();
  if (keys.has("KeyR") || (player.hurt > 0 && keys.has("ShiftLeft")))
    player.swap(player.last?.hp ? player.last : near[0]);
  if (keys.has("hit")) {
    const foe = near.find(
      (f) =>
        f.p.distanceTo(p) < 2.65 && f.p.sub(p).normalize().dot(front) > 0.15,
    );
    player.start("strike", foe ? foe.p.sub(p) : front);
  }
  if (keys.has("KeyQ")) player.start("throw", shot);
  if (keys.has("KeyE")) player.start("cast", shot);
  if (keys.has("KeyF") && !d.lengthSq()) player.dir.copy(front);
  player.move(
    d,
    input.down("ShiftLeft") || input.down("ShiftRight"),
    keys.has("Space"),
    keys.has("KeyF"),
    input.down("KeyC"),
  );
  keys.clear();
  relic.visible = time >= 2 && !owner;
  for (const b of brains)
    if (b.f.hp)
      b.tick(time, radius, relic.visible ? relic.position : undefined);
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
  if (!player.hp || fighters.filter((f) => f.hp).length <= 1) pause(true);
}
function hud() {
  const p = player.p,
    alive = fighters.filter((f) => f.hp > 0).length;
  el("hp").style.width = player.hp + "%";
  el("ch").style.width = player.chakra + "%";
  el("values").textContent =
    "♥ " + Math.ceil(player.hp) + "  ◆ " + Math.floor(player.chakra);
  const shrinking = stage % 2 === 1 || stage === 6;
  el("stats").innerHTML =
    alive +
    " / 6  VIVOS<br><small>" +
    (shrinking ? "Cierre" : "Zona") +
    " · " +
    Math.ceil(remaining) +
    " s</small>";
  el("mission").innerHTML =
    "<small>Rango C　◆　Pergamino</small><br>" +
    (owner
      ? owner === player
        ? "Capturado · Velocidad y chakra ↑"
        : "Capturado por un rival"
      : time < 2
        ? "Buscando señal…"
        : "Recógelo a " + Math.round(p.distanceTo(relic.position)) + " m");
  const outside = Math.hypot(p.x, p.z) > radius;
  const to = (outside ? new V() : relic.position.clone())
    .sub(p)
    .setY(0)
    .normalize();
  const angle = Math.atan2(to.x, -to.z) + input.yaw;
  const arrow = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"][
    ((Math.round((angle * 4) / Math.PI) % 8) + 8) % 8
  ];
  el("hint").textContent = outside
    ? arrow + "  ¡Regresa al círculo!"
    : player.wall
      ? "Ascenso · Chakra ↓"
      : player.charge
        ? "Concentrando chakra"
        : relic.visible
          ? arrow + "  Pergamino secreto"
          : "";
  el("flash").style.opacity = String(outside ? 0.65 : impact.flash * 3);
  (["dash", "throw", "cast", "swap"] as const).forEach((key, i) => {
    const c = cooldowns[[1, 3, 4, 5][i]],
      v = player.cd[key],
      low = key === "cast" && player.chakra < 30;
    c.style.height = (low ? 100 : (100 * v) / duration[key]) + "%";
    c.textContent = v ? String(Math.ceil(v)) : low ? "◆30" : "";
  });
  for (const f of fighters.slice(1)) {
    const bar = bars[f.id],
      point = f.p.add(new V(0, 1.62, 0)),
      screen = point.clone().project(camera);
    bar.hidden =
      !f.hp ||
      screen.z > 1 ||
      screen.z < 0 ||
      point.distanceTo(p) > 40 ||
      blocked(camera.position, point);
    if (!bar.hidden) {
      bar.style.left = (1 + screen.x) * 50 + "%";
      bar.style.top = (1 - screen.y) * 50 + "%";
      bar.firstElementChild!.setAttribute("style", "width:" + f.hp + "%");
    }
  }
}
function draw(delta: number) {
  if (started && !running) return;
  clock.value += delta;
  const dtAnim = impact.freeze > 0 ? 0 : delta;
  for (const f of fighters)
    if (f.hp) {
      const root = f.rig.root;
      root.position.copy(f.p);
      const angle = Math.atan2(f.dir.x, f.dir.z);
      root.rotation.y +=
        Math.atan2(
          Math.sin(angle - root.rotation.y),
          Math.cos(angle - root.rotation.y),
        ) *
        (1 - Math.exp(-22 * dtAnim));
      f.rig.update(
        dtAnim,
        clock.value,
        f.speed,
        running && !f.ground,
        f.charge,
        f.action,
        f.elapsed / f.length,
        f.wall,
      );
      f.aura.visible = f.charge;
      f.aura.position.copy(f.p);
    }
  syncRigs();
  particles(dtAnim);
  scroll.position.y = 1.45 + 0.23 * Math.sin(time * 3);
  scroll.rotation.y = time * 2;
  if (relic.visible) burst(relic.position, 0xffd74d, 2, 0.65, 0.085, 1, 3, 0.7);
  sun.target.position.copy(player.p);
  sun.position.copy(player.p).add(new V(24, 41, 14));
  view.shake = Math.max(view.shake, impact.shake);
  impact.shake = 0;
  impact.flash = Math.max(0, impact.flash - delta);
  if (started) view.update(player.p, input, delta);
  else {
    camera.position.copy(player.p).add(new V(-2.6, 1.75, 4));
    camera.lookAt(player.p.add(new V(-2.6, 0.53, -2)));
  }
  if (running) hud();
  renderer.render(scene, camera);
}
async function init() {
  await createWorld();
  spawns.forEach(([x, z], id) => {
    const f = new Fighter(id, x, z);
    if (id) {
      brains.push(new Brain(f));
      const bar = document.createElement("div");
      bar.className = "enemy";
      bar.innerHTML = "<i></i>";
      el("hud").append(bar);
      bars[id] = bar;
    } else player = f;
  });
  syncRigs = batchRigs(
    scene,
    fighters.map((f) => f.rig),
  );
  world.step();
  ring();
  draw(0.016);
  if (!context) el("mode").textContent = "Battle Royale · Modo compatible";
  play.disabled = false;
  play.textContent = "Entrar al valle　→";

  loop(step, draw);
  if (import.meta.env.DEV)
    Object.assign(window, {
      game: {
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
