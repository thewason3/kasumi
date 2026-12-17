import type { Vector3 } from "three";
import { V, ray, river, height, trees } from "./world";
import { burst, ripple } from "../combat/effects";
import { sound } from "../engine/sound";

const up = new V(0, 1, 0);
// Puntos de contacto de los cilindros físicos, sin usar las copas decorativas.
export function nextTree(p: Vector3, normal: Vector3, look: Vector3) {
  let best = Infinity,
    goal: Vector3 | undefined;
  for (const tree of trees) {
    const diff = tree.base.clone().sub(p).setY(0);
    const gap = diff.length() - tree.r - 0.37;
    if (gap < 2 || gap > 12 || p.y > tree.top + 0.4) continue;
    const dir = diff.normalize();
    if (dir.dot(normal) < 0.12) continue;
    const score = gap * 0.45 - 6 * dir.dot(look) - dir.dot(normal);
    if (score >= best || ray(p, dir, gap - 0.2)) continue;
    best = score;
    goal = tree.base.clone().setY(p.y);
  }
  return goal;
}

export class Traversal {
  water = false;
  wading = false;
  private wake = 0;
  private surface = false;
  private contact = 0;
  private normal = new V();
  private flight = 0;
  private catchTime = 0;
  private heading = new V();
  private goal?: Vector3;
  get phase() {
    return 1 - this.flight / (this.goal ? 0.86 : 0.31);
  }
  get flying() {
    return this.flight > 0;
  }
  get attached() {
    return this.catchTime > 0;
  }
  get canSpring() {
    return this.contact > 0;
  }
  cancel() {
    this.contact = this.flight = this.catchTime = 0;
    this.goal = undefined;
  }
  surfaceStep(
    p: Vector3,
    vy: number,
    run: boolean,
    chakra: number,
    dt: number,
  ) {
    const wet =
      Math.abs(p.x - river(p.z)) < 5.5 && height(p.x, p.z) < 0 && p.y < 1.22;
    const balance =
      wet &&
      run &&
      vy < (this.water ? 6.1 : 2) &&
      chakra >= (this.water ? 0.3 : 6);
    this.water = balance;
    this.wading = wet && !balance && p.y < 0.81;
    this.wake -= dt;
    if (wet !== this.surface) {
      if (wet) {
        burst(p.clone().setY(0.08), 0x99eeff, 16, 2, 0.09, 0.28, 2);
        this.wake = 0;
      }
      this.surface = wet;
    }
    if (balance)
      burst(p.clone().setY(0.09), 0xe1ffff, 3, 1.2, 0.085, 0.36, 1.6, 0.28);
    if (balance && this.wake <= 0) {
      const foot = p.clone().setY(0.055);
      ripple(foot, 0xcaffff, 1.05, 0.41);
      burst(foot, 0x75eaff, 7, 1.5, 0.08, 0.25, 1.1);
      this.wake = 0.115;
    }
    // Mantener los pies a la altura de la superficie con velocidad acotada.
    return balance ? Math.max(-5, Math.min(6, (0.92 - p.y) * 19 + 0.24)) : vy;
  }
  steer(p: Vector3, d: Vector3, dt: number) {
    this.flight -= dt;
    this.contact -= dt;
    this.catchTime -= dt;
    if (this.goal && (this.flying || this.attached)) {
      this.heading.copy(this.goal).sub(p).setY(0).normalize();
    }
    if (this.flying || this.attached) d.copy(this.heading);
  }
  grip(normal: Vector3) {
    this.normal.copy(normal).setY(0).normalize();
    this.contact = 0.105;
    if (this.flying && this.goal) {
      this.flight = 0;
      this.catchTime = 0.6;
    }
  }
  destination(p: Vector3, look: Vector3) {
    return nextTree(p, this.normal, look);
  }
  spring(p: Vector3, look: Vector3, local: boolean) {
    this.goal = this.destination(p, look);
    this.heading.copy(
      this.goal ? this.goal.clone().sub(p).normalize() : this.normal,
    );
    this.flight = this.goal ? 0.86 : 0.31;
    this.catchTime = this.contact = 0;
    burst(p, 0x89ffdc, 20, 3, 0.088, 0.26, 1.3);
    ripple(p, 0xb2ffef, 1.25, 0.25, this.heading);
    if (local) sound(220, 810, 0.17, 0.055);
    return this.goal ? 9 : 10.5;
  }
  propel(p: Vector3, vel: Vector3) {
    vel.copy(this.heading).multiplyScalar(this.goal ? 15.5 : 11.5);
    burst(
      p.clone().addScaledVector(up, -0.35),
      0x72ffdf,
      3,
      0.45,
      0.09,
      0.24,
      0,
      0.24,
    );
  }
}
