import * as T from "three";
import { outline } from "../shaders/ink";

// Rasterizador de compatibilidad para equipos sin WebGL 2. Usa las mismas
// matrices, instancias y cámara que el renderer acelerado.
export class CpuRenderer {
  shadowMap = { enabled: false, type: T.PCFShadowMap as T.ShadowMapType };
  ctx: CanvasRenderingContext2D;
  frame!: ImageData;
  pixels!: Uint32Array;
  depth!: Float32Array;
  w = 0;
  h = 0;
  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d", { alpha: false })!;
  }
  setPixelRatio(_: number) {}
  setSize(w: number, h: number) {
    const ratio = Math.min(1, 720 / w, 460 / h);
    this.w = this.canvas.width = Math.round(w * ratio);
    this.h = this.canvas.height = Math.round(h * ratio);
    this.canvas.style.width = w + "px";
    this.canvas.style.height = h + "px";
    this.frame = this.ctx.createImageData(this.w, this.h);
    this.pixels = new Uint32Array(this.frame.data.buffer);
    this.depth = new Float32Array(this.w * this.h);
  }
  render(scene: T.Scene, camera: T.PerspectiveCamera) {
    const { w, h, pixels, depth } = this;
    depth.fill(0);
    for (let y = 0; y < h; y++) {
      const t = Math.min(1, (y / h) * 1.8);
      pixels.fill(
        0xff000000 |
          ((246 - 39 * t) << 16) |
          ((178 + 54 * t) << 8) |
          (90 + 153 * t),
        y * w,
        (y + 1) * w,
      );
    }
    camera.updateMatrixWorld();
    scene.updateMatrixWorld();
    const vp = new T.Matrix4().multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    const frustum = new T.Frustum().setFromProjectionMatrix(vp);
    const mat = new T.Matrix4(),
      clip = new T.Matrix4(),
      sphere = new T.Sphere(),
      color = new T.Color();
    const light = new T.Vector3(0.5, 0.82, 0.28),
      dir = new T.Vector3();
    const layer: T.Mesh<T.BufferGeometry,T.Material & {color?:T.Color,isMeshBasicMaterial?:boolean,isShaderMaterial?:boolean}>[] = [];
    scene.traverseVisible((mesh) => {
      if (
        mesh instanceof T.Mesh &&
        mesh.material !== outline &&
        mesh.material.name !== "sky"
      )
        layer.push(mesh);
    });
    layer.sort(
      (a, b) => Number(a.material.transparent) - Number(b.material.transparent),
    );
    for (const mesh of layer) {
      const g = mesh.geometry as T.BufferGeometry,
        m = mesh.material;
      const pos = g.attributes.position,
        normal = g.attributes.normal,
        col = g.attributes.color,
        idx = g.index;
      const batched = mesh instanceof T.InstancedMesh;
      if (!g.boundingSphere) g.computeBoundingSphere();
      const count = batched ? mesh.count : 1;
      const x = new Float32Array(pos.count),
        y = new Float32Array(pos.count),
        z = new Float32Array(pos.count);
      const tint =
        m.name === "river" ? 0x36bace : m.name === "aura" ? 0x4ecbff : 0xec5ea8;
      const fade =
        m.name === "zone" ? 0.24 : m.name === "aura" ? 0.22 : m.opacity;
      for (let j = 0; j < count; j++) {
        if (batched) {
          mesh.getMatrixAt(j, mat);
          mat.premultiply(mesh.matrixWorld);
        } else mat.copy(mesh.matrixWorld);
        sphere.copy(g.boundingSphere!).applyMatrix4(mat);
        if (!frustum.intersectsSphere(sphere)) continue;
        const dist = sphere.center.distanceTo(camera.position);
        if (dist - sphere.radius > 66 || sphere.radius / dist < 0.003) continue;
        if (batched && mesh.instanceColor) mesh.getColorAt(j, color);
        else if (m.color) color.copy(m.color);
        else color.setHex(tint);
        color.convertLinearToSRGB();
        dir.copy(light).transformDirection(new T.Matrix4().copy(mat).invert());
        const e = clip.multiplyMatrices(vp, mat).elements;
        for (let k = 0; k < pos.count; k++) {
          const a = pos.getX(k),
            b = pos.getY(k),
            c = pos.getZ(k);
          const d = e[3] * a + e[7] * b + e[11] * c + e[15];
          z[k] = 1 / d;
          x[k] = (1 + (e[0] * a + e[4] * b + e[8] * c + e[12]) / d) * w * 0.5;
          y[k] = (1 - (e[1] * a + e[5] * b + e[9] * c + e[13]) / d) * h * 0.5;
        }
        for (let k = 0; k < (idx ? idx.count : pos.count); k += 3) {
          const a = idx ? idx.getX(k) : k,
            b = idx ? idx.getX(k + 1) : k + 1,
            c = idx ? idx.getX(k + 2) : k + 2;
          if (z[a] <= 0 || z[b] <= 0 || z[c] <= 0) continue;
          const ax = x[a],
            ay = y[a],
            bx = x[b],
            by = y[b],
            cx = x[c],
            cy = y[c];
          const left = Math.max(0, Math.ceil(Math.min(ax, bx, cx))),
            right = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx)));
          if (left > right) continue;
          const top = Math.max(0, Math.ceil(Math.min(ay, by, cy))),
            bottom = Math.min(h - 1, Math.floor(Math.max(ay, by, cy)));
          if (top > bottom) continue;
          const area = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
          if (!area || (area > 0 && m.side !== T.DoubleSide)) continue;
          const lum = normal
            ? normal.getX(a) * dir.x +
              normal.getY(a) * dir.y +
              normal.getZ(a) * dir.z
            : 1;
          const fog = Math.min(
            0.91,
            Math.pow((0.016 * 3) / (z[a] + z[b] + z[c]), 2),
          );
          const lit =
            (m.isMeshBasicMaterial || m.isShaderMaterial
              ? 1
              : lum > 0.3
                ? 1
                : 0.73) *
            (1 - fog) *
            255;
          const r = (col ? Math.sqrt(col.getX(a)) : color.r) * lit + fog * 255;
          const green =
            (col ? Math.sqrt(col.getY(a)) : color.g) * lit + fog * 232;
          const blue =
            (col ? Math.sqrt(col.getZ(a)) : color.b) * lit + fog * 201;
          const rgb = 0xff000000 | (blue << 16) | (green << 8) | r;
          const ux = (by - cy) / area,
            uy = (cx - bx) / area,
            vx = (cy - ay) / area,
            vy = (ax - cx) / area;
          for (let row = top; row <= bottom; row++) {
            let u = (left - cx) * ux + (row - cy) * uy,
              v = (left - cx) * vx + (row - cy) * vy;
            for (
              let i = row * w + left, last = row * w + right;
              i <= last;
              i++, u += ux, v += vx
            ) {
              if (u < -0.00001 || v < -0.00001 || u + v > 1.00001) continue;
              const d = z[c] + u * (z[a] - z[c]) + v * (z[b] - z[c]);
              if (d <= depth[i]) continue;
              if (m.depthWrite) depth[i] = d;
              if (fade === 1) pixels[i] = rgb;
              else {
                const old = pixels[i],
                  f = 1 - fade;
                pixels[i] =
                  0xff000000 |
                  ((blue * fade + ((old >> 16) & 255) * f) << 16) |
                  ((green * fade + ((old >> 8) & 255) * f) << 8) |
                  (r * fade + (old & 255) * f);
              }
            }
          }
        }
      }
    }
    // Contorno en discontinuidades de profundidad.
    for (let i = 0; i < pixels.length - w; i++)
      if (
        depth[i] > 0.06 &&
        (depth[i + 1] < depth[i] * 0.91 || depth[i + w] < depth[i] * 0.91)
      )
        pixels[i] = 0xff362117;
    this.ctx.putImageData(this.frame, 0, 0);
  }
}
