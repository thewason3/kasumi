import type { RigidBody } from "@dimforge/rapier3d-compat";
import { V, ray } from "./world";

export const halfSegment = 0.53,
  radius = 0.37;
const diameter = radius * 2;
const height = halfSegment * 2 + diameter;
const down = new V(0, -1, 0);
type Actor = { body: RigidBody; hp: number; id: number };

// Un fotograma de caída puede recorrer más que el radio de la cápsula.
// Comprobar los pies también en la posición horizontal prevista, antes de Rapier.
export function limitFall(
  p: InstanceType<typeof V>,
  vel: InstanceType<typeof V>,
  dt: number,
) {
  if (vel.y >= -2) return;
  const feet = halfSegment + radius;
  const travel = -vel.y * dt;
  const next = p.clone().addScaledVector(vel, dt).setY(p.y);
  for (const from of [p, next]) {
    const floor = ray(from, down, feet + travel + 0.025);
    if (!floor || floor.normal.y < 0.45 || floor.timeOfImpact < feet - 0.09)
      continue;
    const gap = Math.max(0, floor.timeOfImpact - feet - 0.005);
    vel.y = Math.max(vel.y, -gap / dt);
  }
}

// Después de las órdenes de movimiento y antes de Rapier, impedir que el
// controlador vuelva a anular el deslizamiento sobre una cabeza redondeada.
export function separateLandings(fighters: Actor[], dt: number) {
  const live = fighters
    .filter((f) => f.hp > 0)
    .map((f) => ({
      f,
      p: new V().copy(f.body.translation()),
      v: new V().copy(f.body.linvel()),
    }))
    .sort((a, b) => a.p.y - b.p.y);
  for (let i = 1; i < live.length; i++) {
    const upper = live[i];
    for (let j = i - 1; j >= 0; j--) {
      const lower = live[j];
      const gap = upper.p.y - lower.p.y;
      if (gap < 2 * halfSegment - 0.08) continue;
      const predicted = gap + (upper.v.y - lower.v.y) * dt;
      if (predicted > height + 0.055 || (upper.v.y > 1 && predicted > gap))
        continue;
      const axis = upper.p.clone().sub(lower.p).setY(0);
      const distance = axis.length();
      if (distance >= diameter + 0.035) continue;
      // No apartar a quien está de pie encima de una plataforma independiente.
      if (ray(upper.p, down, height / 2 + 0.035)) continue;
      const relative = upper.v.clone().sub(lower.v).setY(0);
      if (distance > 0.025) axis.normalize();
      else if (relative.lengthSq() > 0.01) axis.copy(relative).normalize();
      else axis.set((upper.f.id + lower.f.id) % 2 ? 1 : -1, 0, 0);
      const speed = relative.dot(axis);
      if (speed > 4.5) continue;
      // Si hay una pared, salir tangencialmente. La cápsula y el motor
      // siguen resolviendo el contacto real con la pared y el suelo.
      const probe = upper.p.clone().addScaledVector(down, halfSegment);
      let exit = axis;
      for (const turn of [0, 1, -1, 2, -2, 3, -3, 4]) {
        const candidate = axis
          .clone()
          .applyAxisAngle(down, (turn * Math.PI) / 4);
        if (
          !ray(probe, candidate, radius + 0.32) &&
          !ray(upper.p, candidate, radius + 0.32)
        ) {
          exit = candidate;
          break;
        }
      }
      if (speed < 0) upper.v.addScaledVector(axis, -speed);
      upper.v.addScaledVector(
        exit,
        Math.max(0, 4.5 - upper.v.clone().sub(lower.v).dot(exit)),
      );
      upper.f.body.setLinvel(upper.v, true);
    }
  }
}
