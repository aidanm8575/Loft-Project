/*
 * Furniture layouts for floor plans.
 *
 * A layout is a list of BC-provided pieces placed against a wall, plus "spots" for shared decor.
 * Wall codes: "L" (left wall, x=0), "R" (right wall, x=w), "C" (corridor/door wall, z=0),
 * "W" (window wall, z=d), or a plane like "X11.5+" (the +x face of a wall at x=11.5) / "Z10.8-".
 * `s` is the item's centre measured along that wall. Coordinates are feet.
 */

export type Placement = [type: "bed" | "desk" | "dresser", wall: string | number[], s: number, resident: number, opts?: { h?: 1 | -1; noArt?: 1 }];
export type Spots = { rug: number[][]; fridge?: [string, number] | number[]; seat?: number[]; lamp?: number[]; plant?: number[] };
export type Layout = { items: Placement[]; spots: Spots };

export const DIM = { bed: [6.9, 3.4], desk: [3.6, 2.0], dresser: [2.6, 1.8], fridge: [1.7, 1.7] } as const;

export type Geometry = {
  w: number; d: number; n: number;
  closets: number[][]; doors: number[][]; windows: { wall: string; c: number; w: number }[];
  parts: number[][]; blocks: number[][]; slopes: number[][];
};

/** Centre position + rotation for an item of `depth` pushed against `wall` at `s`. */
export function pose(wall: string | number[], s: number, depth: number, W: number, D: number) {
  if (Array.isArray(wall)) return { x: wall[0], z: wall[1], th: wall[2] || 0, ax: "x" as const, hs: 0 };
  const map: Record<string, string> = { L: "X0+", R: `X${W}-`, C: "Z0+", W: `Z${D}-` };
  const w = map[wall] || wall, k = w[0], v = parseFloat(w.slice(1)), sg = w.endsWith("+") ? 1 : -1;
  if (k === "X") return { x: v + (sg * depth) / 2, z: s, th: sg > 0 ? Math.PI / 2 : -Math.PI / 2, hs: sg > 0 ? 1 : -1, ax: "z" as const };
  return { x: s, z: v + (sg * depth) / 2, th: sg > 0 ? 0 : Math.PI, hs: sg > 0 ? -1 : 1, ax: "x" as const };
}
export const footprint = (p: ReturnType<typeof pose>, L: number, Dp: number) =>
  p.ax === "z" ? [p.x - Dp / 2, p.z - L / 2, p.x + Dp / 2, p.z + L / 2] : [p.x - L / 2, p.z - Dp / 2, p.x + L / 2, p.z + Dp / 2];
const hit = (a: number[], b: number[], m = 0.05) => a[0] < b[2] - m && a[2] > b[0] + m && a[1] < b[3] - m && a[3] > b[1] + m;

/* ---------------- Hand-tuned templates ---------------- */

const ARR = { p: "Side by side", l: "L-shape", b: "Beds by the door" } as const;

