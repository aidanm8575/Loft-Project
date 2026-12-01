import { HALLS, T, STYLES, C, CAT, SWAP, RULE, isBan } from "./data";

export type Palette = { bedding: string; accent: string; rug: string; art: string; curt: string };

/** Everything roommates share about one room plan. Stored as `plans.state` in Supabase. */
export type PlanState = {
  hall: string;
  room: string;
  style: string;
  budget: number;
  store: "low" | "t" | "a";
  arr: string | null;
  extra: string[];
  aiPicks: string[] | null;
  aiPal: Palette | null;
  aiName: string | null;
  aiSummary: string | null;
  names: string[];
  assign: Record<string, string>;
  /** Slots the residents already own (e.g. "fridge"): shown in the room, left off the shopping list. */
  owned: string[];
  /** Styles the residents like, for swiping between designs. */
  liked: string[];
};

/** Things students commonly bring from home, by catalog slot. */
export const OWNABLE: [slot: string, label: string][] = [
  ["bed", "Bedding"], ["topper", "Mattress topper"], ["pillows", "Throw pillows"], ["desklamp", "Desk lamp"], ["fridge", "Mini fridge"], ["micro", "Microwave"],
  ["rug", "Rug"], ["curtains", "Curtains"], ["mirror", "Mirror"], ["floorlamp", "Floor lamp"], ["seat", "Chair or bean bag"], ["lights", "String lights"],
  ["wall", "Wall art"], ["ubed", "Storage bins"], ["hamper", "Hamper"], ["deskstore", "Shelf or cart"], ["plant", "Plant"], ["power", "Power strip"],
];

export const DEFAULT_STATE: PlanState = {
  hall: "williams", room: "223", style: "c", budget: 400, store: "low", arr: null, extra: [],
  aiPicks: null, aiPal: null, aiName: null, aiSummary: null,
  names: ["You", "Roommate 2", "Roommate 3", "Roommate 4"], assign: {}, owned: [], liked: ["c", "m", "g"],
};

export type Note = { k: "ban" | "caution" | "info"; s: string; t: string };

const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

export function roomType(s: PlanState) {
  const H = HALLS[s.hall] ?? HALLS.williams;
  const r = H.rooms.find((r: string[]) => r[0] === s.room) ?? H.rooms[0];
  return { key: r[1] as string, room: r[0] as string, ...T[r[1]] };
}
export function arrangement(s: PlanState, rt: ReturnType<typeof roomType>): string {
  const names = Object.keys(rt.arr);
  return s.arr && names.includes(s.arr) ? s.arr : names[hash(s.hall + rt.room) % names.length];
}
/** Rooms across the hall from each other are mirror images: flip even-numbered rooms. */
export const mirrored = (room: string) => (parseInt(room.replace(/\D/g, "")) || 0) % 2 === 0;

export const price = (s: PlanState, it: any) => (s.store === "t" ? it.t : s.store === "a" ? it.a : Math.min(it.t, it.a));
export const storeOf = (s: PlanState, it: any) => (s.store === "t" ? "t" : s.store === "a" ? "a" : it.t <= it.a ? "t" : "a");
export const link = (s: PlanState, it: any) =>
  storeOf(s, it) === "t"
    ? "https://www.target.com/s?searchTerm=" + encodeURIComponent(it.q)
    : "https://www.amazon.com/s?k=" + encodeURIComponent(it.q);
export const money = (v: number) => "$" + Math.round(v).toLocaleString();
export const ft = (v: number) => { let f = Math.floor(v), i = Math.round((v - f) * 12); if (i === 12) { f++; i = 0; } return `${f}′${i ? i + "″" : ""}`; };

export type Design = ReturnType<typeof design>;

/** Style + budget + rules -> the list of catalog ids in this room. */
export function design(s: PlanState) {
  const rt = roomType(s), n: number = rt.n, an = arrangement(s, rt), lay = rt.arr[an], nRug = lay.spots.rug.length;
  const notes: Note[] = [];
  let ids: string[];
  if (s.aiPicks) ids = [...s.aiPicks];
  else {
    ids = [];
    for (const sl of [...new Set(C.map((i: any) => i.slot))]) {
      const opts = C.filter((i: any) => i.slot === sl && i.pri < 9);
      const it = opts.find((i: any) => i.styles.split(" ").includes(s.style)) || opts.find((i: any) => i.styles === "*");
      if (it) ids.push(it.id);
    }
  }
  ids = [...ids, ...s.extra];
  const out: string[] = [];
  for (const id of ids) {
    const it = CAT[id]; if (!it) continue;
    if (isBan(it)) {
      const r = RULE[it.rule];
      if (SWAP[id]) { notes.push({ k: "ban", s: r.s, t: `Swapped ${it.name.toLowerCase()} for ${CAT[SWAP[id]].name.toLowerCase()}. ${r.t}` }); if (!out.includes(SWAP[id])) out.push(SWAP[id]); }
      else notes.push({ k: "ban", s: r.s, t: `Blocked ${it.name.toLowerCase()}. ${r.t}` });
      continue;
    }
    if (!out.includes(id)) out.push(id);
  }
  const owned = new Set(s.owned ?? []);
  const cost = (id: string) => { const it = CAT[id]; if (owned.has(it.slot)) return 0; return it.per === "p" ? price(s, it) : (price(s, it) * (it.slot === "rug" ? nRug : 1)) / n; };
  const keep: string[] = []; let pp = 0;
  for (const id of [...out].sort((a, b) => CAT[a].pri - CAT[b].pri)) {
    let id2 = id; if (CAT[id].slot === "bed" && s.budget < 230 && !s.extra.includes(id)) id2 = "duv-basic";
    const c = cost(id2);
    if (CAT[id2].pri === 1 || s.extra.includes(id2) || pp + c <= s.budget) { keep.push(id2); pp += c; }
  }
  const skipped = out.length - keep.length;
  if (skipped) notes.push({ k: "info", s: "Budget", t: `${skipped} optional piece${skipped > 1 ? "s" : ""} skipped to stay near ${money(s.budget)} per person.` });
  const seen = new Set<string>();
  for (const id of keep) { const it = CAT[id]; if (it.rule && !seen.has(it.rule) && RULE[it.rule].k !== "ban") { seen.add(it.rule); notes.push({ ...RULE[it.rule] }); } }
  if (keep.includes("topper")) notes.push({ k: "info", s: "F.5", t: "Topper is fully encased, which BC allows (bare egg-crate foam isn't)." });
  return { rt, n, an, lay, ids: keep, notes, pal: (s.aiPal || STYLES[s.style].pal) as Palette, name: s.aiName || STYLES[s.style].name + " draft", mirror: mirrored(rt.room) };
}

export type Line = { key: string; it: any; qty: number; def: string; who: string };
export function lines(s: PlanState, d: Design): Line[] {
  const L: Omit<Line, "who">[] = [];
  const owned = new Set(s.owned ?? []);
  for (const id of d.ids) {
    const it = CAT[id];
    if (owned.has(it.slot)) continue;
    if (it.per === "p") for (let i = 0; i < d.n; i++) L.push({ key: id + "#" + i, it, qty: 1, def: String(i) });
    else L.push({ key: id, it, qty: it.slot === "rug" ? d.lay.spots.rug.length : 1, def: "split" });
  }
  return L.map((l) => ({ ...l, who: s.assign[l.key] ?? l.def }));
}
