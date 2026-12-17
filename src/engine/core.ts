import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import { world, V } from "../physics/world";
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
  cursor = false;
  autoYaw?: number;
  private travelYaw?: number;
  private lastPoint?: [number, number];
  resetPointer() {
    this.edge = this.turnX = this.turnY = 0;
    this.lastPoint = undefined;
    this.held.delete("hit");
    this.held.delete("guard");
  }

  update(dt: number) {
    // Los deltas del ratón ya representan desplazamiento desde el evento anterior.
    const dx = this.turnX * this.sensitivity,
      dy = this.turnY * this.sensitivity * 0.8;

    this.manual =
      dx !== 0 ||
      dy !== 0 ||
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
      if (!this.active) return;
      if (!e.repeat) {
        this.edges.add(e.code);
        if (e.code === "KeyV") this.travelYaw = this.yaw;
        if (e.code === "KeyX")
          this.autoYaw = this.autoYaw === undefined ? this.yaw : undefined;
        if (["KeyW", "KeyA", "KeyS", "KeyD"].includes(e.code))
          this.autoYaw = undefined;
      }
      this.held.add(e.code);
      if (e.code === "Space") e.preventDefault();
    };
    onkeyup = (e) => {
      if (e.code === "KeyV") this.travelYaw = undefined;
      this.held.delete(e.code);
    };
    // Leer una sola fuente de movimiento, aunque se mantengan pulsadas teclas.
    onmousemove = (e) => {
      if (!this.active || this.cursor) return;
      if (document.pointerLockElement) {
        if (
          Math.abs(e.movementX) > Math.max(500, innerWidth * 0.7) ||
          Math.abs(e.movementY) > Math.max(400, innerHeight * 0.7)
        )
          return;
        this.turnX += e.movementX;
        this.turnY += e.movementY;
        return;
      }
      // El modo libre también funciona si el navegador informa movementX/Y a cero.
      const prev = this.lastPoint;
      this.lastPoint = [e.clientX, e.clientY];
      this.turnX += prev ? e.clientX - prev[0] : e.movementX;
      this.turnY += prev ? e.clientY - prev[1] : e.movementY;
      this.edge = e.clientX <= 3 ? -1 : e.clientX >= innerWidth - 4 ? 1 : 0;
    };
    document.addEventListener("pointerlockchange", () => this.resetPointer());
    document.addEventListener("mouseleave", () => this.resetPointer());
    onmouseup = (e) => {
      if (!e.button) this.held.delete("hit");
      if (e.button === 2) this.held.delete("guard");
    };
    oncontextmenu = (e) => e.preventDefault();
    onmousedown = (e) => {
      if (!this.active || this.cursor) return;
      if (e.button === 1) {
        e.preventDefault();
        this.edges.add("KeyE");
        return;
      }
      if (e.button === 2 && this.active) {
        this.held.add("guard");
        this.edges.add("guard");
      }
      if (e.button === 0 && this.active) {
        this.edges.add("hit");
        this.held.add("hit");
      }
    };
    onblur = () => this.clear();
  }
  clear() {
    this.resetPointer();
    this.autoYaw = this.travelYaw = undefined;
    this.cursor = false;
    this.manual = false;
    this.held.clear();
    this.edges.clear();
  }
  down(k: string) {
    return this.held.has(k);
  }
  move() {
    if (this.autoYaw !== undefined)
      return new V(-Math.sin(this.autoYaw), 0, -Math.cos(this.autoYaw));
    return new V(
      +this.down("KeyD") - +this.down("KeyA"),
      0,
      +this.down("KeyS") - +this.down("KeyW"),
    )
      .normalize()
      .applyAxisAngle(new V(0, 1, 0), this.travelYaw ?? this.yaw);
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
  private probe = new R.Ball(0.19);
  private identity = new T.Quaternion();
  private vibration = 0;
  reset() {
    this.shoulder = this.pulse = this.shake = 0;
    this.distance = 5.1;
    this.camera.fov = 60;
    this.target.set(0, 1000, 0);
  }
  update(
    p: T.Vector3,
    input: InputManager,
    dt: number,
    speed = 0,
    close = false,
  ) {
    const dir = input.forward();
    this.shoulder = T.MathUtils.damp(this.shoulder, close ? 1 : 0, 9, dt);
    // Suavizar el centro del jugador, sin filtrar la entrada del ratón.
    if (this.target.distanceTo(p) > 4) this.target.copy(p);
    this.target.lerp(p, 1 - Math.exp(-38 * dt));
    const pivot = this.target.clone();
    pivot.y += 1.26 - this.shoulder * 0.74;
    const right = new V(Math.cos(input.yaw), 0, -Math.sin(input.yaw));
    const side = this.shoulder * 0.54;
    if (side > 0.001) {
      const wall = world.castShape(
        pivot,
        this.identity,
        right,
        this.probe,
        0,
        side,
        true,
        R.QueryFilterFlags.ONLY_FIXED,
      );
      pivot.addScaledVector(
        right,
        wall ? Math.max(0, wall.time_of_impact - 0.04) : side,
      );
    }
    const back = dir.clone().negate();
    const reach = 5.1 - this.shoulder * 0.56;
    const hit = world.castShape(
      pivot,
      this.identity,
      back,
      this.probe,
      0,
      reach,
      true,
      R.QueryFilterFlags.ONLY_FIXED,
    );
    const limit = hit ? Math.max(0.15, hit.time_of_impact - 0.06) : reach;
    this.distance = Math.min(
      limit,
      T.MathUtils.damp(this.distance, limit, 9, dt),
    );
    this.camera.fov = T.MathUtils.damp(
      this.camera.fov,
      60 +
        Math.min(5, Math.max(0, speed - 6)) * (1 - this.shoulder) +
        this.pulse,
      12,
      dt,
    );
    this.pulse *= Math.exp(-9 * dt);
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(pivot).addScaledVector(back, this.distance);
    this.camera.lookAt(pivot);
    this.vibration += dt * 65;
    this.camera.rotation.z += Math.sin(this.vibration) * this.shake * 0.19;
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
    const dt = T.MathUtils.clamp((now - prev) / 1000, 0, 0.1);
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
