import * as T from "three";
import { ray, V } from "../physics/world";
export class InputManager {
  held = new Set<string>();
  edges = new Set<string>();
  yaw = 0;
  pitch = 0.2;
  constructor() {
    onkeydown = (e) => {
      if (!e.repeat) this.edges.add(e.code);
      this.held.add(e.code);
      if (e.code === "Space") e.preventDefault();
    };
    onkeyup = (e) => this.held.delete(e.code);
    onmousemove = (e) => {
      if (document.pointerLockElement || e.buttons === 2) {
        this.yaw -= e.movementX * 0.003;
        this.pitch = T.MathUtils.clamp(
          this.pitch + e.movementY * 0.003,
          -0.82,
          1.23,
        );
      }
    };
    oncontextmenu = (e) => e.preventDefault();
    onmousedown = (e) => {
      if (e.button === 0 && e.target instanceof HTMLCanvasElement)
        this.edges.add("hit");
    };
    onblur = () => this.clear();
  }
  clear() {
    this.held.clear();
    this.edges.clear();
  }
  down(k: string) {
    return this.held.has(k);
  }
  move() {
    return new V(
      +this.down("KeyD") - +this.down("KeyA"),
      0,
      +this.down("KeyS") - +this.down("KeyW"),
    )
      .normalize()
      .applyAxisAngle(new V(0, 1, 0), this.yaw);
  }
  forward() {
    return new V(
      -Math.sin(this.yaw) * Math.cos(this.pitch),
      -Math.sin(this.pitch),
      -Math.cos(this.yaw) * Math.cos(this.pitch),
    );
  }
}
export class CameraController {
  camera = new T.PerspectiveCamera(61, 1, 0.05, 400);
  target = new V();
  shake = 0;
  update(p: T.Vector3, input: InputManager, dt: number) {
    const dir = input.forward();
    const aim = p.clone().add(new V(0, 1.57, 0));
    if (this.target.distanceTo(aim) > 4) this.target.copy(aim);
    this.target.lerp(aim, 1 - Math.exp(-21 * dt));
    const back = dir.clone().negate(),
      dist = ray(this.target, back, 5.1)?.timeOfImpact ?? 5.35;
    this.camera.position
      .copy(this.target)
      .addScaledVector(back, Math.max(0.12, dist - 0.25));
    this.camera.lookAt(this.target);
    this.camera.rotation.z += (Math.random() - 0.5) * this.shake;
    this.shake *= Math.exp(-18 * dt);
  }
}
export function loop(step: () => void, draw: (dt: number) => void) {
  let prev = performance.now(),
    bank = 0;
  function frame(now: number) {
    const dt = Math.min(0.12, (now - prev) / 1000);
    prev = now;
    bank += dt;
    while (bank >= 1 / 60) {
      step();
      bank -= 1 / 60;
    }
    draw(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
