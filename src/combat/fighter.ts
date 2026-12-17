import { ninjas } from "./ninjas";
import { Traversal } from "../physics/traversal";
import { halfSegment, radius, limitFall } from "../physics/landing";
import { sound, rush } from "../engine/sound";
import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import {
  world,
  scene,
  V,
  ray,
  height,
  trunkByCollider,
} from "../physics/world";
import { Rig } from "../animation/rig";
import { arts, clearElements, release, updateElements } from "./elements";
import { burst, ripple } from "./effects";
import { field, toon } from "../shaders/ink";
export const fighters: Fighter[] = [];
export const dt = 1 / 60;
export const duration = { dash: 1.65, throw: 1.1, cast: 4, swap: 10 };
export const moves = [
  { name: "Puño derecho", time: 0.28, damage: 13, push: 3.7 },
  { name: "Puño izquierdo", time: 0.28, damage: 13, push: 3.7 },
  { name: "Patada alta", time: 0.49, damage: 22, push: 15 },
  { name: "Gancho bajo", time: 0.27, damage: 9, push: 3 },
  { name: "Ascendente", time: 0.32, damage: 11, push: 2 },
  { name: "Patada aérea", time: 0.49, damage: 19, push: 24 },
  { name: "Barrido", time: 0.46, damage: 16, push: 9 },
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
  strolling = false;
  maxHp = 100;
  power = 1;
  alias = "";
  speed = 0;
  travel = new Traversal();
  ground = false;
  onTree = false;
  wall = false;
  charge = false;
  focus = 0;
  identity = 0;
  get ninja() {
    return ninjas[this.identity];
  }
  private selected = 0;
  get element() {
    return this.selected;
  }
  set element(id: number) {
    if (this.ninja.arts.includes(id)) this.selected = id;
  }
  equip(identity: number) {
    this.identity = identity;
    this.element = this.ninja.arts[0];
    this.casting = this.element;
  }
  directKick = false;
  casting = 0;
  castCooldown = 4;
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
    this.equip(id);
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
    look?: T.Vector3,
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
    const tr = this.travel;
    tr.tick(dt, sprint);
    if (
      this.hurt > 0 ||
      this.action ||
      this.guarding ||
      dash ||
      charge ||
      (!sprint && !tr.mounting)
    )
      tr.cancel();
    tr.steer(p, d, dt);
    const floor = ray(p, down, 1.04);
    const surfaceVy = tr.surfaceStep(
      p,
      v.y,
      sprint &&
        !!d.lengthSq() &&
        !charge &&
        !this.action &&
        this.hurt <= 0 &&
        !tr.flying &&
        !floor?.collider.parent(),
      this.chakra,
      dt,
    );
    this.ground =
      (!!floor && floor.normal.y > 0.5 && v.y < 2 && v.y > -5) ||
      (tr.water && p.y > 0.79);
    this.onTree =
      this.ground && !!floor && trunkByCollider.has(floor.collider.handle);
    if (tr.water) this.chakra = Math.max(0, this.chakra - 17 * dt);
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
      this.chakra + dt * (this.charge ? 32 : tr.water ? 0 : this.buff ? 10 : 3),
    );
    if (this.charge) burst(p, 0x33ceff, 5, 0.6, 0.074, 0.65, 2.8, 0.83);
    if (this.hurt > 0) d.setScalar(0);
    if (d.lengthSq() && !this.action && !this.guarding) this.dir.copy(d);
    // Dos sondas laterales cubren juntas estrechas entre tramos de muro.
    const side = new V(-d.z, 0, d.x);
    const hit =
      tr.canGrip &&
      sprint &&
      d.lengthSq() &&
      this.chakra > (this.wall ? 1 : 5) &&
      !this.charge &&
      !this.action &&
      !this.guarding &&
      !dash &&
      this.cd.dash <= duration.dash - 0.17
        ? (ray(p, d, 0.8) ??
          ray(p.clone().addScaledVector(side, 0.14), d, 0.8) ??
          ray(p.clone().addScaledVector(side, -0.14), d, 0.8))
        : null;
    const climbing = this.wall;
    const tree = hit ? trunkByCollider.get(hit.collider.handle) : undefined;
    const normal = hit ? new V().copy(hit.normal) : undefined;
    this.wall =
      !!hit &&
      !!normal &&
      Math.abs(normal.y) < 0.32 &&
      normal.dot(d) < -0.15 &&
      v.y < 9 &&
      tr.climb(p, tree, normal, dt, hit.collider.handle);
    if (climbing && !this.wall && v.y > 0 && !jump) tr.crest(p);
    if (climbing && this.chakra <= 1) tr.release();
    if (this.wall && tree) d.copy(tree.base).sub(p).setY(0).normalize();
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
    let vy = this.wall ? 8 : surfaceVy;
    if (
      climbing &&
      !this.wall &&
      tr.canGrip &&
      sprint &&
      v.y > 0 &&
      !this.action &&
      !tr.flying
    )
      vy = Math.max(vy, 6);
    if (jump && tr.canSpring && this.chakra >= 8 && !rushing) {
      this.chakra -= 8;
      vy = tr.spring(p, look ?? d, !this.id);
      this.jumps = 1;
      this.wall = this.ground = false;
    } else if (jump && this.jumps < 2 && this.hurt <= 0 && !rushing) {
      tr.cancel();
      tr.water = false;
      this.ground = false;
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
                : tr.wading
                  ? 3.2
                  : sprint
                    ? 10
                    : this.strolling
                      ? 1.68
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
      const dive = this.directKick && this.combo === 6 && delta.y < 0;
      if (
        dive &&
        this.poseTime < 0.5 &&
        !this.fired &&
        height < 2.6 &&
        !blocked(p, this.opponent.p)
      ) {
        const remaining = Math.max(0.05, this.length * 0.46 - this.elapsed);
        vy = Math.min(vy, Math.max(-10, (delta.y + 0.43) / remaining));
      }
      delta.y = 0;
      const gap = delta.length();
      if (
        height < (dive ? 2.6 : 1.3) &&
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
    if (tr.flying && !rushing) {
      tr.propel(p, vel);
      this.speed = vel.length();
      this.dir.copy(vel).normalize();
    }
    if (rushing) {
      const tail = p.clone().addScaledVector(this.dashDir, -0.42);
      burst(tail, 0x8dfcff, 8, 0.7, 0.12, 0.2, 0, 0.44);
      for (const sign of [-1, 1]) {
        const foot = tail
          .clone()
          .add(
            new V(
              this.dashDir.z * sign * 0.25,
              -0.36,
              -this.dashDir.x * sign * 0.25,
            ),
          );
        burst(foot, 0xe2ffff, 3, 0.1, 0.075, 0.24, 0, 0.05);
      }
    }
    vel.y = rushing ? 1 : vy;
    if (this.wall && tree && normal) {
      // La presión horizontal no debe frenar el ascenso por rozamiento.
      vel.x *= 0.23;
      vel.z *= 0.23;
    }
    if (
      climbing &&
      !this.wall &&
      !tr.canGrip &&
      !tr.mounting &&
      normal &&
      !rushing &&
      !jump
    ) {
      vel.copy(normal).setY(-2).multiplyScalar(2);
    }
    if (tr.mounting) tr.mount(p, vel, d);
    vel.add(this.push);
    this.push.multiplyScalar(0.82);
    if (Math.hypot(p.x, p.z) > 73)
      vel.addScaledVector(new V(-p.x, 0, -p.z).normalize(), 17);
    limitFall(p, vel, dt);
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
  strike(
    enemy: Fighter | undefined,
    forward: T.Vector3,
    kick: 0 | 3 | 6 | 7 = 0,
  ) {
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
    this.start("strike", enemy ? enemy.p.sub(this.p) : forward, kick);
  }
  start(
    kind: "strike" | "cast" | "throw",
    aim: T.Vector3,
    kick: 0 | 3 | 6 | 7 = 0,
  ) {
    if (
      this.guarding ||
      this.action ||
      this.hurt > 0 ||
      (this.charge && kind !== "cast")
    )
      return;
    this.approach = 0;
    if (kind === "strike") {
      this.directKick = !!kick;
      this.combo =
        kick ||
        (this.chain > 0 &&
        this.comboTarget &&
        this.comboTarget === this.opponent
          ? (this.combo % 6) + 1
          : 1);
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
      if (
        this.cd[kind] ||
        (kind === "cast" && this.chakra < arts[this.element].cost)
      )
        return;
      if (kind === "cast") {
        this.casting = this.element;
        const art = arts[this.casting];
        this.empowered = this.focus === 1 && this.chakra >= art.cost + 15;
        this.chakra -= art.cost + (this.empowered ? 15 : 0);
        this.castCooldown = art.cd;
        if (!this.id) sound(90, 370, 0.36, 0.11, "triangle");
      }
      this.cd[kind] = kind === "cast" ? this.castCooldown : duration[kind];
      this.action = kind;
      this.length = kind === "cast" ? arts[this.casting].time : 0.34;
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
      burst(hand, arts[this.casting].color, 5, 1, 0.125, 0.16, 1, 0.23);
    }
    if (this.action.startsWith("strike")) {
      const kick = this.combo === 3 || this.combo >= 6;
      const height =
        this.combo === 7
          ? -0.46
          : this.combo === 3
            ? 0.32
            : this.combo === 6
              ? -0.09
              : 0.26;
      const phase = this.poseTime;
      const swingStart = this.approach + 0.36 * (this.length - this.approach);
      if (this.elapsed >= swingStart && this.elapsed - dt < swingStart) {
        ripple(
          this.p.addScaledVector(up, height),
          kick ? 0xffb02c : 0xffedc1,
          kick ? 1.16 : 0.74,
          0.16,
          this.dir,
          this.combo === 2 ? -0.32 : 0.22,
        );
        if (!this.id) rush(kick ? 1350 : 3200, kick ? 0.29 : 0.15, 0.22);
      }
      if (!this.fired && phase >= 0.43 && phase <= 0.68) {
        const p = this.p;
        const center = p
          .clone()
          .addScaledVector(this.dir, kick ? 0.85 : 0.74)
          .addScaledVector(up, height);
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
            if (!this.directKick) this.comboTarget = victim;
            if (this.combo === 5 && victim.hp) {
              // El impulso compartido permite continuar sin teletransportar las cápsulas.
              for (const f of [this, victim]) {
                const v = f.body.linvel();
                f.body.setLinvel(new V(v.x, 7.6, v.z), true);
                f.push.y = 0;
              }
            }
            if (this.combo === 6) victim.push.y = -10;
            if (this.combo === 7) victim.hurt = 0.29;
            if (kick && (!this.id || !victim.id)) {
              sound(93, 34, 0.18, 0.24);
              impact.freeze = 0.048;
            }
            burst(center, 0xfff7aa, 10, 5, 0.049, 0.18, 0.35);
          }
        }
      }
    } else if (
      !this.fired &&
      this.elapsed >= this.length * (this.action === "cast" ? 0.58 : 0.37)
    ) {
      this.fired = true;
      if (this.action === "cast") release(this);
      else shoot(this);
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
      burst(this.p, 0xffc238, 12, 6, 0.06);
      burst(this.p, 0xffffda, 7, 5, 0.04);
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
      this.travel = new Traversal();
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
  time: number;
}[] = [];
const blade = new T.OctahedronGeometry(0.125);
function shoot(owner: Fighter) {
  if (!owner.id) sound(960, 230, 0.15, 0.075, "triangle");
  const dir = owner.aim,
    p = owner.p.addScaledVector(up, 0.31).addScaledVector(dir, 1);
  const mesh = new T.Mesh(blade, toon(0x292642));
  mesh.scale.z = 3;
  mesh.quaternion.setFromUnitVectors(new V(0, 0, 1), dir);
  scene.add(mesh);
  mesh.position.copy(p);
  const vel = dir.clone().multiplyScalar(38);
  vel.y += 2.4;
  const body = world.createRigidBody(
    R.RigidBodyDesc.dynamic()
      .setTranslation(p.x, p.y, p.z)
      .setLinvel(vel.x, vel.y, vel.z)
      .setGravityScale(0.43)
      .setCcdEnabled(true),
  );
  world.createCollider(R.ColliderDesc.ball(0.11).setSensor(true), body);
  shots.push({ owner, body, mesh, time: 2.6 });
}
export function projectiles() {
  updateElements(dt, fighters, impact);
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i],
      { owner, body, mesh } = s,
      p = new V().copy(body.translation()),
      travel = p.clone().sub(mesh.position);
    const hit = world.castShape(
      mesh.position,
      new T.Quaternion(),
      travel,
      new R.Ball(0.11),
      0,
      1,
      true,
      R.QueryFilterFlags.EXCLUDE_SENSORS,
      undefined,
      undefined,
      owner.body,
    );
    mesh.position.copy(p);
    burst(p, 0xdffaff, 2, 1, 0.05, 0.26, 1, 0.08);
    if (hit || (s.time -= dt) < 0) {
      if (hit) {
        burst(p, 0xfde1ad, 10, 3, 0.07);
        const victim = fighters.find(
          (f) =>
            f !== owner &&
            f.hp > 0 &&
            f.body.handle === hit.collider.parent()?.handle,
        );
        victim?.damage(15, owner, 4, "Kunai");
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
  clearElements();
  Object.assign(impact, { freeze: 0, shake: 0, flash: 0 });
  for (const f of fighters) {
    const [x, z] = spawns[f.id];
    restoreFighter(f, x, z);
  }
  world.step();
}
export function restoreFighter(f: Fighter, x: number, z: number) {
  Object.assign(f, {
    travel: new Traversal(),
    hp: 100,
    chakra: 100,
    buff: false,
    speed: 0,
    ground: false,
    wall: false,
    charge: false,
    focus: 0,
    empowered: false,
    casting: f.element,
    castCooldown: 4,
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
  f.previous.copy(f.p);
}
