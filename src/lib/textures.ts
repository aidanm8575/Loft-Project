/*
 * Procedural PBR textures (colour + normal + roughness), generated once per kind on a canvas.
 * No downloads: everything is drawn here, so it works offline and costs nothing.
 */
import * as THREE from "three";

export type PBR = { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture };

/* ---- noise ---- */
function hash(x: number, y: number, s: number) { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x: number, y: number, s: number, period: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, w = (t: number) => t * t * (3 - 2 * t);
  const P = (a: number) => ((a % period) + period) % period;
  const a = hash(P(xi), P(yi), s), b = hash(P(xi + 1), P(yi), s), c = hash(P(xi), P(yi + 1), s), d = hash(P(xi + 1), P(yi + 1), s);
  return a + (b - a) * w(xf) + (c - a) * w(yf) + (a - b - c + d) * w(xf) * w(yf);
}
/** Tileable fractal noise in [0,1]. */
function fbm(x: number, y: number, s: number, period: number, oct = 4) { let v = 0, amp = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { v += amp * vnoise(x * f, y * f, s + i, period * f); n += amp; amp *= 0.5; f *= 2; } return v / n; }

const hex = (c: string) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);

/** Builds colour, height and roughness buffers with `fn`, then derives a normal map from height. */
function make(size: number, fn: (x: number, y: number) => { c: number[]; h: number; r: number }, strength = 2): PBR {
  const col = new Uint8ClampedArray(size * size * 4), hgt = new Float32Array(size * size), rgh = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const o = fn(x / size, y / size), i = y * size + x;
    col[i * 4] = o.c[0]; col[i * 4 + 1] = o.c[1]; col[i * 4 + 2] = o.c[2]; col[i * 4 + 3] = 255;
    hgt[i] = o.h; const r = Math.max(0, Math.min(255, o.r * 255)); rgh[i * 4] = rgh[i * 4 + 1] = rgh[i * 4 + 2] = r; rgh[i * 4 + 3] = 255;
  }
  const nrm = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const H = (xx: number, yy: number) => hgt[((yy + size) % size) * size + ((xx + size) % size)];
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
    nrm[i] = ((-dx / l) * 0.5 + 0.5) * 255; nrm[i + 1] = ((dy / l) * 0.5 + 0.5) * 255; nrm[i + 2] = ((1 / l) * 0.5 + 0.5) * 255; nrm[i + 3] = 255;
  }
  const tex = (data: Uint8ClampedArray, srgb: boolean) => {
    const c = document.createElement("canvas"); c.width = c.height = size; c.getContext("2d")!.putImageData(new ImageData(data as Uint8ClampedArray<ArrayBuffer>, size, size), 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  return { map: tex(col, true), normalMap: tex(nrm, false), roughnessMap: tex(rgh, false) };
}

const cache = new Map<string, PBR>();
const memo = (key: string, f: () => PBR) => { if (!cache.has(key)) cache.set(key, f()); return cache.get(key)!; };
/** A copy of a PBR set with its own repeat (shares the image data). */
export function repeat(p: PBR, x: number, y: number): PBR {
  const r = (t: THREE.Texture) => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(x, y); return c; };
  return { map: r(p.map), normalMap: r(p.normalMap), roughnessMap: r(p.roughnessMap) };
}

/* ---- materials ---- */

/** Oak strip flooring. One tile = 3 ft square, 2¼″ boards. */
export const oakFloor = (base: string, size = 1024) => memo("oak" + base + size, () => {
  const b = hex(base), dark = mix(b, [40, 22, 10], 0.35), boards = 16;
  return make(size, (u, v) => {
    const row = Math.floor(v * boards), off = hash(row, 1, 7), len = 0.45 + hash(row, 2, 7) * 0.4;
    const along = (u + off) / len, plank = Math.floor(along), t = along - plank, tone = hash(plank, row, 3) - 0.5;
    const grain = fbm(u * 3 + plank, v * boards * 6, row, 64, 3), ring = Math.sin((v * boards * 22 + grain * 9 + plank) * 1.3) * 0.5 + 0.5;
    let c = mix(b, dark, ring * 0.35 + grain * 0.25); c = c.map((x) => x * (1 + tone * 0.18));
    const seam = Math.min(1, Math.min(v * boards - row, row + 1 - v * boards) * 40) * Math.min(1, Math.min(t, 1 - t) * len * 220);
    return { c: c.map((x) => x * (0.75 + 0.25 * seam)), h: seam * 0.6 + grain * 0.05, r: 0.38 + grain * 0.18 + (1 - seam) * 0.3 };
  }, 3);
});

