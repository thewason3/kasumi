import { arts } from "../combat/elements";
import { Fighter, fighters, dt, blocked, duration } from "../combat/fighter";
import { V, ray, height } from "../physics/world";
import type { Vector3 } from "three";

// Distancia preferida, intervalo entre defensas y prioridad del pergamino.
const profiles = [
  { range: 5, rest: 2.25, relic: true }, // Kasumi
  { range: 1.1, rest: 2.6, relic: false }, // Rei, presión continua
  { range: 9, rest: 2.1, relic: true }, // Akio, tierra y fuego
  { range: 2.3, rest: 1.55, relic: false }, // Sora, guardia y cobertura
  { range: 7, rest: 2.35, relic: true }, // Yume, movilidad
  { range: 4, rest: 2.8, relic: false }, // Ren, fuego y cuerpo a cuerpo
];
const up = new V(0, 1, 0);
type State =
  | "patrol"
  | "attack"
  | "flank"
  | "escape"
  | "recover"
  | "seek"
  | "retreat"
  | "guard"
  | "dodge"
  | "counter";
export class Brain {
  state: State = "patrol";
  target?: Fighter;
  private get profile() {
    return profiles[this.f.identity];
  }
  private last = new V();
  private remembered = new V();
  private memory = 0;
  private think = 0;
  private stuck = 0;
  private side = 1;
  private ranged = 1.2;
  private punch = 0.35;
  private defend = 0;
  private guarding = 0;
  private retreat = 0;
  private recover = false;
  private observations = 0;
  constructor(public f: Fighter) {
    this.side = f.id % 2 ? 1 : -1;
    this.ranged += 0.23 * f.id;
  }
  private sense(p: Vector3, t: number) {
    this.think = 0.18 + Math.random() * 0.12;
    if (this.last.distanceToSquared(p) < 0.06 && this.f.speed > 3) {
      this.stuck = 0.52;
      this.side *= -1;
    }
    this.last.copy(p);
    let score = Infinity,
      seen: Fighter | undefined;
    for (const other of fighters) {
      if (other === this.f || !other.hp) continue;
      const pos = other.p,
        range = p.distanceTo(pos);
      if (range > (t > 30 ? 52 : 25) || blocked(p, pos)) continue;
      const crowd = fighters.reduce(
        (n, a) => n + Number(a !== this.f && a.opponent === other && a.hp > 0),
        0,
      );
      const value =
        range +
        crowd * 2.6 -
        (other === this.target ? 2.5 : 0) -
        (other === this.f.last ? 1.8 : 0) -
        (other.hp < 25 ? 1 : 0);
      if (value < score) {
        seen = other;
        score = value;
      }
    }
    this.target = seen;
    if (seen) {
      this.memory = 1.65;
      this.remembered.copy(seen.p);
    }
    if (this.f.chakra < 18) this.recover = true;
    if (this.f.chakra > 58) this.recover = false;
  }
  private path(p: Vector3, d: Vector3, radius: number) {
    const f = this.f;
    const route = d.clone();
    const choices =
      this.stuck > 0
        ? [1.24, -1.24, 1.85, -1.85, 0]
        : [0, 0.63, -0.63, 1.15, -1.15, 1.73, -1.73];
    for (const a of choices) {
      const option = route.clone().applyAxisAngle(up, a * this.side);
      const ahead = p.clone().addScaledVector(option, 2.25);
      if (
        Math.hypot(ahead.x, ahead.z) >
        Math.max(radius - 1, Math.hypot(p.x, p.z)) + 0.1
      )
        continue;
      if (!ray(p, option, 1.65)) {
        d.copy(option);
        const low = ray(p.clone().addScaledVector(up, -0.52), d, 1.2);
        return !!low && low.normal.y < 0.5 && f.ground;
      }
    }
    return f.ground;
  }
  tick(t: number, radius: number, scroll?: Vector3) {
    const f = this.f,
      p = f.p,
      rad = Math.hypot(p.x, p.z),
      d = new V();
    this.ranged -= dt;
    this.punch -= dt;
    this.stuck -= dt;
    this.memory -= dt;
    this.retreat -= dt;
    this.defend -= dt;
    this.guarding -= dt;
    if ((this.think -= dt) <= 0 || this.target?.hp === 0) this.sense(p, t);
    const enemy = this.target;
    const diff = enemy?.p.sub(p),
      range = diff?.length() ?? Infinity;
    const clear = !!diff && !blocked(p, enemy!.p);
    const toward = diff?.clone().setY(0).normalize() ?? f.dir.clone();
    const escape = rad > Math.max(0.55, radius - Math.min(3, radius * 0.25));
    const ready = !f.action && f.hurt <= 0 && f.cd.dash <= duration.dash - 0.17;
    const counter = f.counter;
    f.counter = undefined;
    if (
      !escape &&
      counter?.hp &&
      ready &&
      counter.p.distanceTo(p) < 3.2 &&
      !blocked(p, counter.p)
    ) {
      this.guarding = 0;
      f.guard(false, toward);
      f.strike(counter, toward);
      this.state = "counter";
      this.punch = f.length + 0.14;
      f.move(d);
      return;
    }
    // Reaccionar al movimiento visible con retraso, sin leer las teclas del jugador.
    const threatened =
      clear &&
      enemy &&
      !enemy.fired &&
      enemy.dir.dot(toward) < -0.55 &&
      ((enemy.action.startsWith("strike") && range < 3.35) ||
        (enemy.action === "cast" && range < 15));
    this.observations = threatened ? this.observations + dt : 0;
    if (
      !escape &&
      enemy &&
      ready &&
      this.defend <= 0 &&
      this.observations >= (f.identity === 3 ? 0.067 : 0.1)
    ) {
      this.defend = this.profile.rest;
      if (enemy.action === "cast" || f.identity === 4) {
        if (!f.cd.dash) {
          for (const sign of [this.side, -this.side]) {
            const side = new V(-toward.z, 0, toward.x).multiplyScalar(sign);
            const end = p.clone().addScaledVector(side, 4.6);
            if (Math.hypot(end.x, end.z) > radius - 0.35 || ray(p, side, 4.6))
              continue;
            this.side = sign;
            this.state = "dodge";
            f.guard(false, toward);
            f.move(side, false, false, true);
            return;
          }
        }
      } else this.guarding = 0.32;
    }
    if (!escape && this.guarding > 0 && ready && clear && range < 3.6) {
      this.state = "guard";
      f.guard(true, toward);
      f.move(d);
      return;
    }
    f.guard(false, toward);
    if (
      f.hurt > 0 &&
      f.hp < 28 &&
      enemy &&
      !f.cd.swap &&
      range < 3 &&
      !escape &&
      rad < radius - 4
    ) {
      f.swap(enemy);
      this.retreat = 0.85;
      f.move(d);
      return;
    }
    let sprint = false;
    if (escape) {
      this.state = "escape";
      d.copy(p).negate();
      sprint = true;
    } else if (this.recover && range > 10 && ready && height(p.x, p.z) >= 0) {
      this.state = "recover";
      f.move(d, false, false, false, true);
      return;
    } else if (
      scroll &&
      this.profile.relic &&
      range > 5 &&
      Math.hypot(scroll.x, scroll.z) < radius - 1
    ) {
      this.state = "seek";
      d.copy(scroll).sub(p);
      sprint = true;
    } else if (!enemy || !diff || !clear) {
      this.state = "patrol";
      if (this.memory > 0) d.copy(this.remembered).sub(p);
      else
        d.set(
          Math.sin(t * 0.75 + f.id),
          0,
          Math.cos(t * 0.75 + f.id),
        ).addScaledVector(p, -0.095);
    } else {
      d.copy(toward);
      const close = range < 2.85 && Math.abs(diff.y) < 1.2;
      const side = new V(-d.z, 0, d.x).multiplyScalar(this.side);
      if (this.retreat > 0 && rad < radius - 3) {
        this.state = "retreat";
        d.negate().addScaledVector(side, 0.55);
        sprint = true;
      } else if (close) {
        this.state = "attack";
        if (range < 1.08) d.setScalar(0);
        if (ready && this.punch <= 0) {
          if (enemy.guarding && enemy.dir.dot(toward) < -0.3) {
            d.copy(side);
            this.state = "flank";
          } else {
            f.strike(
              enemy,
              toward,
              !f.chain && f.identity === 4
                ? 7
                : !f.chain && f.identity === 5
                  ? 3
                  : 0,
            );
            this.punch =
              f.length +
              (f.combo === 3 && f.identity !== 1
                ? 0.53
                : 0.09 + Math.random() * 0.12);
          }
        }
      } else {
        if (!f.action && !f.cd.cast) {
          const [main, alt] = f.ninja.arts;
          const switchAt = [6, 0, 5.7, 0, 6, 8][f.identity];
          const secondary =
            f.identity === 0 || f.identity === 4
              ? range < switchAt
              : range > switchAt;
          const preferred = alt !== undefined && secondary ? alt : main;
          f.element =
            f.chakra >= arts[preferred].cost
              ? preferred
              : alt !== undefined && arts[alt].cost < arts[main].cost
                ? alt
                : main;
        }
        const art = arts[f.element];
        const canCast = !f.cd.cast && f.chakra >= art.cost;
        const spacing = canCast ? this.profile.range : 1.4;
        this.state = "flank";
        if (range > spacing + 2) {
          d.addScaledVector(side, 0.23);
          sprint = true;
        } else
          d.multiplyScalar((range - spacing) * 0.52).addScaledVector(
            side,
            0.85,
          );
        if (ready && this.ranged <= 0 && range < 19) {
          if (canCast && (f.element !== 3 || range < 5.8)) {
            const lead = Math.min(0.45, range / art.speed + art.time * 0.32);
            const ahead = new V()
              .copy(enemy.body.linvel())
              .setY(0)
              .multiplyScalar(lead)
              .clampLength(0, 2.7);
            const aim = diff.clone().add(ahead);
            aim.y -= 0.3;
            if (!blocked(p, p.clone().add(aim))) {
              f.start("cast", aim);
              this.ranged = art.cd + 0.36;
              if (f.hp < 42) this.retreat = 1.4;
            }
          } else if (range > 9 && !f.cd.throw) {
            f.start("throw", diff.clone().addScaledVector(up, -0.34));
            this.ranged = 3.4;
          }
        }
      }
    }
    d.setY(0).normalize();
    const jump = !!d.lengthSq() && this.path(p, d, radius);
    if (height(p.x, p.z) < 0.2 && f.chakra >= 6) sprint = true;
    f.move(d, sprint, jump || (f.wall && this.stuck > 0));
  }
}
