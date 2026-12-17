import { halfSegment, radius } from "../physics/landing";
import { sound, rush } from "../engine/sound";
import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import { world, scene, V, ray, height } from "../physics/world";
import { Rig } from "../animation/rig";
import { burst, ripple, ember } from "./effects";
import { field, toon } from "../shaders/ink";
export const fighters: Fighter[] = [];
export const dt = 1 / 60;
export const duration = { dash: 1.65, throw: 1.1, cast: 4, swap: 10 };
export const moves = [
  { name: "Puño derecho", time: 0.28, damage: 13, push: 3.7 },
  { name: "Puño izquierdo", time: 0.28, damage: 13, push: 3.7 },
  { name: "Patada", time: 0.39, damage: 22, push: 15 },
  { name: "Gancho bajo", time: 0.27, damage: 9, push: 3 },
  { name: "Ascendente", time: 0.32, damage: 11, push: 2 },
  { name: "Remate aéreo", time: 0.45, damage: 19, push: 24 },
];
export const hits: {
  victim: Fighter;
  source: Fighter;
  amount: number;
  label: string;
  p: T.Vector3;
}[] = [];
export const impact = { freeze: 0, shake: 0, flash: 0 };
const up = new V(0, 1, 0),
  down = new V(0, -1, 0);
export class Fighter {
  rig: Rig;
  body: R.RigidBody;
  hp = 100;
  chakra = 100;
  buff = false;
  speed = 0;
  ground = false;
  wall = false;
  charge = false;
  focus = 0;
  empowered = false;
  previous = new V();
  dir = new V(0, 0, -1);
  push = new V();
  dashDir = new V();
  aim = new V();
  jumps = 0;
  cd = { dash: 0, throw: 0, cast: 0, swap: 0 };
  inv = 0;
  hurt = 0;
  action = "";
  elapsed = 0;
  length = 1;
  guarding = false;
  parry = 0;
  parryCooldown = 0;
  counter?: Fighter;
  defending = 0;
  comboTarget?: Fighter;
  combo = 0;
  chain = 0;
  opponent?: Fighter;
  approach = 0;
  private entryRight = new V();
  get poseTime() {
    return Math.max(
      0,
      (this.elapsed - this.approach) / (this.length - this.approach),
    );
  }
  fired = false;
  last?: Fighter;
  aura = new T.Mesh(new T.SphereGeometry(1, 14, 12), field("aura"));
  constructor(
    public id: number,
    x: number,
    z: number,
  ) {
    this.rig = new Rig(
      [0xf33228, 0x8c55fb, 0xffae1a, 0x15ddc1, 0xe74794, 0x79cc36][id],
      id,
    );
    this.body = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(x, height(x, z) + 1, z)
        .lockRotations()
        .setCcdEnabled(true)
        .setCanSleep(false),
    );
    world.createCollider(
      R.ColliderDesc.capsule(halfSegment, radius).setFriction(0).setMass(1),
      this.body,
    );
    scene.add(this.rig.root, this.aura);
    this.aura.scale.set(0.72, 1.28, 0.72);
    this.aura.visible = false;
    fighters.push(this);
  }
  get p() {
    return new V().copy(this.body.translation());
  }
  move(
    d: T.Vector3,
    sprint = false,
    jump = false,
    dash = false,
    charge = false,
  ) {
    for (const k of Object.keys(this.cd) as (keyof typeof duration)[])
      this.cd[k] = Math.max(0, this.cd[k] - dt);
    this.inv -= dt;
    this.hurt -= dt;
    this.chain -= dt;
    this.parry -= dt;
    this.parryCooldown -= dt;
    this.defending -= dt;
    if (this.chain <= 0) this.comboTarget = undefined;
    const p = this.p,
      v = this.body.linvel();
    this.ground = !!ray(p, down, 1.04) && v.y < 2 && v.y > -5;
    if (this.ground) this.jumps = 0;
    this.charge = charge && !this.guarding && !this.action && this.hurt <= 0;
    const prior = this.focus;
    this.focus = this.charge ? Math.min(1, this.focus + dt / 0.75) : 0;
    if (this.focus === 1 && prior < 1) {
      ripple(p, 0x5eedff, 2, 0.38);
      if (!this.id) sound(320, 940, 0.33);
    }
    this.chakra = Math.min(
      100,
      this.chakra + dt * (this.charge ? 32 : this.buff ? 10 : 3),
    );
    if (this.charge) burst(p, 0x33ceff, 5, 0.6, 0.074, 0.65, 2.8, 0.83);
    if (this.hurt > 0) d.setScalar(0);
    if (d.lengthSq() && !this.action && !this.guarding) this.dir.copy(d);
    // Dos sondas laterales cubren juntas estrechas entre tramos de muro.
    const side = new V(-d.z, 0, d.x);
    const hit =
      sprint && d.lengthSq() && this.chakra > 1 && !this.charge
        ? (ray(p, d, 0.8) ??
          ray(p.clone().addScaledVector(side, 0.14), d, 0.8) ??
          ray(p.clone().addScaledVector(side, -0.14), d, 0.8))
        : null;
    this.wall = !!hit && Math.abs(hit.normal.y) < 0.32 && v.y < 9;
    if (this.wall) {
      this.chakra -= dt * 19;
      this.jumps = 1;
    }
    if (
      dash &&
      !this.cd.dash &&
      this.hurt <= 0 &&
      (!this.action || this.action.startsWith("strike"))
    ) {
      this.cancelCombo();
      this.guarding = false;
      this.charge = false;
      if (!this.id) sound(420, 75, 0.2, 0.04, "triangle");
      this.cd.dash = duration.dash;
      this.dashDir.copy(d.lengthSq() ? d : this.dir);
      this.inv = 0.12;
    }
    const rushing = this.cd.dash > duration.dash - 0.17;
    let vy = this.wall ? 8 : v.y;
    if (jump && this.jumps < 2 && this.hurt <= 0) {
      vy = 10;
      this.jumps++;
      this.wall = false;
      burst(p.clone().addScaledVector(up, -0.8), 0xf8efd4, 13, 3, 0.1);
    }
    this.speed = rushing
      ? 25
      : this.wall
        ? 8
        : d.length() *
          (this.guarding
            ? 2.5
            : this.charge
              ? 1.25
              : this.action
                ? 2
                : sprint
                  ? 10
                  : 5.8) *
          (this.buff ? 1.26 : 1);
    const vel = (rushing ? this.dashDir : d).clone().multiplyScalar(this.speed);
    if (
      !rushing &&
      this.action.startsWith("strike") &&
      this.opponent?.hp &&
      this.hurt <= 0
    ) {
      const delta = this.opponent.p.sub(p);
      const height = Math.abs(delta.y);
      delta.y = 0;
      const gap = delta.length();
      if (
        height < 1.3 &&
        gap < 5.5 &&
        gap > 0.01 &&
        !blocked(p, this.opponent.p)
      ) {
        const forward = delta.normalize();
        if (this.poseTime < 0.61) this.dir.copy(forward);
        // El desplazamiento pasa por la cápsula de Rapier. Una esquiva aún puede evitar el contacto.
        if (this.poseTime <= 0.51 && !this.fired) {
          const step = Math.min(13, Math.max(0, gap - 0.89) / dt);
          vel.copy(forward).multiplyScalar(step);
          // Abrir el primer paso para que el cuerpo no tape al rival en la mira.
          if (
            !this.id &&
            this.combo === 1 &&
            this.ground &&
            gap < 2.3 &&
            this.entryRight.lengthSq()
          ) {
            const lateral = forward.dot(this.entryRight);
            const side = lateral < -0.08 ? -1 : 1;
            const tangent = new V(forward.z, 0, -forward.x).multiplyScalar(
              side,
            );
            const offset = 0.62 - Math.abs(lateral);
            if (
              offset > 0 &&
              !ray(p, tangent, 0.82) &&
              ray(p.clone().addScaledVector(tangent, 0.46), down, 1.25)
            ) {
              vel.addScaledVector(tangent, Math.min(5.6, offset * gap * 23));
            }
          }
          this.speed = vel.length();
        } else if (gap < 1.15 && vel.dot(forward) > 0)
          vel.addScaledVector(forward, -vel.dot(forward));
      }
    }
    if (rushing) burst(p, 0x8dfcff, 12, 1, 0.17, 0.28, 0, 0.6);
    vel.y = rushing ? 1 : vy;
    vel.add(this.push);
    this.push.multiplyScalar(0.82);
    if (Math.hypot(p.x, p.z) > 73)
      vel.addScaledVector(new V(-p.x, 0, -p.z).normalize(), 17);
    this.body.setLinvel(vel, true);
    this.advance();
  }
  cancelCombo() {
    this.action = "";
    this.opponent = this.comboTarget = undefined;
    this.approach = this.chain = 0;
  }
  guard(active: boolean, front: T.Vector3) {
    const ready =
      active &&
      !this.action &&
      this.hurt <= 0 &&
      this.cd.dash <= duration.dash - 0.17;
    if (ready) {
      if (!this.guarding && this.parryCooldown <= 0) {
        this.parry = 0.15;
        this.parryCooldown = 0.6;
      }
      this.dir.copy(front);
    } else this.parry = 0;
    this.guarding = ready;
  }
  strike(enemy: Fighter | undefined, forward: T.Vector3) {
    if (
      this.hurt > 0 ||
      this.action ||
      this.guarding ||
      this.cd.dash > duration.dash - 0.17
    )
      return;
    this.charge = false;
    this.opponent = enemy;
    this.entryRight.set(-forward.z, 0, forward.x).normalize();
    this.start("strike", enemy ? enemy.p.sub(this.p) : forward);
  }
  start(kind: "strike" | "cast" | "throw", aim: T.Vector3) {
    if (
      this.guarding ||
      this.action ||
      this.hurt > 0 ||
      (this.charge && kind !== "cast")
    )
      return;
    this.approach = 0;
    if (kind === "strike") {
      this.combo =
        this.chain > 0 && this.comboTarget && this.comboTarget === this.opponent
          ? (this.combo % moves.length) + 1
          : 1;
      this.comboTarget = undefined;
      this.chain = 0.86;
      if (this.opponent)
        this.approach = T.MathUtils.clamp(
          (this.opponent.p.distanceTo(this.p) - 2.15) / 13,
          0,
          0.23,
        );
      this.length = this.approach + moves[this.combo - 1].time;
      this.action = kind + this.combo;
    } else {
      if (this.cd[kind] || (kind === "cast" && this.chakra < 30)) return;
      if (kind === "cast") {
        this.empowered = this.focus === 1 && this.chakra >= 45;
        this.chakra -= this.empowered ? 45 : 30;
        if (!this.id) sound(90, 370, 0.36, 0.11, "triangle");
      }
      this.cd[kind] = duration[kind];
      this.action = kind;
      this.length = kind === "cast" ? 0.65 : 0.34;
    }
    this.aim.copy(aim).normalize();
    this.dir.copy(aim).setY(0).normalize();
    this.elapsed = 0;
    this.fired = false;
  }
  advance() {
    if (!this.action) return;
    this.elapsed += dt;
    if (this.action === "cast" && !this.fired) {
      const hand = this.p
        .addScaledVector(this.dir, 0.62)
        .addScaledVector(up, 0.37);
      burst(hand, 0xff9e19, 5, 1, 0.125, 0.16, 1, 0.23);
    }
    if (this.action.startsWith("strike")) {
      const kick = this.combo === 3 || this.combo === 6;
      const phase = this.poseTime;
      const swingStart = this.approach + 0.36 * (this.length - this.approach);
      if (this.elapsed >= swingStart && this.elapsed - dt < swingStart) {
        ripple(
          this.p.addScaledVector(up, kick ? 0.06 : 0.33),
          kick ? 0xffb02c : 0xffedc1,
          kick ? 1.42 : 1.12,
          0.16,
          this.dir,
          this.combo === 2 ? -0.32 : 0.22,
        );
        if (!this.id) rush(3200, 0.19, 0.23);
      }
      if (!this.fired && phase >= 0.43 && phase <= 0.68) {
        const p = this.p;
        const center = p
          .clone()
          .addScaledVector(this.dir, kick ? 0.85 : 0.74)
          .addScaledVector(up, kick ? 0.08 : 0.31);
        // Ventana de contacto breve. Un golpe no puede dañar dos veces ni atravesar un muro.
        const contacts: Fighter[] = [];
        world.intersectionsWithShape(
          center,
          new T.Quaternion(),
          new R.Ball(kick ? 0.37 : 0.29),
          (c) => {
            const victim = fighters.find(
              (f) => f.body.handle === c.parent()?.handle,
            );
            if (
              victim &&
              victim !== this &&
              victim.hp > 0 &&
              victim.p.sub(p).dot(this.dir) > 0.22 &&
              !blocked(p, victim.p)
            )
              contacts.push(victim);
            return true;
          },
        );
        const victim =
          this.opponent && contacts.includes(this.opponent)
            ? this.opponent
            : contacts[0];
        if (victim) {
          this.fired = true;
          const move = moves[this.combo - 1];
          if (victim.receiveStrike(this, move)) {
            this.comboTarget = victim;
            if (this.combo === 5 && victim.hp) {
              // El impulso compartido permite continuar sin teletransportar las cápsulas.
              for (const f of [this, victim]) {
                const v = f.body.linvel();
                f.body.setLinvel(new V(v.x, 7.6, v.z), true);
                f.push.y = 0;
              }
            }
            if (this.combo === 6) victim.push.y = -10;
            burst(center, 0xfff7aa, 18, 5, 0.075, 0.18, 0.35);
          }
        }
      }
    } else if (
      !this.fired &&
      this.elapsed >= this.length * (this.action === "cast" ? 0.58 : 0.37)
    ) {
      this.fired = true;
      shoot(this, this.action === "cast");
    }
    if (this.elapsed >= this.length) {
      this.action = "";
      this.opponent = undefined;
      this.approach = 0;
    }
  }
  receiveStrike(attacker: Fighter, move: (typeof moves)[number]) {
    if (this.inv > 0) return false;
    const facing = attacker.p.sub(this.p).setY(0).normalize();
    if (this.guarding && facing.dot(this.dir) > 0.26) {
      const perfect = this.parry > 0;
      this.defending = 0.36;
      this.parry = 0;
      ripple(
        this.p.addScaledVector(facing, 0.42),
        perfect ? 0xffdc62 : 0x66edff,
        1.15,
        0.23,
        facing,
      );
      sound(perfect ? 980 : 540, 210, 0.15);
      if (perfect) {
        attacker.cancelCombo();
        attacker.hurt = 0.39;
        this.counter = attacker;
      } else {
        this.push.copy(facing).multiplyScalar(-move.push * 0.3);
        const before = this.hp;
        this.hp = Math.max(0, this.hp - Math.ceil(move.damage * 0.2));
        hits.push({
          source: attacker,
          victim: this,
          amount: before - this.hp,
          label: "Bloqueo",
          p: this.p,
        });
        if (!this.hp) this.knockout();
      }
      return false;
    }
    this.damage(move.damage, attacker, move.push, move.name);
    return true;
  }
  damage(amount: number, from?: Fighter, force = 0, label = "Impacto") {
    if (this.hp <= 0 || (from && this.inv > 0)) return;
    const oldHp = this.hp;
    this.hp = Math.max(0, this.hp - amount * (from?.id && this.id ? 0.64 : 1));
    if (from) {
      hits.push({
        victim: this,
        source: from,
        amount: oldHp - this.hp,
        label,
        p: this.p,
      });
      if (!this.id || !from.id) sound(150, 32, 0.23, 0.16, "triangle");
      this.last = from;
      this.hurt = 0.14;
      this.guarding = false;
      this.counter = undefined;
      if (this.action.startsWith("strike") && !this.fired) this.cancelCombo();
      this.push.copy(
        this.p.sub(from.p).setY(0).normalize().multiplyScalar(force),
      );
      this.push.y = force * 0.055;
      burst(this.p, 0xffc238, 26, 7, 0.09);
      burst(this.p, 0xffffda, 14, 5, 0.06);
      if (!this.id || !from.id) {
        impact.shake = force >= 15 ? 0.085 : 0.035;
        impact.freeze = force >= 15 ? 0.032 : 0.014;
        if (!this.id) impact.flash = 0.32;
      }
    }
    if (!this.hp) this.knockout();
  }
  private knockout() {
    this.body.setEnabled(false);
    this.rig.root.visible = this.aura.visible = false;
    burst(this.p, 0xffffff, 70, 4, 0.25, 0.7);
  }
  swap(enemy?: Fighter) {
    if (this.cd.swap) return;
    const old = this.p;
    for (let i = 0; i < 12; i++) {
      const next =
        i === 0 && enemy && enemy.p.distanceTo(old) < 12
          ? enemy.p.addScaledVector(enemy.dir, -2.4)
          : old
              .clone()
              .add(new V(Math.sin(i * 2.4) * 6, 0, Math.cos(i * 2.4) * 6));
      const floor = ray(next.clone().setY(old.y + 4), down, 30);
      if (!floor || floor.normal.y < 0.6) continue;
      next.y = old.y + 5 - floor.timeOfImpact;
      if (
        world.intersectionWithShape(
          next,
          new T.Quaternion(),
          new R.Capsule(halfSegment, radius),
        )
      )
        continue;
      if (!this.id) sound(700, 45, 0.44);
      this.cd.swap = duration.swap;
      this.inv = 0.7;
      this.hurt = 0;
      this.push.setScalar(0);
      this.body.setTranslation(next, true);
      this.body.setLinvel(new V(), true);
      this.cancelCombo();
      this.guarding = false;
      this.counter = undefined;
      burst(old, 0xdce5eb, 95, 3, 0.42, 0.85, 1, 0.95);
      const log = new T.Mesh(logGeo, toon(0x854128));
      scene.add(log);
      for (const s of [-1, 1]) {
        const end = new T.Mesh(endGeo, toon(0xe8ac62));
        end.position.y = s * 0.72;
        log.add(end);
      }
      const b = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(old.x, old.y, old.z)
          .setAngvel(new V(2, 1, 3)),
      );
      world.createCollider(R.ColliderDesc.cylinder(0.72, 0.25), b);
      logs.push({ b, log, time: 4 });
      return;
    }
  }
}
export function blocked(a: T.Vector3, b: T.Vector3) {
  return !!ray(a, b.clone().sub(a).normalize(), a.distanceTo(b));
}
const logs: { b: R.RigidBody; log: T.Mesh; time: number }[] = [],
  logGeo = new T.CylinderGeometry(0.25, 0.25, 1.44, 10),
  endGeo = new T.CylinderGeometry(0.251, 0.251, 0.02, 10);
