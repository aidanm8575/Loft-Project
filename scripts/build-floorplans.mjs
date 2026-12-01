#!/usr/bin/env node
// Collects floorplans/halls/*.json and floorplans/rooms/<hall>/*.json, validates them,
// resolves "extends", and writes src/floorplans/registry.generated.json.
// Runs automatically before `npm run dev` and `npm run build`; run `npm run floorplans` by hand after editing.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { z } from "zod";

const ROOT = new URL("..", import.meta.url).pathname;
const DIR = join(ROOT, "floorplans");

const num = z.number().finite();
const wallCode = z.string().regex(/^(L|R|C|W|[XZ]\d+(\.\d+)?[+-])$/, "wall must be L, R, C, W or a plane like X11.5+");
const placement = z.tuple([z.enum(["bed", "desk", "dresser"]), z.union([wallCode, z.array(num).min(2).max(3)]), num, z.number().int().min(0)]).rest(z.any());
const layout = z.object({
  items: z.array(placement).min(1),
  spots: z.object({ rug: z.array(z.array(num).length(4)), fridge: z.union([z.tuple([wallCode, num]), z.array(num)]).optional(), seat: z.array(num).optional(), lamp: z.array(num).optional(), plant: z.array(num).optional() }),
});

export const Hall = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/), name: z.string(), campus: z.string(),
  style: z.object({
    floor: z.enum(["hardwood", "tile", "carpet"]), floorColor: z.string(), wall: z.string(),
    heat: z.enum(["radiator", "baseboard"]), closets: z.enum(["built-in", "wardrobe"]), windows: z.enum(["wide", "tall"]), wood: z.string(), trim: z.string(),
    wallFinish: z.enum(["plaster", "cinderblock"]).default("plaster"),
  }),
  finishesConfirmed: z.boolean().default(false),
});

export const RoomType = z.object({
  id: z.string(), hall: z.string(), extends: z.string().optional(),
  label: z.string().optional(), occupancy: z.number().int().min(1).max(8).optional(),
  rooms: z.array(z.string()).min(1),
  size: z.object({ w: num.positive(), d: num.positive() }).optional(),
  template: z.enum(["double", "single", "quad", "triple-two-rooms", "triple-open", "quad-open"]).optional(),
  doors: z.array(z.object({ wall: z.literal("C"), from: num, to: num })).optional(),
  windows: z.array(z.object({ wall: z.enum(["W", "L", "R"]), center: num, width: num.positive() })).optional(),
  closets: z.array(z.object({ x: num, z: num, w: num.positive(), d: num.positive(), type: z.enum(["built-in", "wardrobe"]).optional() })).optional(),
  partitions: z.array(z.object({ from: z.tuple([num, num]), to: z.tuple([num, num]) })).optional(),
  blocks: z.array(z.object({ x0: num, z0: num, x1: num, z1: num, height: num.positive(), why: z.string().optional() })).optional(),
  slopes: z.array(z.object({ x0: num, x1: num, z0: num, z1: num })).optional(),
  radiators: z.array(z.object({ wall: z.enum(["W", "L", "R", "C"]), center: num, width: num.positive() })).optional(),
  outlets: z.array(z.object({ wall: z.enum(["W", "L", "R", "C"]), at: num })).optional(),
  builtIns: z.array(z.object({ kind: z.string(), x: num, z: num, w: num.positive(), d: num.positive(), h: num.positive() })).optional(),
  layouts: z.union([z.literal("auto"), z.record(z.string(), layout)]).optional(),
  confirmed: z.boolean().optional(),
  source: z.object({ pdf: z.string(), pages: z.string().optional(), scale: z.string().optional(), note: z.string().optional() }).optional(),
});

const files = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? files(p) : f.endsWith(".json") ? [p] : []; });
const errors = [];
const read = (p, schema) => {
  try { const r = schema.safeParse(JSON.parse(readFileSync(p, "utf8"))); if (!r.success) { errors.push(`${relative(ROOT, p)}: ${r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`); return null; } return r.data; }
  catch (e) { errors.push(`${relative(ROOT, p)}: ${e.message}`); return null; }
};

