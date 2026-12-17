import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import type { Fighter } from "./fighter";
import { V, scene, world, height, ray } from "../physics/world";
import { sound, rush } from "../engine/sound";
import { burst, ripple, ember } from "./effects";
import { toon } from "../shaders/ink";

// Orden circular de ventajas. Los valores se fijan al iniciar cada técnica.
export const arts = [
  {
    name: "Katon",
    label: "Fuego",
    effect: "Explosión",
    cost: 30,
    cd: 4,
    time: 0.65,
    speed: 23,
    range: 59,
    radius: 4.5,
    damage: 34,
    plus: 48,
    push: 15,
    color: 0xff6033,
    light: 0xffe071,
    path: "M12 1Q23 10 20 18Q18 23 12 23Q18 17 11 12Q13 17 8 19L9 23Q1 19 5 8L8 13Q13 8 12 1",
  },
  {
    name: "Fuuton",
    label: "Viento",
    effect: "Empuje",
    cost: 20,
    cd: 2.6,
    time: 0.43,
    speed: 30,
    range: 26,
    radius: 3.3,
    damage: 20,
    plus: 30,
    push: 32,
    color: 0x40edb7,
    light: 0xc3fff4,
    path: "M2 7H13A2 2 0 1 0 11 5H8A5 5 0 1 1 13 10H2ZM1 12H19A2 2 0 1 0 17 10H14A5 5 0 1 1 19 15H1ZM5 17H11A4 4 0 1 1 7 21H10A1 1 0 1 0 11 20H5Z",
  },
  {
    name: "Raiton",
    label: "Rayo",
    effect: "Parálisis",
    cost: 28,
    cd: 3.6,
    time: 0.39,
    speed: 55,
    range: 31,
    radius: 1.8,
    damage: 26,
    plus: 38,
    push: 4,
    color: 0xb794ff,
    light: 0xf3e8ff,
    path: "M14 1L3 14H10L8 23L21 9H14L17 1Z",
  },
  {
    name: "Doton",
    label: "Tierra",
    effect: "Muro",
    cost: 25,
    cd: 5,
    time: 0.56,
    speed: 15,
    range: 3.4,
    radius: 2.7,
    damage: 18,
    plus: 28,
    push: 17,
    color: 0xe9a04b,
    light: 0xffdf91,
    path: "M1 20L8 6L13 14L17 4L23 20ZM3 22H22V24H3Z",
  },
  {
    name: "Suiton",
    label: "Agua",
    effect: "Ola",
    cost: 24,
    cd: 3.2,
    time: 0.52,
    speed: 18,
    range: 29,
    radius: 3.4,
    damage: 24,
    plus: 36,
    push: 21,
    color: 0x38adff,
    light: 0xb6f6ff,
    path: "M12 1C9 7 4 10 4 15A8 8 0 0 0 20 15Q20 11 12 1M7 14Q10 20 16 18Q8 24 7 14",
  },
];
export function clash(a: number, b: number, strongA = false, strongB = false) {
  const score = (x: number, y: number, strong: boolean) =>
    (strong ? 125 : 100) * ((x + 1) % 5 === y ? 1.15 : 1);
  return Math.sign(score(a, b, strongA) - score(b, a, strongB));
}
const down = new V(0, -1, 0),
  up = new V(0, 1, 0),
  forward = new V(0, 0, 1),
  identity = new T.Quaternion();
const sphere = new T.IcosahedronGeometry(1, 1),
  cube = new T.BoxGeometry(),
  band = new T.TorusGeometry(1, 0.049, 5, 32, 4.6);
