import { deform } from "./skinning";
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
  private scale = 1;
  setPixelRatio(ratio: number) {
    this.scale = Math.min(1, ratio);
  }
  setSize(w: number, h: number) {
    const ratio = Math.min(1, 720 / w, 460 / h) * this.scale;
    this.w = this.canvas.width = Math.round(w * ratio);
    this.h = this.canvas.height = Math.round(h * ratio);
    this.canvas.style.width = w + "px";
    this.canvas.style.height = h + "px";
    this.frame = this.ctx.createImageData(this.w, this.h);
    this.pixels = new Uint32Array(this.frame.data.buffer);
    this.depth = new Float32Array(this.w * this.h);
  }
  private projected = new WeakMap<T.BufferGeometry, Float32Array[]>();
  private terrain = new WeakMap<T.BufferGeometry, T.BufferAttribute>();
  private lod(g: T.BufferGeometry) {
    let idx = this.terrain.get(g);
    if (!idx) {
      const tris: number[] = [];
      for (let i = 0; i < 160; i += 2)
        for (let j = 0; j < 160; j += 2) {
          const a = i * 161 + j,
            b = a + 322;
          tris.push(a, b, a + 2, b, b + 2, a + 2);
        }
      idx = new T.Uint16BufferAttribute(tris, 1);
      this.terrain.set(g, idx);
    }
    return idx;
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
    const inverse = new T.Matrix4(),
      mat = new T.Matrix4(),
      clip = new T.Matrix4(),
      sphere = new T.Sphere(),
      color = new T.Color();
    const light = new T.Vector3(0.5, 0.82, 0.28),
      dir = new T.Vector3();
    const projectedPoint = new T.Vector3();
    const layer: T.Mesh<
      T.BufferGeometry,
      T.Material & {
        color?: T.Color;
        isMeshBasicMaterial?: boolean;
        isShaderMaterial?: boolean;
      }
    >[] = [];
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
      if (mesh instanceof T.SkinnedMesh) {
        sphere.center.setFromMatrixPosition(mesh.matrixWorld);
        sphere.center.y += 0.9;
        sphere.radius = 1.65;
        if (!frustum.intersectsSphere(sphere)) continue;
      }
      const skin = mesh instanceof T.SkinnedMesh ? deform(mesh) : undefined;
      const pos = skin?.positions ?? g.attributes.position,
        normal = skin?.normals ?? g.attributes.normal,
        col = g.attributes.color,
        idx = col && pos.count === 161 * 161 ? this.lod(g) : g.index;
      const batched = mesh instanceof T.InstancedMesh;
      if (!g.boundingSphere) g.computeBoundingSphere();
      const count = batched ? mesh.count : 1;
      let buffers = this.projected.get(g);
      if (!buffers) {
        buffers = Array.from({ length: 3 }, () => new Float32Array(pos.count));
        this.projected.set(g, buffers);
      }
      const [x, y, z] = buffers;
      const tint =
        m.name === "river" ? 0x36bace : m.name === "aura" ? 0x4ecbff : 0xec5ea8;
      const fade =
        m.name === "zone" ? 0.24 : m.name === "aura" ? 0.22 : m.opacity;
      for (let j = 0; j < count; j++) {
        if (mesh.name === "leaf" && j % 3 !== 0) continue;
        if (batched) {
          mesh.getMatrixAt(j, mat);
          mat.premultiply(mesh.matrixWorld);
        } else mat.copy(mesh.matrixWorld);
        sphere.copy(g.boundingSphere!).applyMatrix4(mat);
        if (!skin && !frustum.intersectsSphere(sphere)) continue;
        const dist = sphere.center.distanceTo(camera.position);
        if (
          dist - sphere.radius > 54 ||
          sphere.radius / dist < 0.006 ||
          (mesh.name === "leaf" && dist > 18)
        )
          continue;
        if (batched && mesh.instanceColor) mesh.getColorAt(j, color);
        else if (m.color) color.copy(m.color);
        else color.setHex(tint);
        color.convertLinearToSRGB();
        if (m.name === "embers") {
          projectedPoint.setFromMatrixPosition(mat).applyMatrix4(vp);
          if (projectedPoint.z > 1 || projectedPoint.z < 0) continue;
          const cx = (1 + projectedPoint.x) * w * 0.5,
            cy = (1 - projectedPoint.y) * h * 0.5;
          const r = Math.min(
            54,
            Math.max(
              1,
              (h *
                0.5 *
                camera.projectionMatrix.elements[5] *
                mat.elements[0]) /
                dist,
            ),
          );
          const z = 1 / dist;
          for (
            let y = Math.max(0, Math.ceil(cy - r));
            y <= Math.min(h - 1, cy + r);
            y++
          ) {
            for (
              let x = Math.max(0, Math.ceil(cx - r));
              x <= Math.min(w - 1, cx + r);
              x++
            ) {
              const i = y * w + x,
                k = 1 - ((x - cx) ** 2 + (y - cy) ** 2) / (r * r);
              if (k <= 0 || depth[i] > z) continue;
              const fade = 0.92 * k * k,
                old = pixels[i],
                f = 1 - fade;
              const bright = Math.max(0, k - 0.82) * 3;
              const blend = (c: number, o: number) =>
                (c + (1 - c) * bright) * 255 * fade + o * f;
              pixels[i] =
                0xff000000 |
                (blend(color.b, (old >> 16) & 255) << 16) |
                (blend(color.g, (old >> 8) & 255) << 8) |
                blend(color.r, old & 255);
            }
          }
          continue;
        }
        dir.copy(light).transformDirection(inverse.copy(mat).invert());
        const e = clip.multiplyMatrices(vp, mat).elements;
        for (
          let k = 0;
          k < pos.count;
          k += col && pos.count === 161 * 161 ? 2 : 1
        ) {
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
          const za = z[a] - z[c],
            zb = z[b] - z[c],
            zc = z[c];
          for (let row = top; row <= bottom; row++) {
            let u = (left - cx) * ux + (row - cy) * uy,
              v = (left - cx) * vx + (row - cy) * vy;
            // En triángulos grandes recorrer sólo el tramo interior de cada fila.
            let start = left,
              end = right;
            if (right - left > 24) {
              let lo = 0,
                hi = right - left;
              if (ux > 0) lo = Math.max(lo, (-0.00001 - u) / ux);
              if (ux < 0) hi = Math.min(hi, (-0.00001 - u) / ux);
              if (vx > 0) lo = Math.max(lo, (-0.00001 - v) / vx);
              if (vx < 0) hi = Math.min(hi, (-0.00001 - v) / vx);
              if (ux + vx > 0) hi = Math.min(hi, (1.00001 - u - v) / (ux + vx));
              if (ux + vx < 0) lo = Math.max(lo, (1.00001 - u - v) / (ux + vx));
              if (lo > hi) continue;
              start += Math.ceil(lo);
              end = left + Math.floor(hi);
              u += (start - left) * ux;
              v += (start - left) * vx;
            }
            for (
              let i = row * w + start, last = row * w + end;
              i <= last;
              i++, u += ux, v += vx
            ) {
              if (u < -0.00001 || v < -0.00001 || u + v > 1.00001) continue;
              const d = zc + u * za + v * zb;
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