/** Standard double. Three arrangements; no lofts or bunks (BC F.5). */
export function doubleLayout(x0: number, w: number, d: number, a: "p" | "l" | "b", r0: number, r1: number): Layout {
  const L = "X" + x0 + "+", R = "X" + (x0 + w) + "-", Wl = "Z" + d + "-", cx = x0 + w / 2;
  if (a === "l" && w >= 10.6) return { items: [["bed", L, d - 3.45, r0, { h: 1 }], ["bed", Wl, x0 + 3.4 + 3.45, r1, { h: -1, noArt: 1 }], ["desk", R, d - 5.1, r0], ["desk", R, d - 8.8, r1], ["dresser", L, 3.85, r0], ["dresser", R, 3.85, r1]],
    spots: { rug: [[x0 + 6.2, d - 7.2, 4.6, 5]], fridge: [L, 7.5], seat: [x0 + 5.4, 4.6], lamp: [x0 + w - 0.7, d - 0.6], plant: [x0 + w - 0.75, d - 2.1] } };
  if (a === "b") return { items: [["bed", L, 6.05, r0, { h: -1 }], ["bed", R, 6.05, r1, { h: -1 }], ["desk", L, d - 3.85, r0], ["desk", R, d - 3.85, r1], ["dresser", Wl, x0 + 1.45, r0], ["dresser", Wl, x0 + w - 1.45, r1]],
    spots: { rug: [[cx, 6.3, Math.min(w - 5.6, 5), 6]], fridge: [Wl, cx], seat: [cx, d - 4.4], lamp: [cx + 1.8, d - 0.7], plant: [cx - 1.8, d - 0.8] } };
  return { items: [["bed", L, d - 5.6, r0, { h: -1 }], ["bed", R, d - 5.6, r1, { h: -1 }], ["desk", Wl, x0 + 1.85, r0], ["desk", Wl, x0 + w - 1.85, r1], ["dresser", L, 3.85, r0], ["dresser", R, 3.85, r1]],
    spots: { rug: [[cx, d - 5.6, Math.min(w - 5.4, 5), 6.4]], fridge: [Wl, cx], seat: [cx, 5.7], lamp: [cx + 1.75, d - 0.7], plant: [cx - 1.75, d - 0.8] } };
}

