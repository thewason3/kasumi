import { arts } from "../combat/elements";
import { Fighter, fighters, dt, blocked } from "../combat/fighter";
import { V, ray } from "../physics/world";
import type { Vector3 } from "three";
enum State {
  Patrol,
  Flank,
  Dodge,
  Attack,
  Escape,
  Recover,
  Seek,
}
export class Brain {
  state = State.Patrol;
  think = 0;
  target?: Fighter;
  rangedDelay = 1.4 + Math.random() * 1.8;
  punchDelay = 0.38;
  pursuing = false;
  side = 1;
  avoid = 0;
  last = new V();
  constructor(public f: Fighter) {}
  tick(t: number, radius: number, scroll?: Vector3) {
    const f = this.f,
      p = f.p,
      rad = Math.hypot(p.x, p.z);
    this.rangedDelay -= dt;
    this.punchDelay -= dt;
    this.think -= dt;
    this.avoid -= dt;
    if (this.think <= 0) {
      this.think = 0.25 + Math.random() * 0.2;
      if (p.distanceTo(this.last) < 0.34) this.avoid = 0.6;
      this.last.copy(p);
      if (Math.random() < 0.22) this.side *= -1;
      this.target = fighters
        .filter(
          (e) => e !== f && e.hp > 0 && e.p.distanceTo(p) < (t > 30 ? 180 : 23),
        )
        .sort((a, b) => a.p.distanceTo(p) - b.p.distanceTo(p))[0];
      const range = this.target?.p.distanceTo(p) ?? 999;
      this.pursuing = range < 8 || f.id % 2 === 1;
      this.state =
        rad > radius - 3
          ? State.Escape
          : f.hurt > 0 && !f.cd.dash && range > 3.5
            ? State.Dodge
            : f.chakra < 20 && range > 9
              ? State.Recover
              : scroll && f.id % 2 === 0 && range > 6
                ? State.Seek
                : !this.target
                  ? State.Patrol
                  : this.pursuing
                    ? State.Attack
                    : State.Flank;
    }
    const enemy = this.target,
      d = new V();
    switch (this.state) {
      case State.Escape:
        d.copy(p).negate();
        break;
      case State.Recover:
        f.move(d, false, false, false, true);
        return;
      case State.Seek:
        if (scroll) d.copy(scroll).sub(p);
        break;
      case State.Patrol:
        d.set(
          Math.sin(t * 0.6 + f.id),
          0,
          Math.cos(t * 0.6 + f.id),
        ).addScaledVector(p, -0.045);
        break;
      case State.Dodge:
      case State.Flank:
      case State.Attack:
        if (enemy && enemy.hp > 0) {
          const aim = enemy.p.sub(p),
            range = aim.length();
          d.copy(aim).setY(0).normalize();
          const clear = !blocked(p, enemy.p);
          if (range <= 2.65 && clear && Math.abs(aim.y) < 1.15) {
            this.avoid = 0;
            if (range <= 1.08) d.setScalar(0);
            if (!f.action && f.hurt <= 0 && this.punchDelay <= 0) {
              f.strike(enemy, d);
              this.punchDelay =
                f.length + (f.combo === 3 ? 0.66 : 0.09 + Math.random() * 0.11);
            }
          } else if (
            !this.pursuing &&
            range > 8 &&
            range < 17 &&
            clear &&
            this.rangedDelay <= 0 &&
            !f.action &&
            f.hurt <= 0
          ) {
            aim.y -= 0.26;
            aim.normalize();
            if (
              !f.cd.cast &&
              f.chakra >= arts[f.element].cost &&
              Math.random() < 0.6
            )
              f.start("cast", aim);
            else if (!f.cd.throw) f.start("throw", aim);
            this.rangedDelay = 3.8 + Math.random();
          }
          if (range > 4 && this.state !== State.Attack)
            d.addScaledVector(
              new V(-d.z, 0, d.x),
              this.side * (this.state === State.Dodge ? 5 : 0.32),
            );
        } else this.think = 0;
    }
    d.setY(0).normalize();
    const obstacle = d.lengthSq() && ray(p, d, 1.65);
    if (obstacle || this.avoid > 0)
      d.applyAxisAngle(new V(0, 1, 0), this.side * 1.13);
    f.move(
      d,
      this.state === State.Escape ||
        this.state === State.Seek ||
        (this.state === State.Attack && !!enemy && enemy.p.distanceTo(p) > 4),
      !!obstacle && f.ground,
      this.state === State.Dodge,
    );
  }
}
