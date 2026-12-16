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
  attack = 1 + Math.random() * 2;
  side = 1;
  avoid = 0;
  last = new V();
  constructor(public f: Fighter) {}
  tick(t: number, radius: number, scroll?: Vector3) {
    const f = this.f,
      p = f.p,
      rad = Math.hypot(p.x, p.z);
    this.attack -= dt;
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
      this.state =
        rad > radius - 3
          ? State.Escape
          : f.hurt > 0 && !f.cd.dash
            ? State.Dodge
            : f.chakra < 20 && range > 9
              ? State.Recover
              : scroll && f.id % 2 === 0 && range > 6
                ? State.Seek
                : !this.target
                  ? State.Patrol
                  : range < 2.1 ||
                      (range < 16 &&
                        !blocked(p, this.target.p) &&
                        this.attack <= 0)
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
          aim.y -= 0.26;
          aim.normalize();
          d.copy(aim);
          if (this.state === State.Attack && this.attack <= 0 && range < 17) {
            if (range < 2.25) {
              f.start("strike", aim);
              this.attack = 0.46 + Math.random() * 0.27;
            } else if (!blocked(p, enemy.p)) {
              if (!f.cd.cast && f.chakra >= 30 && Math.random() < 0.45)
                f.start("cast", aim);
              else f.start("throw", aim);
              this.attack = 1.45 + Math.random();
            }
          }
          if (range < 1.52) d.setScalar(0);
          else if (this.state !== State.Attack)
            d.addScaledVector(
              new V(-aim.z, 0, aim.x),
              this.side *
                (this.state === State.Dodge ? 5 : range > 9 ? 0.34 : 0.65),
            );
        } else this.think = 0;
    }
    d.setY(0).normalize();
    const obstacle = d.lengthSq() && ray(p, d, 1.65);
    if (obstacle || this.avoid > 0)
      d.applyAxisAngle(new V(0, 1, 0), this.side * 1.13);
    f.move(
      d,
      this.state === State.Escape || this.state === State.Seek,
      !!obstacle && f.ground,
      this.state === State.Dodge,
    );
  }
}