export const TEMPLATES: Record<string, (w: number, d: number) => { geometry: Partial<Geometry>; layouts: Record<string, Layout> }> = {
  double: (w, d) => ({
    geometry: { n: 2, closets: [[0, 0, 3.5, 2.4], [w - 3.5, 0, 3.5, 2.4]], doors: [[w / 2 - 1.5, w / 2 + 1.5]], windows: [{ wall: "W", c: w / 2, w: 4.6 }] },
    layouts: Object.fromEntries((w >= 10.6 ? (["p", "l", "b"] as const) : (["p", "b"] as const)).map((a) => [ARR[a], doubleLayout(0, w, d, a, 0, 1)])),
  }),
  single: (w, d) => ({
    geometry: { n: 1, closets: [[0, 0, 3.5, 2.4]], doors: [[Math.min(4.6, w - 3.4), Math.min(7.4, w - 0.6)]], windows: [{ wall: "W", c: w / 2, w: Math.min(4, w - 2) }] },
    layouts: {
      "Desk by the window": { items: [["bed", "L", d - 5.6, 0, { h: -1 }], ["desk", "W", w - 1.95, 0], ["dresser", "R", 3.85, 0]], spots: { rug: [[3.4 + (w - 3.4) / 2, d - 6.4, Math.min(w - 4.4, 3.6), 5]], fridge: ["R", 6.3], lamp: [w - 0.6, d - 2.6] } },
      "Bed under the window": { items: [["bed", "W", 3.55, 0, { h: -1, noArt: 1 }], ["desk", "R", d - 6, 0], ["dresser", "L", 3.85, 0]], spots: { rug: [[3.6, d - 6.4, 4, 4.4]], fridge: ["L", 7.1], lamp: [w - 0.6, d - 0.6], plant: [w - 0.7, d - 2.1] } },
    },
  }),
  /** Two connected rooms, two people in each. The opening between them stays clear:
   *  inner dressers turn sideways at the head of the inner beds instead of sitting on the partition. */
  quad: (w, d) => {
    const bw = w / 2, op = [2.5, 5.3], headZ = d - 5.6 - 3.45;
    const bay = (x0: number, inner: "L" | "R", r0: number, r1: number): Layout => {
      const L = "X" + x0 + "+", R = "X" + (x0 + bw) + "-", Wl = "Z" + d + "-", cx = x0 + bw / 2;
      const innerX = inner === "R" ? x0 + bw - 1.3 : x0 + 1.3, outer = inner === "R" ? L : R;
      const rIn = inner === "R" ? r1 : r0, rOut = inner === "R" ? r0 : r1;
      return {
        items: [["bed", L, d - 5.6, r0, { h: -1 }], ["bed", R, d - 5.6, r1, { h: -1 }], ["desk", Wl, x0 + 1.85, r0], ["desk", Wl, x0 + bw - 1.85, r1],
          ["dresser", outer, 3.85, rOut], ["dresser", [innerX, headZ - 0.95, Math.PI], 0, rIn]],
        spots: { rug: [[cx, d - 5.6, Math.min(bw - 5.4, 5), 6]], fridge: [Wl, cx], plant: [cx, d - 0.8] },
      };
    };
    const A = bay(0, "R", 0, 1), B = bay(bw, "L", 2, 3);
    return { geometry: { n: 4, closets: [[0, 0, 3.5, 2.4], [bw - 3.5, 0, 3.4, 2.4], [bw + 0.1, 0, 3.4, 2.4], [w - 3.5, 0, 3.5, 2.4]], doors: [[bw / 2 - 1.5, bw / 2 + 1.5], [bw + bw / 2 - 1.5, bw + bw / 2 + 1.5]],
      windows: [{ wall: "W", c: bw / 2, w: 4.6 }, { wall: "W", c: bw + bw / 2, w: 4.6 }], parts: [[bw, 0, bw, op[0]], [bw, op[1], bw, d]] },
      layouts: { "Side by side": { items: [...A.items, ...B.items], spots: { rug: [...A.spots.rug, ...B.spots.rug], fridge: A.spots.fridge, plant: B.spots.plant, lamp: [w - 0.6, 3.0] } } } };
  },
  /** Two connected rooms: a double and a single, with a clear opening between them. */
  "triple-two-rooms": (w, d) => {
    const w0 = Math.min(11.7, w * 0.58), headZ = d - 5.6 - 3.45, L = "X0+", Rw = `X${w0}-`, Wl = "Z" + d + "-";
    return {
      geometry: { n: 3, closets: [[0, 0, 3.5, 2.4], [w0 - 3.5, 0, 3.4, 2.4], [w - 3.5, 0, 3.5, 2.4]], doors: [[w0 / 2 - 1.5, w0 / 2 + 1.5]], windows: [{ wall: "W", c: w0 / 2, w: 4.6 }, { wall: "W", c: w0 + (w - w0) / 2, w: 3.6 }], parts: [[w0, 0, w0, 2.5], [w0, 5.3, w0, d]] },
      layouts: { "As drawn": { items: [["bed", L, d - 5.6, 0, { h: -1 }], ["bed", Rw, d - 5.6, 1, { h: -1 }], ["desk", Wl, 1.85, 0], ["desk", Wl, w0 - 1.85, 1], ["dresser", L, 3.85, 0], ["dresser", [w0 - 1.3, headZ - 0.95, Math.PI], 0, 1],
        ["bed", "R", d - 5.6, 2, { h: -1 }], ["desk", "W", w0 + 1.95, 2], ["dresser", "R", 3.85, 2]],
        spots: { rug: [[w0 / 2, d - 5.6, Math.min(w0 - 5.4, 5), 6], [w0 + (w - w0) / 2 - 0.6, d - 6.4, Math.max(3, w - w0 - 4.8), 5]], fridge: [Wl, w0 / 2] } } },
    };
  },
  /** One open room for three. */
  "triple-open": (w, d) => ({
    geometry: { n: 3, closets: [[0, 0, 3.5, 2.4], [w - 3.5, 0, 3.5, 2.4], [w / 2 - 5.2, 0, 2.6, 2.2]], doors: [[w / 2 - 1.5, w / 2 + 1.5]], windows: [{ wall: "W", c: w / 4, w: 4 }, { wall: "W", c: (3 * w) / 4, w: 4 }] },
    layouts: { "Three walls": { items: [["bed", "L", d - 5.6, 0, { h: -1 }], ["bed", "R", d - 5.6, 1, { h: -1 }], ["bed", "W", w / 2, 2, { h: -1, noArt: 1 }], ["desk", "L", 4.45, 0], ["desk", "R", 4.45, 1], ["desk", "C", w / 2 + 3.4, 2], ["dresser", "W", 1.4, 0], ["dresser", "W", w - 1.4, 1], ["dresser", "L", 7.6, 2]],
      spots: { rug: [[w / 2, d - 7.6, Math.min(w - 8, 5), 4.4]], fridge: ["W", (3.4 + (w / 2 - 3.45)) / 2], lamp: [w / 2 + 4.4, d - 0.6], seat: [w / 2, 5.4] } } },
  }),
  /** One big room for four: two beds end to end on each long wall. */
  "quad-open": (w, d) => ({
    geometry: { n: 4, closets: [[0, 0, 3.4, 2.4], [w - 3.4, 0, 3.4, 2.4], [w / 2 + 1.7, 0, 2.2, 2.2], [w / 2 - 3.9, 0, 2.2, 2.2]], doors: [[w / 2 - 1.5, w / 2 + 1.5]], windows: [{ wall: "W", c: w / 2, w: 4.6 }, { wall: "L", c: d - 7, w: 3 }] },
    layouts: { "Beds on the long walls": { items: [["bed", "L", d - 3.6, 0, { h: 1 }], ["bed", "L", d - 10.6, 1, { h: -1 }], ["bed", "R", d - 3.6, 2, { h: 1 }], ["bed", "R", d - 10.6, 3, { h: -1 }],
      ["desk", "W", w / 2 - 1.85, 0], ["desk", "W", w / 2 + 1.85, 2], ["desk", "L", 4.6, 1], ["desk", "R", 4.6, 3], ["dresser", [w / 2 - 1.35, d - 9, 0], 0, 0], ["dresser", [w / 2 + 1.35, d - 9, 0], 0, 2], ["dresser", [w / 2 - 1.35, d - 10.85, Math.PI], 0, 1], ["dresser", [w / 2 + 1.35, d - 10.85, Math.PI], 0, 3]],
      spots: { rug: [[w / 2, d - 5, Math.min(w - 7.6, 5), 4.4]], fridge: ["C", w - 1.6 - 3.4 - 0.1], seat: [w / 2, 5.2] } } },
  }),
};

