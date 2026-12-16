import * as T from "three";
import { ray, V } from "../physics/world";
export class InputManager {
  held = new Set<string>();
  edges = new Set<string>();
  yaw = 0;
  active = false;
  sensitivity = 0.0042;
  turnX = 0;
  turnY = 0;
  manual = false;
  edge = 0;
  edgeTime = 0;
  update(dt: number) {
    // Los deltas del ratón ya representan desplazamiento desde el evento anterior.
    const dx = this.turnX * this.sensitivity,
      dy = this.turnY * this.sensitivity * 0.8;
    this.edgeTime -= dt;
    if (this.edgeTime <= 0) this.edge = 0;
    this.manual =
      Math.abs(dx) + Math.abs(dy) > 0.023 ||
      !!this.edge ||
      ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].some((k) =>
        this.down(k),
      );
    this.yaw -= dx + this.edge * dt * 2.9;
    this.pitch = T.MathUtils.clamp(this.pitch + dy, -0.95, 1.18);
    this.turnX = this.turnY = 0;
    this.yaw += (+this.down("ArrowLeft") - +this.down("ArrowRight")) * dt * 2.6;
    this.pitch = T.MathUtils.clamp(
      this.pitch + (+this.down("ArrowDown") - +this.down("ArrowUp")) * dt * 1.6,
      -0.95,
      1.18,
    );
  }
  pitch = 0.2;
  constructor() {
    onkeydown = (e) => {
      if (!e.repeat) this.edges.add(e.code);
      this.held.add(e.code);
      if (e.code === "Space") e.preventDefault();
    };
    onkeyup = (e) => this.held.delete(e.code);
    onmousemove = (e) => {
      if (!this.active) return;
      this.turnX += e.movementX;
      this.turnY += e.movementY;
      this.edgeTime = 0.3;
      this.edge = document.pointerLockElement
        ? 0
        : e.clientX <= 3
          ? -1
          : e.clientX >= innerWidth - 4
            ? 1
            : 0;
    };
    document.addEventListener("pointerlockchange", () => {
      this.edge = this.turnX = this.turnY = 0;
    });
    document.addEventListener("mouseleave", () => {
      this.edge = 0;
      this.held.delete("hit");
    });
    onmouseup = (e) => {
      if (!e.button) this.held.delete("hit");
    };
    oncontextmenu = (e) => e.preventDefault();
    onmousedown = (e) => {
      if (e.button === 0 && this.active) {
        this.edges.add("hit");
        this.held.add("hit");
      }
    };
    onblur = () => this.clear();
  }
  clear() {
    this.edge = this.turnX = this.turnY = 0;
    this.manual = false;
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
  distance = 5.1;
  pulse = 0;
  shoulder = 0;
  update(
    p: T.Vector3,
    input: InputManager,
    dt: number,
    speed = 0,
    close = false,
  ) {
    const dir = input.forward();
    this.shoulder = T.MathUtils.damp(this.shoulder, close ? 1 : 0, 7, dt);
    const aim = p.clone().add(new V(0, 1.32 - this.shoulder * 0.76, 0));
    const right = new V(Math.cos(input.yaw), 0, -Math.sin(input.yaw));
    aim.addScaledVector(dir, this.shoulder * 0.42);
    if (this.target.distanceTo(aim) > 4) this.target.copy(aim);
    this.target.lerp(aim, 1 - Math.exp(-32 * dt));
    const back = dir
        .clone()
        .negate()
        .addScaledVector(right, this.shoulder * 0.86)
        .normalize(),
      dist = ray(this.target, back, 5.45)?.timeOfImpact ?? 5.45;
    const limit = Math.max(
      0.18,
      Math.min(dist - 0.35, 5.1 - this.shoulder * 0.7),
    );
    this.distance = Math.min(
      limit,
      T.MathUtils.damp(this.distance, limit, 9, dt),
    );
    this.camera.fov = T.MathUtils.damp(
      this.camera.fov,
      60 + Math.min(8, Math.max(0, speed - 6)) + this.pulse,
      12,
      dt,
    );
    this.pulse *= Math.exp(-9 * dt);
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(this.target).addScaledVector(back, this.distance);
    this.camera.lookAt(this.target);
    this.camera.rotation.z += (Math.random() - 0.5) * this.shake;
    this.camera.updateMatrixWorld();
    this.shake *= Math.exp(-18 * dt);
  }
}
export function loop(
  step: () => void,
  draw: (dt: number, alpha: number) => void,
  sample: (dt: number) => void,
) {
  let prev = performance.now(),
    bank = 0;
  function frame(now: number) {
    const dt = Math.min(0.12, (now - prev) / 1000);
    prev = now;
    sample(dt);
    bank += dt;
    while (bank >= 1 / 60) {
      step();
      bank -= 1 / 60;
    }
    draw(dt, bank * 60);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
