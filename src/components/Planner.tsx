"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { HALLS, HP, T, STYLES, C, CAT, RULE, RULES, SWAP, isBan } from "@/lib/data";
import { design, lines, price, storeOf, link, money, ft, type PlanState, type Palette } from "@/lib/design";
import { createScene, footprints, planSvg, autoQuality, type Quality } from "@/lib/scene";
import { usePlan } from "@/lib/usePlan";
import { supabase, sharingEnabled } from "@/lib/supabase";

const ICON = { ban: "✕", caution: "!", info: "✓" } as const;
const HEX = /^#[0-9a-f]{6}$/i;

export default function Planner({ planId }: { planId: string }) {
  const { state: S, update, status, title } = usePlan(planId);
  const d = useMemo(() => design(S), [S]);
  const fps = useMemo(() => footprints(d), [d]);
  const L = useMemo(() => lines(S, d), [S, d]);
  const who = Array.from({ length: d.n }, (_, i) => S.names[i] || `Roommate ${i + 1}`);

  // 3D scene lifecycle
  const cv = useRef<HTMLCanvasElement>(null), fig = useRef<HTMLDivElement>(null), scene = useRef<any>(null);
  useEffect(() => {
    if (!cv.current || !fig.current) return;
    try { scene.current = createScene(cv.current, fig.current, { quality: autoQuality() }); setQ(scene.current.quality()); }
    catch { setGl("none"); }
    return () => { scene.current?.dispose(); scene.current = null; };
  }, []);
  const [gl, setGl] = useState<"loading" | "ready" | "none">("loading");
  const [q, setQ] = useState<Quality>("medium"), [view, setView] = useState("eye");
  useEffect(() => {
    if (!scene.current) return;
    let live = true; setGl("loading");
    scene.current.build({ ...d, fps }, S.hall).then(() => live && setGl("ready")).catch(() => live && setGl("none"));
    return () => { live = false; };
  }, [d, fps, S.hall]);
  const pickView = (v: string) => { setView(v); scene.current?.setView(v); };
  const pickQ = (v: Quality) => { setQ(v); scene.current?.setQuality(v); };

  const H = HALLS[S.hall];
  const set = (p: Partial<PlanState>) => update(p);
  const pickRoom = (hall: string, room: string) => set({ hall, room, arr: null, assign: {} });

  // totals per roommate
  const tot = who.map(() => 0);
  L.forEach((l) => { const p = price(S, l.it) * l.qty; if (l.who === "split") tot.forEach((_, i) => (tot[i] += p / d.n)); else tot[+l.who] += p; });
  const mx = Math.max(...tot, 1);
  const area = d.rt.w * d.rt.d - d.rt.blocks.reduce((s: number, b: number[]) => s + (b[2] - b[0]) * (b[3] - b[1]), 0);
  const used = fps.reduce((s: number, [, f]: any) => s + (f[2] - f[0]) * (f[3] - f[1]), 0) + d.rt.closets.reduce((s: number, c: number[]) => s + c[2] * c[3], 0);
  const hp = { oak: "hardwood floors", tile: "tile floors", carpet: "carpet" } as Record<string, string>;

  // add item
  const [addId, setAddId] = useState(""); const [toast, setToast] = useState<{ t: string; ok: boolean } | null>(null);
  const addItem = () => {
    const it = CAT[addId]; if (!it) return;
    if (isBan(it)) { const r = RULE[it.rule]; setToast({ t: `${SWAP[addId] ? "Swapped" : "Can't add"} ${it.name}: ${r.t} (${r.s})`, ok: false }); if (!SWAP[addId]) return; }
    else setToast({ t: `Added ${it.name}.`, ok: true });
    set({ extra: [...S.extra, addId] }); setAddId("");
  };

  // Claude drafting (server route keeps the API key private)
  const [about, setAbout] = useState(""); const [ai, setAi] = useState<{ busy: boolean; msg: string }>({ busy: false, msg: "" });
  const ctl = useRef<AbortController | null>(null);
  const draft = async () => {
    ctl.current = new AbortController(); setAi({ busy: true, msg: "Thinking…" });
    try {
      const r = await fetch("/api/draft", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ state: S, about }), signal: ctl.current.signal });
      const j = await r.json();
      if (!r.ok) { setAi({ busy: false, msg: j.error || "Something went wrong." }); return; }
      const allowed = new Set(C.filter((i: any) => !isBan(i) && i.pri < 9).map((i: any) => i.id));
      const seen = new Set<string>(), picks: string[] = [];
      for (const id of j.picks as string[]) { const it = CAT[id]; if (it && allowed.has(id) && !seen.has(it.slot)) { seen.add(it.slot); picks.push(id); } }
      for (const req of ["lamp-desk", "ubed", "hamper", "power", "fridge", "hooks"]) if (!picks.includes(req)) picks.push(req);
      if (!seen.has("bed")) picks.push("duv-basic");
      const pal = { ...STYLES[S.style].pal } as Palette;
      for (const k of Object.keys(pal) as (keyof Palette)[]) if (HEX.test(j.palette?.[k])) pal[k] = j.palette[k];
      set({ aiPicks: picks, aiPal: pal, aiName: String(j.name).slice(0, 40), aiSummary: String(j.summary), assign: {} });
      setAi({ busy: false, msg: "" });
    } catch (e: any) { setAi({ busy: false, msg: e?.name === "AbortError" ? "" : "Couldn't reach the server." }); }
  };

  // invites
  const [invite, setInvite] = useState<string | null>(null), [inviteErr, setInviteErr] = useState("");
  const makeInvite = async () => {
    const sb = supabase(); if (!sb) return;
    const { data, error } = await sb.from("plan_invites").insert({ plan_id: planId }).select("token").single();
    if (error) { setInviteErr("Couldn't create an invite link."); return; }
    setInvite(`${location.origin}/invite/${data.token}`);
  };

  const [hl, setHl] = useState<string | null>(null);
  const statusText = { loading: "Loading…", local: "Saved in this browser", saved: "Saved · shared live", saving: "Saving…", error: "Couldn't save, check your connection", missing: "" }[status];

  if (status === "missing") return (
    <main className="band" style={{ paddingBlock: 40 }}><div className="card"><h2>Plan not found</h2><p>Either the link is wrong or you aren&apos;t a member of this plan yet. Ask a roommate for an invite link.</p><Link href="/">Back home</Link></div></main>
  );

  return (<>
    <header className="band top">
      <div>
        <h1><Link href="/">Loft</Link></h1>
        <p>{planId === "local" ? "Boston College · real room sizes, your vibe, one shared shopping list" : title}</p>
      </div>
      <div className="pick">
        <label>Hall<select value={S.hall} onChange={(e) => pickRoom(e.target.value, HALLS[e.target.value].rooms[0][0])}>
          {Object.entries(HALLS).map(([k, h]: any) => <option key={k} value={k}>{h.name}</option>)}</select></label>
        <label>Room<select value={d.rt.room} onChange={(e) => pickRoom(S.hall, e.target.value)}>
          {H.rooms.map((r: string[]) => <option key={r[0]} value={r[0]}>{r[0]} · {T[r[1]].label}</option>)}</select></label>
      </div>
    </header>

    <div className="band sharebar">
      <span className="lbl">{statusText}</span>
      {planId === "local"
        ? sharingEnabled ? <Link className="btn" href="/">Make a shared plan to invite roommates</Link> : <span className="lbl">Sharing turns on once Supabase is configured (see README).</span>
        : invite ? <span className="invite"><input readOnly value={invite} onFocus={(e) => e.target.select()} aria-label="Invite link" /><button onClick={() => navigator.clipboard?.writeText(invite).catch(() => {})}>Copy</button></span>
          : <button className="primary" onClick={makeInvite}>Invite roommates</button>}
      {inviteErr && <span className="bad">{inviteErr}</span>}
    </div>

    <main className="band layout">
      <section className="view">
        <div className="fig" ref={fig}>
          <canvas ref={cv} aria-label="3D model of the furnished dorm room" />
          <div className="hud">
            <span className="tag">{d.name}</span>
            <div className="views">{(["eye", "corner", "top"] as const).map((v) => <button key={v} aria-pressed={view === v} onClick={() => pickView(v)}>{{ eye: "Walk in", corner: "Corner", top: "Top" }[v]}</button>)}</div>
          </div>
          <span className="hint">{view === "eye" ? "Drag to look around" : "Drag to turn · scroll or pinch to zoom"}</span>
          <label className="qual">Quality<select value={q} onChange={(e) => pickQ(e.target.value as Quality)}><option value="high">High</option><option value="medium">Balanced</option><option value="low">Battery saver</option></select></label>
          {gl === "loading" && <div className="loading" role="status"><span className="spinner" aria-hidden="true" />Building your room…</div>}
          {gl === "none" && <div className="loading fallback" role="status"><div dangerouslySetInnerHTML={{ __html: planSvg({ ...d, fps }) }} /><p>3D isn&apos;t available on this device, so here&apos;s the floor plan. Everything else still works.</p></div>}
        </div>
        <div className="stats">
          {[[ft(d.rt.w) + " × " + ft(d.rt.d), `${d.rt.label}, ${d.rt.n} resident${d.rt.n > 1 ? "s" : ""}`], [money(tot.reduce((a, b) => a + b, 0) / d.n), `per person (budget ${money(S.budget)})`], [Math.round(area - used) + " sq ft", `open floor of ${Math.round(area)}`], [String(d.ids.length), "pieces in this draft"]]
            .map(([b, s]) => <div className="stat" key={s}><b>{b}</b><span>{s}</span></div>)}
        </div>
      </section>

      <aside className="ctrl">
        <div className="card plan">
          <h2>{H.name} {d.rt.room}</h2>
          <div dangerouslySetInnerHTML={{ __html: planSvg({ ...d, fps }) }} />
          <p className="lbl" style={{ margin: "10px 0 6px" }}>Furniture layout</p>
          <div className="seg">{Object.keys(d.rt.arr).map((a) => <button key={a} aria-pressed={a === d.an} onClick={() => set({ arr: a })}>{a}</button>)}</div>
          <p className="note">{d.rt.label} for {d.rt.n}, {hp[HP[S.hall]?.floor]}{HP[S.hall]?.heat === "rad" ? ", cast-iron radiators" : ", baseboard heat"}{HP[S.hall]?.closet === "wardrobe" ? ", wardrobes" : ""}. {d.rt.confirmed ? " Measured from BC’s scaled plan; allow ±6″." : " Approximate layout: some details still need confirming."} Red = beds, gold = closets, blue = windows.</p>
        </div>
        <div className="card"><h2>Pick a vibe</h2>
          <div className="vibes">{Object.entries(STYLES).map(([k, s]: any) =>
            <button key={k} className="vibe" aria-pressed={!S.aiPicks && k === S.style} onClick={() => set({ style: k, aiPicks: null, aiPal: null, aiName: null, aiSummary: null })}>
              <b>{s.name}</b><span className="sw">{Object.values(s.pal).slice(0, 4).map((c: any) => <i key={c} style={{ background: c }} />)}</span><small>{s.blurb}</small></button>)}</div>
        </div>
        <div className="card"><h2>Budget</h2>
          <div className="row" style={{ justifyContent: "space-between" }}><label htmlFor="budget">Per person</label><b>{money(S.budget)}</b></div>
          <input type="range" id="budget" min={150} max={900} step={25} value={S.budget} onChange={(e) => set({ budget: +e.target.value })} />
          <div className="row" style={{ marginTop: 8 }}><label>Shop at</label>
            <div className="seg">{([["low", "Lowest price"], ["t", "Target"], ["a", "Amazon"]] as const).map(([k, t]) => <button key={k} aria-pressed={S.store === k} onClick={() => set({ store: k })}>{t}</button>)}</div></div>
        </div>
        <div className="card ai"><h2>Draft with Claude</h2>
          <label htmlFor="about" className="note" style={{ margin: "0 0 6px", display: "block" }}>Tell it about you and your roommates (optional): age, interests, colors, must-haves</label>
          <textarea id="about" value={about} onChange={(e) => setAbout(e.target.value)} placeholder="e.g. 18, sophomore, loves tennis and plants, sage green and cream, want a reading corner" />
          <div className="row" style={{ marginTop: 8 }}><button className="primary" disabled={ai.busy} onClick={draft}>Draft my room</button>{ai.busy && <button onClick={() => ctl.current?.abort()}>Stop</button>}</div>
          <p aria-live="polite">{ai.msg || (S.aiPicks ? S.aiSummary : "")}</p>
        </div>
      </aside>
    </main>

    <section className="band below">
      <div className="card"><h2>Shopping list</h2>
        <div className="scroll"><table><thead><tr><th>Item</th><th className="hidephone">Store</th><th>Who buys</th><th className="num">Price</th><th /></tr></thead>
          <tbody>
            {L.map((l) => { const r = l.it.rule && RULE[l.it.rule];
              return <tr key={l.key} className={hl === l.key ? "hl" : ""} onMouseEnter={() => { setHl(l.key); scene.current?.highlight(l.key, true); }} onMouseLeave={() => { setHl(null); scene.current?.highlight(l.key, false); }}>
                <td>{l.it.name}{l.qty > 1 ? ` ×${l.qty}` : ""}{r && r.k === "caution" && <span className="chip warn">check {r.s}</span>}</td>
                <td className="hidephone store">{storeOf(S, l.it) === "t" ? "Target" : "Amazon"}</td>
                <td>{d.n > 1 ? <select aria-label={`Who buys ${l.it.name}`} value={l.who} onChange={(e) => set({ assign: { ...S.assign, [l.key]: e.target.value } })}>
                  <option value="split">Split {d.n} ways</option>{who.map((nm, i) => <option key={i} value={String(i)}>{nm}</option>)}</select> : who[0]}</td>
                <td className="num">{money(price(S, l.it) * l.qty)}</td>
                <td><a href={link(S, l.it)} target="_blank" rel="noopener noreferrer">Buy</a></td></tr>; })}
            <tr><td colSpan={3}><b>Total</b></td><td className="num"><b>{money(L.reduce((s, l) => s + price(S, l.it) * l.qty, 0))}</b></td><td /></tr>
          </tbody></table></div>
        <div className="add"><select value={addId} onChange={(e) => setAddId(e.target.value)} aria-label="Add an item"><option value="">Add something else…</option>
          {C.filter((i: any) => !d.ids.includes(i.id) && i.id !== "duv-basic").map((i: any) => <option key={i.id} value={i.id}>{i.name} · {money(price(S, i))}</option>)}</select><button onClick={addItem}>Add item</button></div>
        <p className={toast ? (toast.ok ? "ok" : "bad") : ""} aria-live="polite">{toast?.t}</p>
        <p className="note">Prices are estimates from typical listings; links open a search at the store so you see today&apos;s price.</p>
      </div>
      <div style={{ display: "grid", gap: 20, alignContent: "start" }}>
        <div className="card"><h2>Roommate split</h2>
          <div className="people">{who.map((nm, i) => <div className="person" key={i}>
            <input type="text" defaultValue={nm} key={nm} aria-label={`Roommate ${i + 1} name`} onBlur={(e) => { const names = [...S.names]; names[i] = e.target.value.trim() || `Roommate ${i + 1}`; set({ names }); }} />
            <b>{money(tot[i])}</b><div className="bar"><i style={{ width: `${(tot[i] / mx) * 100}%` }} /></div></div>)}</div>
          <p className="note">Personal items go to their owner; shared items split evenly unless you reassign them in the list.</p>
        </div>
        <div className="card"><h2>BC room rules</h2>
          <ul className="rules">{d.notes.map((r, i) => <li key={i} className={r.k}><span className="ic">{ICON[r.k]}</span><span>{r.t} <small>{r.s}</small></span></li>)}</ul>
          <details><summary>Every rule this design is checked against</summary><ul className="rules" style={{ marginTop: 10 }}>
            {RULES.map((r: any) => <li key={r.id} className={r.k}><span className="ic">{ICON[r.k as keyof typeof ICON]}</span><span>{r.t} <small>{r.s}</small></span></li>)}</ul></details>
          <p className="note">From BC&apos;s Conditions for Residency 2026–2027, sections F.2–F.8.</p>
        </div>
      </div>
    </section>
  </>);
}