/* ---------------- Auto layout (any shape) ---------------- */

type Seg = { wall: string; a: number; b: number; axis: "x" | "z"; at: number };

/** Places beds, desks and dressers along free walls. Used for shapes without a hand-tuned template. */
export function autoLayout(g: Geometry): Layout {
  const { w: W, d: D } = g;
  const obstacles: number[][] = [...g.closets.map(([x, z, cw, cd]) => [x, z, x + cw, z + cd]), ...g.doors.map(([a, b]) => [a, 0, b, b - a]), ...g.blocks.map((b) => b.slice(0, 4)),
    ...g.parts.map(([x0, z0, x1, z1]) => (x0 === x1 ? [x0 - 0.15, z0, x0 + 0.15, z1] : [x0, z0 - 0.15, x1, z0 + 0.15]))];
  const segs: Seg[] = [{ wall: "L", a: 0, b: D, axis: "z", at: 0 }, { wall: "R", a: 0, b: D, axis: "z", at: W }, { wall: "C", a: 0, b: W, axis: "x", at: 0 }, { wall: "W", a: 0, b: W, axis: "x", at: D }];
  for (const [x0, z0, x1, z1] of g.blocks) {
    if (z0 > 0.01) segs.push({ wall: `Z${z0}-`, a: x0, b: x1, axis: "x", at: z0 });
    if (z1 < D - 0.01) segs.push({ wall: `Z${z1}+`, a: x0, b: x1, axis: "x", at: z1 });
    // dormer side walls: a bed may run from the dormer back out into the room
    const out = z1 >= D - 0.01 ? Math.max(0, z0 - 4) : z0;
    if (x0 > 0.01) segs.push({ wall: `X${x0}-`, a: out, b: z1, axis: "z", at: x0 });
    if (x1 < W - 0.01) segs.push({ wall: `X${x1}+`, a: out, b: z1, axis: "z", at: x1 });
  }
  for (const [x0, z0, x1, z1] of g.parts) if (x0 === x1) { segs.push({ wall: `X${x0}-`, a: z0, b: z1, axis: "z", at: x0 }); segs.push({ wall: `X${x0}+`, a: z0, b: z1, axis: "z", at: x0 }); }
  const winOn = (s: Seg, c: number) => g.windows.some((wn) => ((wn.wall === "W" && s.axis === "x" && Math.abs(s.at - D) < 0.01) || (wn.wall === "L" && s.wall === "L") || (wn.wall === "R" && s.wall === "R")) && Math.abs(wn.c - c) < wn.w / 2 + 0.5);
  const placed: number[][] = [], items: Placement[] = [];
  const inRoom = (r: number[]) => r[0] >= -0.01 && r[1] >= -0.01 && r[2] <= W + 0.01 && r[3] <= D + 0.01;
  const free = (r: number[]) => inRoom(r) && !obstacles.some((o) => hit(o, r)) && !placed.some((o) => hit(o, r, -0.15));
  function place(type: "bed" | "desk" | "dresser", r: number, score: (p: ReturnType<typeof pose>, s: Seg, c: number) => number, opts?: Placement[4]) {
    const [L, Dp] = DIM[type]; let best: { sc: number; wall: string; c: number; fp: number[] } | null = null;
    for (const s of segs) for (let c = s.a + L / 2; c <= s.b - L / 2 + 1e-6; c += 0.25) {
      const p = pose(s.wall, c, Dp, W, D), fp = footprint(p, L, Dp);
      if (!free(fp)) continue;
      const sc = score(p, s, c); if (!best || sc > best.sc) best = { sc, wall: s.wall, c, fp };
    }
    if (!best) return false;
    placed.push(best.fp); items.push([type, best.wall, +best.c.toFixed(2), r, opts]); return true;
  }
  const corner = (p: ReturnType<typeof pose>, L: number) => { const fp = footprint(p, L, 3.4); return Math.min(fp[0], W - fp[2], fp[1], D - fp[3]) < 0.1 ? 1 : 0; };
  for (let r = 0; r < g.n; r++) place("bed", r, (p, s, c) => p.z * 0.6 + corner(p, 6.9) * 3 - (winOn(s, c) ? 2 : 0) + (s.wall.startsWith("X") || s.wall === "L" || s.wall === "R" ? 1 : 0), { h: -1 });
  for (let r = 0; r < g.n; r++) place("desk", r, (p, s, c) => (winOn(s, c) ? 6 : 0) + p.z * 0.2);
  for (let r = 0; r < g.n; r++) place("dresser", r, (p) => -p.z * 0.4);
  // shared spots: biggest open patch for the rug, then fridge along a wall
  const open = (r: number[]) => free(r);
  let rug: number[] | null = null;
  for (const [rw, rd] of [[5, 7], [4, 6], [3, 5]]) {
    for (let x = rw / 2; x <= W - rw / 2 && !rug; x += 0.5) for (let z = rd / 2 + 2.5; z <= D - rd / 2 && !rug; z += 0.5) if (open([x - rw / 2, z - rd / 2, x + rw / 2, z + rd / 2])) rug = [x, z, rw, rd];
    if (rug) break;
  }
  let fridge: [string, number] | undefined;
  for (const s of segs) { if (fridge) break; for (let c = s.a + 0.85; c <= s.b - 0.85; c += 0.25) { const p = pose(s.wall, c, 1.7, W, D), fp = footprint(p, 1.7, 1.7); if (free(fp)) { fridge = [s.wall, c]; placed.push(fp); break; } } }
  const spot = (sz: number) => { for (let x = sz; x <= W - sz; x += 0.5) for (let z = sz + 2.5; z <= D - sz; z += 0.5) { const r = [x - sz, z - sz, x + sz, z + sz]; if (open(r)) { placed.push(r); return [x, z]; } } return undefined; };
  return { items, spots: { rug: rug ? [rug] : [], fridge, lamp: spot(0.5), plant: spot(0.6), seat: spot(1.2) } };
}