/** 12″ vinyl composition tile with flecks. One tile = 2 ft (2×2 tiles). */
export const vctFloor = (base: string, size = 1024) => memo("vct" + base + size, () => {
  const b = hex(base);
  return make(size, (u, v) => {
    const tx = Math.floor(u * 2), ty = Math.floor(v * 2), tone = hash(tx, ty, 5) - 0.5, fl = hash(Math.floor(u * 700), Math.floor(v * 700), 9);
    const fleck = fl > 0.93 ? -0.25 : fl < 0.05 ? 0.12 : 0, n = fbm(u * 8, v * 8, 2, 16, 3) - 0.5;
    const gu = Math.min(u * 2 - tx, tx + 1 - u * 2), gv = Math.min(v * 2 - ty, ty + 1 - v * 2), joint = Math.min(1, Math.min(gu, gv) * 250);
    const c = b.map((x) => x * (1 + tone * 0.06 + fleck + n * 0.05) * (0.8 + 0.2 * joint));
    return { c, h: joint * 0.4 + n * 0.02, r: 0.32 + n * 0.1 + (1 - joint) * 0.4 };
  }, 2);
});

/** Low-pile carpet. One tile = 3 ft. */
export const carpetFloor = (base: string, size = 512) => memo("carpet" + base + size, () => {
  const b = hex(base);
  return make(size, (u, v) => { const n = fbm(u * 64, v * 64, 4, 64, 2), m = fbm(u * 6, v * 6, 8, 6, 3) - 0.5; return { c: b.map((x) => x * (0.82 + n * 0.3 + m * 0.12)), h: n, r: 0.95 }; }, 5);
});

/** Painted 8″×16″ cinderblock (one tile = 4 ft wide × 4 ft tall), or smooth plaster. */
export const paintedWall = (base: string, block: boolean, size = 1024) => memo("wall" + base + block + size, () => {
  const b = hex(base);
  return make(size, (u, v) => {
    const pores = fbm(u * 90, v * 90, 6, 90, 2), mottle = fbm(u * 5, v * 5, 3, 5, 3) - 0.5;
    if (!block) return { c: b.map((x) => x * (0.985 + mottle * 0.03)), h: pores * 0.08, r: 0.85 };
    const rows = 6, cols = 3, ry = v * rows, row = Math.floor(ry), rx = u * cols + (row % 2) * 0.5, col = Math.floor(rx);
    const mv = Math.min(ry - row, row + 1 - ry), mu = Math.min(rx - col, col + 1 - rx), joint = Math.min(1, Math.min(mv * 16, mu * 32));
    return { c: b.map((x) => x * (0.97 + mottle * 0.04 - (1 - joint) * 0.05)), h: joint * 0.7 + pores * 0.12, r: 0.7 + pores * 0.15 };
  }, 4);
});

/** Wood laminate for BC furniture. */
export const woodGrain = (base: string, size = 512) => memo("wood" + base + size, () => {
  const b = hex(base), dark = mix(b, [50, 28, 12], 0.4);
  return make(size, (u, v) => { const g = fbm(u * 2, v * 24, 11, 24, 4), ring = Math.sin((v * 30 + g * 7) * 2) * 0.5 + 0.5; return { c: mix(b, dark, ring * 0.3 + g * 0.2), h: g * 0.15, r: 0.45 + g * 0.15 }; }, 1.5);
});

/** Fabric weave in a colour, optionally patterned (stripe/plaid/gingham/knit/tuft). */
export const fabric = (base: string, accent: string, pattern: string, size = 512) => memo("fab" + base + accent + pattern + size, () => {
  const b = hex(base), a = hex(accent);
  return make(size, (u, v) => {
    const wx = Math.sin(u * Math.PI * 2 * 96), wy = Math.sin(v * Math.PI * 2 * 96), weave = (wx * 0.5 + 0.5) * (wy > 0 ? 1 : 0.6), n = fbm(u * 20, v * 20, 12, 20, 3);
    let t = 0, h = weave * 0.15;
    if (pattern === "stripe") t = (u * 8) % 1 < 0.3 ? 0.75 : 0;
    else if (pattern === "band") t = v > 0.42 && v < 0.58 ? 1 : 0;
    else if (pattern === "ging") t = ((u * 8) % 1 < 0.5 ? 0.35 : 0) + ((v * 8) % 1 < 0.5 ? 0.35 : 0);
    else if (pattern === "plaid") t = (((u * 4) % 1 < 0.22 ? 0.5 : 0) + ((v * 4) % 1 < 0.22 ? 0.5 : 0)) * 0.8;
    else if (pattern === "knit") { const k = Math.abs(Math.sin(u * Math.PI * 12 + Math.sin(v * Math.PI * 24) * 0.9)); h = k * 0.9; t = 0; }
    else if (pattern === "tuft") { const d = Math.hypot(((u * 14) % 1) - 0.5, ((v * 14) % 1) - 0.5); h = d < 0.18 ? 0.8 : weave * 0.1; }
    const c = mix(b, a, Math.min(1, t)).map((x) => x * (0.9 + n * 0.12 + weave * 0.04 + (pattern === "knit" ? h * 0.12 - 0.06 : 0)));
    return { c, h, r: 0.92 };
  }, pattern === "knit" ? 4 : 1.2);
});