const paints = new Map<number, T.MeshBasicMaterial>();
function piece(
  parent: T.Object3D,
  geo: T.BufferGeometry,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  if (!paints.has(c))
    paints.set(c, new T.MeshBasicMaterial({ color: c, side: T.DoubleSide }));
  const m = new T.Mesh<T.BufferGeometry, T.Material>(geo, paints.get(c)!);
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  parent.add(m);
  return m;
}
function bolt(root: T.Group, c: number, length: number, phase: number) {
  let prev = new V();
  for (let i = 1; i <= 8; i++) {
    const next = new V(
      Math.sin(i * 2.5 + phase) * 0.38,
      Math.sin(i * 4.2 + phase) * 0.37,
      (-length * i) / 8,
    );
    const vec = next.clone().sub(prev);
    const line = piece(
      root,
      cube,
      c,
      0,
      0,
      0,
      0.075,
      0.075,
      vec.length() + 0.04,
    );
    line.position.lerpVectors(prev, next, 0.5);
    line.quaternion.setFromUnitVectors(forward, vec.normalize());
    prev = next;
  }
}
function form(id: number) {
  const root = new T.Group(),
    { color, light } = arts[id];
  if (id === 0) {
    piece(root, sphere, light, 0, 0, 0, 0.54, 0.54, 0.65);
    for (let i = 0; i < 7; i++) {
      const t = (i * 2 * Math.PI) / 7;
      piece(
        root,
        sphere,
        i % 2 ? color : 0xff9320,
        0.43 * Math.cos(t),
        0.43 * Math.sin(t),
        -0.4,
        0.18,
        0.19,
        0.86 + i * 0.08,
      );
    }
    for (let i = 0; i < 2; i++)
      piece(root, band, 0xffedac, 0, 0, 0, 0.77, 0.77, 0.77).rotation.set(
        1.2,
        i * 1.5,
        0,
      );
  } else if (id === 1) {
    for (let i = 0; i < 4; i++) {
      const arc = piece(
        root,
        band,
        i % 2 ? color : light,
        0,
        0,
        -i * 0.42,
        1.55 - i * 0.18,
        0.92 - i * 0.09,
        1,
      );
      arc.rotation.z = i * 1.85;
    }
  } else if (id === 2) {
    piece(root, sphere, light, 0, 0, 0, 0.28, 0.28, 0.6);
    bolt(root, color, 5, 0);
    bolt(root, 0xffffff, 4.8, 2);
  } else if (id === 3) {
    for (let i = -2; i <= 2; i++)
      piece(
        root,
        cube,
        i % 2 ? color : light,
        i * 0.43,
        -0.3,
        0,
        0.37,
        0.71 - 0.14 * Math.abs(i),
        0.48,
      ).rotation.z = -i * 0.19;
  } else {
    for (let i = -5; i <= 5; i++) {
      const h = 1.05 - i * i * 0.023;
      piece(
        root,
        sphere,
        i % 2 ? 0x1873e8 : color,
        i * 0.29,
        h * 0.5 - 0.67,
        0,
        0.33,
        h * 0.68,
        0.53,
      );
      piece(root, sphere, light, i * 0.29, h - 0.54, 0.19, 0.3, 0.22, 0.4);
    }
  }
  return root;
}
const templates = arts.map((_, i) => form(i));
type Spell = {
  owner: Fighter;
  id: number;
  enhanced: boolean;
  mesh: T.Group;
  dir: T.Vector3;
  left: number;
  age: number;
};
const spells: Spell[] = [];
const barriers: { body: R.RigidBody; mesh: T.Group; left: number }[] = [];
const fires: { p: T.Vector3; left: number }[] = [];
export function release(owner: Fighter) {
  const id = owner.casting,
    art = arts[id],
    dir = owner.aim.clone();
  if (id === 3 || id === 4) dir.setY(0).normalize();
  const p = owner.p.addScaledVector(up, 0.31);
  const mesh = templates[id].clone();
  mesh.position.copy(p);
  mesh.quaternion.setFromUnitVectors(forward, dir);
  if (owner.empowered) mesh.scale.setScalar(1.32);
  scene.add(mesh);
  spells.push({
    owner,
    id,
    enhanced: owner.empowered,
    mesh,
    dir,
    left: art.range,
    age: 0,
  });
  ripple(p, art.light, owner.empowered ? 2.9 : 1.65, 0.32);
  if (!owner.id) {
    sound(
      [170, 570, 1100, 105, 310][id],
      id === 2 ? 120 : 42,
      0.43,
      0.085,
      id === 2 ? "sawtooth" : "triangle",
    );
    rush([1900, 3400, 6200, 680, 2300][id], 0.41, 0.26);
  }
}
function wall(s: Spell, p: T.Vector3) {
  const q = new T.Quaternion().setFromUnitVectors(forward, s.dir);
  const w = s.enhanced ? 2.5 : 1.85,
    h = s.enhanced ? 1.65 : 1.27;
  for (const offset of [0, -0.85, -1.65]) {
    const base = p.clone().addScaledVector(s.dir, offset);
    const floor = ray(base.clone().addScaledVector(up, 1), down, 5);
    if (!floor || floor.normal.y < 0.6) continue;
    base.y += 1 - floor.timeOfImpact;
    const center = base.clone().addScaledVector(up, h);
    if (
      world.intersectionWithShape(
        center,
        q,
        new R.Cuboid(w, h - 0.18, 0.34),
        R.QueryFilterFlags.EXCLUDE_SENSORS,
        undefined,
        undefined,
        undefined,
        (c) => !!c.parent(),
      )
    )
      continue;
    if (
      ray(
        s.owner.p,
        center.clone().sub(s.owner.p).normalize(),
        center.distanceTo(s.owner.p),
      )
    )
      continue;
    const body = world.createRigidBody(
      R.RigidBodyDesc.fixed()
        .setTranslation(center.x, center.y, center.z)
        .setRotation(q),
    );
    world.createCollider(R.ColliderDesc.cuboid(w, h, 0.34), body);
    const mesh = new T.Group();
    mesh.position.copy(base);
    mesh.quaternion.copy(q);
    for (let i = -3; i <= 3; i++) {
      const x = (i * 2 * w) / 7;
      const rock = piece(
        mesh,
        cube,
        0x885135,
        x,
        h - 0.1,
        0,
        (2 * w) / 7 - 0.022,
        h * 2 + 0.12 * Math.cos(i * 4),
        0.69,
      );
      rock.material = toon(i % 2 ? 0xba7851 : 0x90543a);
      piece(mesh, cube, 0xffbd56, x, h * 1.57, 0, (2 * w) / 7, 0.065, 0.71);
      piece(
        mesh,
        cube,
        0xf3ba70,
        x,
        h * 2 - 0.09,
        0,
        (2 * w) / 7 - 0.02,
        0.11,
        0.71,
      );
    }
    scene.add(mesh);
    barriers.push({ body, mesh, left: s.enhanced ? 6 : 4 });
    return;
  }
}
// Formas específicas del impacto. Comparten geometría y materiales con los proyectiles.
const echoes: { root: T.Group; id: number; age: number; r: number }[] = [];
function echo(p: T.Vector3, id: number, r: number) {
  const root = new T.Group(),
    { color, light } = arts[id];
  root.position.copy(p);
  if (id === 2) {
    for (let j = 0; j < 3; j++) {
      const fork = new T.Group();
      bolt(fork, j === 1 ? 0xffffff : color, j === 1 ? 5 : 3, j);
      fork.rotation.set(1.5 + j * 0.18, 0, (j - 1) * 0.55);
      root.add(fork);
    }
  } else if (id === 1) {
    for (let j = 0; j < 4; j++) {
      const arc = piece(root, band, j % 2 ? light : color, 0, 0, 0, 1, 1, 0.55);
      arc.rotation.set(1.48 + j * 0.12, j * 1.9, 0, "YXZ");
    }
  } else {
    for (let j = 0; j < 12; j++) {
      const rock = id === 3;
      const m = piece(
        root,
        rock ? cube : sphere,
        rock ? 0xaa6236 : j % 3 ? color : light,
        0,
        0,
        0,
        1,
        1,
        1,
      );
      if (rock) m.material = toon(j % 2 ? 0xcf8855 : 0x985029);
    }
  }
  root.scale.setScalar(0.01);
  echoes.push({ root, id, age: 0, r });
  scene.add(root);
}
function updateEchoes(dt: number) {
  for (let i = echoes.length - 1; i >= 0; i--) {
    const e = echoes[i],
      { root, id, r } = e;
    const t = (e.age += dt) / (id === 2 ? 0.32 : 0.52);
    if (t >= 1) {
      scene.remove(root);
      echoes.splice(i, 1);
      continue;
    }
    const fade = 1 - t * t;
    root.scale.setScalar(1);
    if (id === 2) {
      root.rotation.y = Math.floor(t * 9) * 1.9;
      root.scale.set(fade, 0.65 + 0.35 * fade, fade);
    } else if (id === 1) {
      root.rotation.y = t * 6;
      root.children.forEach((m, j) => {
        m.position.y = t * (j + 1) * 0.69 - 0.5;
        m.scale.setScalar((0.32 + t * 0.6 + j * 0.09) * r * fade);
      });
    } else {
      root.children.forEach((m, j) => {
        const a = j * 2.4,
          rad = r * (0.11 + 0.74 * t) * (0.5 + (j % 4) * 0.16);
        const h = ((j % 3) + 2) * (id === 4 ? 2.6 : 1.85) * t * (1 - t);
        m.position.set(Math.cos(a) * rad, h - 0.36, Math.sin(a) * rad);
        m.rotation.set(id === 3 ? t * 6 : 0.53, a, t * (id === 3 ? 8 : 0.65));
        const width = (id === 0 ? 0.41 : id === 3 ? 0.24 : 0.15) * fade;
        m.scale.set(
          width,
          id === 3 ? width : width * (id === 4 ? 4 : 2),
          width,
        );
      });
    }
  }
}
function flash(p: T.Vector3, id: number, r: number) {
  echo(p, id, r);
  const { color, light } = arts[id];
  ember.position.copy(p);
  ember.color.setHex(color);
  ember.intensity = 145;
  ripple(p, color, r, 0.42);
  ripple(p, light, r * 0.81, 0.37, undefined, 1.32);
  burst(p, color, 69, 9, 0.35, 0.46, 1.9);
  burst(p, light, 43, 7, 0.18, 0.33, 2.7);
}
function detonate(
  s: Spell,
  actors: Fighter[],
  impact: { shake: number },
  rock?: R.RigidBody | null,
) {
  const { id, enhanced, owner } = s,
    art = arts[id],
    p = s.mesh.position;
  const wet = height(p.x, p.z) < 0 && p.y < 1.6;
  const r = art.radius + (enhanced ? 1 : 0) + (id === 2 && wet ? 2 : 0);
  flash(p, id, r);
  if (actors[0].p.distanceTo(p) < 23) {
    sound(
      [115, 260, 920, 86, 190][id],
      29,
      0.48,
      0.19,
      id === 2 ? "square" : "triangle",
    );
    rush([1200, 2800, 4400, 490, 1950][id], 0.58, 0.36);
    impact.shake = id === 3 ? 0.09 : 0.055;
  }
  for (const f of actors) {
    if (!f.hp || f === owner || f.inv > 0) continue;
    const diff = f.p.sub(p);
    if (diff.length() > r || ray(p, diff.clone().normalize(), diff.length()))
      continue;
    f.damage(
      Math.round((enhanced ? art.plus : art.damage) * owner.power),
      owner,
      art.push * (enhanced ? 1.3 : 1),
      art.name + (enhanced ? " +" : ""),
    );
    if (id === 2) {
      f.hurt = enhanced ? 0.74 : 0.51;
      f.cancelCombo();
    }
    if (id === 1) f.push.y = 7;
  }
  if (id === 3) wall(s, p);
  if (id === 2 && rock) {
    const b = barriers.find((x) => x.body.handle === rock.handle);
    if (b) b.left = 0;
  }
  if (id === 0) {
    if (wet) burst(p, 0xeafcff, 53, 3, 0.35, 0.84, 3);
    else if (Math.abs(p.y - height(p.x, p.z)) < 2.7)
      fires.push({ p: new V(p.x, height(p.x, p.z) + 0.13, p.z), left: 2.2 });
  }
}
export function updateElements(
  dt: number,
  actors: Fighter[],
  impact: { shake: number },
) {
  updateEchoes(dt);
  ember.intensity *= 0.87;
  for (const s of spells) {
    const { mesh, dir, id } = s,
      art = arts[id],
      p = mesh.position;
    const travel = Math.min(
      s.left,
      art.speed * dt + (s.age === 0 && id === 0 ? 1 : 0),
    );
    const delta = dir.clone().multiplyScalar(travel);
    if (id === 3 || id === 4)
      delta.y = Math.max(
        -0.4,
        Math.min(
          0.4,
          Math.max(0, height(p.x + delta.x, p.z + delta.z)) + 0.78 - p.y,
        ),
      );
    const shape =
      id === 1 || id === 4
        ? new R.Cuboid(1.49, 0.37, 0.34)
        : new R.Ball(id === 0 ? 0.42 : 0.32);
    const hit = world.castShape(
      p,
      id === 1 || id === 4
        ? new T.Quaternion().setFromUnitVectors(forward, dir)
        : identity,
      delta,
      shape,
      0,
      1,
      true,
      R.QueryFilterFlags.EXCLUDE_SENSORS,
      undefined,
      undefined,
      s.owner.body,
    );
    p.addScaledVector(delta, hit ? Math.max(0, hit.time_of_impact - 0.015) : 1);
    s.age += dt;
    s.left -= travel;
    if (id < 3) mesh.rotateZ(dt * [8, 12, 29][id]);
    if (id === 4)
      mesh.scale.y =
        (s.enhanced ? 1.32 : 1) * (1 + 0.14 * Math.sin(s.age * 18));
    if (ember.intensity < 45) {
      ember.position.copy(p);
      ember.color.setHex(art.color);
      ember.intensity = 48;
    }
    burst(p, art.color, 7, 1.8, 0.18, 0.24, 0.48, 0.5);
    burst(p, art.light, 4, 2, 0.11, 0.18, 0.7, 0.44);
    if (id === 4)
      for (const fire of fires)
        if (p.distanceTo(fire.p) < 2.4 && fire.left > 0) {
          fire.left = 0;
          burst(fire.p, 0xf1ffff, 28, 2, 0.25, 0.65, 2);
        }
    if (hit || s.left <= 0) {
      detonate(s, actors, impact, hit?.collider.parent());
      s.left = 0;
    }
  }
  for (let i = 0; i < spells.length; i++)
    for (let j = i + 1; j < spells.length; j++) {
      const a = spells[i],
        b = spells[j];
      if (
        a.left <= 0 ||
        b.left <= 0 ||
        a.owner === b.owner ||
        a.mesh.position.distanceToSquared(b.mesh.position) > 1.8
      )
        continue;
      const winner = clash(a.id, b.id, a.enhanced, b.enhanced);
      if (winner <= 0) a.left = 0;
      if (winner >= 0) b.left = 0;
      flash(a.mesh.position, winner < 0 ? b.id : a.id, 2.4);
    }
  for (let i = spells.length - 1; i >= 0; i--)
    if (spells[i].left <= 0) scene.remove(spells.splice(i, 1)[0].mesh);
  for (let i = barriers.length - 1; i >= 0; i--) {
    const b = barriers[i];
    b.left -= dt;
    if (b.left <= 0) {
      burst(b.mesh.position, 0xd29658, 43, 4, 0.21, 0.44, 2);
      scene.remove(b.mesh);
      world.removeRigidBody(b.body);
      barriers.splice(i, 1);
    }
  }
  for (let i = fires.length - 1; i >= 0; i--) {
    const fire = fires[i];
    if ((fire.left -= dt) <= 0) fires.splice(i, 1);
    else burst(fire.p, 0xff7118, 6, 1, 0.18, 0.44, 1.4, 1.35);
  }
}
export function clearElements() {
  for (const e of echoes) scene.remove(e.root);
  echoes.length = 0;
  for (const s of spells) scene.remove(s.mesh);
  for (const b of barriers) {
    world.removeRigidBody(b.body);
    scene.remove(b.mesh);
  }
  spells.length = barriers.length = fires.length = 0;
  ember.intensity = 0;
}