const halls = Object.fromEntries(files(join(DIR, "halls")).map((p) => read(p, Hall)).filter(Boolean).map((h) => [h.id, h]));
const raw = Object.fromEntries(files(join(DIR, "rooms")).map((p) => [p, read(p, RoomType)]).filter(([, t]) => t).map(([p, t]) => {
  const expected = relative(join(DIR, "rooms"), p).replace(/\.json$/, "");
  if (t.id !== expected) errors.push(`${relative(ROOT, p)}: id should be "${expected}"`);
  return [t.id, t];
}));

function resolve(id, seen = []) {
  const t = raw[id]; if (!t) return null;
  if (!t.extends) return t;
  if (seen.includes(id)) { errors.push(`${id}: extends loop`); return t; }
  const base = resolve(t.extends, [...seen, id]);
  if (!base) { errors.push(`${id}: extends unknown type "${t.extends}"`); return t; }
  const { rooms: _r, id: _i, hall: _h, source: _s, confirmed: _c, ...inherit } = base;
  return { ...inherit, ...t, confirmed: t.confirmed ?? base.confirmed };
}

const types = {}, roomsByHall = {};
for (const id of Object.keys(raw)) {
  const t = resolve(id);
  if (!halls[t.hall]) errors.push(`${id}: unknown hall "${t.hall}" (add floorplans/halls/${t.hall}.json)`);
  if (!t.size || !t.occupancy || !t.label) { errors.push(`${id}: needs size, occupancy and label (directly or via extends)`); continue; }
  if (!t.template && !t.layouts) errors.push(`${id}: needs a template or layouts`);
  const { w, d } = t.size, inside = (x, z) => x >= -0.01 && z >= -0.01 && x <= w + 0.01 && z <= d + 0.01;
  for (const c of t.closets ?? []) if (!inside(c.x, c.z) || !inside(c.x + c.w, c.z + c.d)) errors.push(`${id}: closet at ${c.x},${c.z} is outside the room`);
  for (const wn of t.windows ?? []) { const len = wn.wall === "W" ? w : d; if (wn.center - wn.width / 2 < -0.01 || wn.center + wn.width / 2 > len + 0.01) errors.push(`${id}: window at ${wn.center} runs off the ${wn.wall} wall`); }
  for (const dr of t.doors ?? []) if (dr.from < 0 || dr.to > w || dr.to <= dr.from) errors.push(`${id}: door ${dr.from}-${dr.to} is not on the corridor wall`);
  for (const b of t.blocks ?? []) if (!inside(b.x0, b.z0) || !inside(b.x1, b.z1)) errors.push(`${id}: block is outside the room`);
  if (t.layouts && t.layouts !== "auto") for (const [name, l] of Object.entries(t.layouts)) {
    const res = new Set(l.items.map((i) => i[3]));
    if (res.size !== t.occupancy) errors.push(`${id} layout "${name}": furniture for ${res.size} residents, occupancy is ${t.occupancy}`);
  }
  types[id] = t;
  for (const r of t.rooms) {
    const list = (roomsByHall[t.hall] ??= []);
    const dup = list.find((x) => x[0] === r);
    if (dup) errors.push(`${t.hall} ${r} is listed in both ${dup[1]} and ${id}`); else list.push([r, id]);
  }
}

if (errors.length) { console.error("Floor plan errors:\n  " + errors.join("\n  ")); process.exit(1); }
const sortKey = (s) => s.replace(/\d+/g, (n) => n.padStart(4, "0"));
const out = { halls: Object.fromEntries(Object.values(halls).sort((a, b) => a.name.localeCompare(b.name)).map((h) => [h.id, { ...h, rooms: (roomsByHall[h.id] ?? []).sort((a, b) => sortKey(a[0]).localeCompare(sortKey(b[0]))) }])), types };
mkdirSync(join(ROOT, "src/floorplans"), { recursive: true });
writeFileSync(join(ROOT, "src/floorplans/registry.generated.json"), JSON.stringify(out, null, 1) + "\n");
console.log(`Floor plans OK: ${Object.keys(halls).length} halls, ${Object.keys(types).length} room types, ${Object.values(roomsByHall).reduce((s, l) => s + l.length, 0)} rooms.`);