const shots: {
  owner: Fighter;
  body: R.RigidBody;
  mesh: T.Mesh;
  fire: boolean;
  enhanced: boolean;
  time: number;
}[] = [];
const ball = new T.IcosahedronGeometry(0.48, 2),
  blade = new T.OctahedronGeometry(0.125),
  hot = new T.MeshBasicMaterial({ color: 0xffeb75 });
function shoot(owner: Fighter, fire: boolean) {
  if (!owner.id)
    sound(
      fire ? 170 : 960,
      fire ? 35 : 230,
      fire ? 0.5 : 0.15,
      0.075,
      "triangle",
    );
  const dir = owner.aim,
    p = owner.p.addScaledVector(up, 0.31).addScaledVector(dir, 1);
  const mesh = new T.Mesh(fire ? ball : blade, fire ? hot : toon(0x292642));
  const enhanced = fire && owner.empowered;
  if (fire) {
    mesh.scale.setScalar(enhanced ? 1.78 : 1.19);
    ripple(p, 0xffae21, enhanced ? 2.9 : 1.65, 0.32);
    if (!owner.id) rush(1900, 0.49, 0.31);
  } else {
    mesh.scale.z = 3;
    mesh.quaternion.setFromUnitVectors(new V(0, 0, 1), dir);
  }
  scene.add(mesh);
  mesh.position.copy(p);
  const vel = dir.clone().multiplyScalar(fire ? 23 : 38);
  if (!fire) vel.y += 2.4;
  const body = world.createRigidBody(
    R.RigidBodyDesc.dynamic()
      .setTranslation(p.x, p.y, p.z)
      .setLinvel(vel.x, vel.y, vel.z)
      .setGravityScale(fire ? 0 : 0.43)
      .setCcdEnabled(true),
  );
  world.createCollider(
    R.ColliderDesc.ball(fire ? 0.42 : 0.11).setSensor(true),
    body,
  );
  shots.push({ owner, body, mesh, fire, enhanced, time: 2.6 });
}
export function projectiles() {
  ember.intensity *= 0.87;
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i],
      { owner, body, mesh, fire } = s,
      p = new V().copy(body.translation()),
      travel = p.clone().sub(mesh.position);
    const hit = world.castShape(
      mesh.position,
      new T.Quaternion(),
      travel,
      new R.Ball(fire ? 0.42 : 0.11),
      0,
      1,
      true,
      R.QueryFilterFlags.EXCLUDE_SENSORS,
      undefined,
      undefined,
      owner.body,
    );
    mesh.position.copy(p);
    if (fire) {
      ember.position.copy(p);
      ember.intensity = Math.max(ember.intensity, s.enhanced ? 65 : 36);
      burst(
        p,
        0xff9a0b,
        8,
        1.4,
        s.enhanced ? 0.36 : 0.24,
        0.17,
        0.25,
        s.enhanced ? 0.94 : 0.64,
      );
    }
    burst(
      p,
      fire ? 0xff4c0b : 0xdffaff,
      fire ? 12 : 2,
      1,
      fire ? 0.23 : 0.05,
      0.26,
      1,
      fire ? 0.55 : 0.08,
    );
    if (hit || (s.time -= dt) < 0) {
      if (hit) {
        if (fire) {
          ember.position.copy(p);
          ember.intensity = 175;
          ripple(p, 0xffcf66, s.enhanced ? 5.5 : 4.5, 0.44);
          ripple(p, 0xff762b, 3.3, 0.54, undefined, 1.23);
          if (fighters[0].p.distanceTo(p) < 23) {
            rush(1200, 0.68, 0.5);
            sound(115, 29, 0.57, 0.25);
            impact.shake = 0.066;
          }
          burst(p, 0xff6516, 110, 9, 0.49, 0.55);
          burst(p, 0xffdd31, 78, 7, 0.33, 0.43);
        } else burst(p, 0xfde1ad, 10, 3, 0.07);
        for (const f of fighters)
          if (
            f !== owner &&
            f.hp > 0 &&
            (fire
              ? f.p.distanceTo(p) < (s.enhanced ? 5.5 : 4.5)
              : f.body.handle === hit.collider.parent()?.handle)
          )
            f.damage(
              s.enhanced ? 48 : fire ? 34 : 15,
              owner,
              s.enhanced ? 21 : fire ? 15 : 4,
              s.enhanced ? "Katon +" : fire ? "Katon" : "Kunai",
            );
      }
      scene.remove(mesh);
      world.removeRigidBody(body);
      shots.splice(i, 1);
    }
  }
  for (let i = logs.length - 1; i >= 0; i--) {
    const a = logs[i];
    a.log.position.copy(a.b.translation());
    a.log.quaternion.copy(a.b.rotation());
    if ((a.time -= dt) < 0) {
      world.removeRigidBody(a.b);
      scene.remove(a.log);
      logs.splice(i, 1);
    }
  }
}
export function resetBattle(spawns: number[][]) {
  for (const shot of shots) {
    scene.remove(shot.mesh);
    world.removeRigidBody(shot.body);
  }
  for (const entry of logs) {
    scene.remove(entry.log);
    world.removeRigidBody(entry.b);
  }
  hits.length = shots.length = logs.length = 0;
  ember.intensity = 0;
  Object.assign(impact, { freeze: 0, shake: 0, flash: 0 });
  for (const f of fighters) {
    const [x, z] = spawns[f.id];
    Object.assign(f, {
      hp: 100,
      chakra: 100,
      buff: false,
      speed: 0,
      ground: false,
      wall: false,
      charge: false,
      focus: 0,
      empowered: false,
      jumps: 0,
      cd: { dash: 0, throw: 0, cast: 0, swap: 0 },
      inv: 0,
      hurt: 0,
      action: "",
      elapsed: 0,
      length: 1,
      guarding: false,
      parry: 0,
      parryCooldown: 0,
      counter: undefined,
      defending: 0,
      comboTarget: undefined,
      combo: 0,
      chain: 0,
      opponent: undefined,
      approach: 0,
      fired: false,
      last: undefined,
    });
    f.dir.set(0, 0, -1);
    f.push.setScalar(0);
    f.rig.root.visible = true;
    f.body.setEnabled(true);
    f.body.setTranslation(new V(x, height(x, z) + 1, z), true);
    f.body.setLinvel(new V(), true);
  }
  world.step();
}
