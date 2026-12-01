"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { HALLS, HP, T, STYLES, C, CAT, RULE, RULES, SWAP, isBan } from "@/lib/data";
import { design, lines, price, storeOf, link, money, ft, OWNABLE, type PlanState, type Palette } from "@/lib/design";
import { createScene, footprints, planSvg, autoQuality, type Quality } from "@/lib/scene";
import { usePlan } from "@/lib/usePlan";
import { supabase, sharingEnabled } from "@/lib/supabase";

const ICON = { ban: "✕", caution: "!", info: "✓" } as const;
const HEX = /^#[0-9a-f]{6}$/i;
const STEPS = [["room", "Room"], ["style", "Style"], ["own", "Your stuff"], ["designs", "Designs"], ["shop", "Shop"]] as const;
type Step = (typeof STEPS)[number][0];
const FLOOR: Record<string, string> = { oak: "hardwood floors", tile: "tile floors", carpet: "carpet" };

export default function Planner({ planId }: { planId: string }) {
  const { state: S, update, status, title } = usePlan(planId);
  const d = useMemo(() => design(S), [S]);
  const fps = useMemo(() => footprints(d), [d]);
  const L = useMemo(() => lines(S, d), [S, d]);
  const who = Array.from({ length: d.n }, (_, i) => S.names[i] || `Roommate ${i + 1}`);
  const set = (p: Partial<PlanState>) => update(p);
  const [step, setStep] = useState<Step>("room");

  /* ---------- 3D scene ---------- */
  const cv = useRef<HTMLCanvasElement>(null), fig = useRef<HTMLDivElement>(null), scene = useRef<any>(null);
  const [gl, setGl] = useState<"loading" | "ready" | "none">("loading");
  const [q, setQ] = useState<Quality>("medium"), [view, setView] = useState("eye");
  const [cmp, setCmp] = useState<{ img: string; pos: number } | null>(null);
  useEffect(() => {
    if (!cv.current || !fig.current) return;
    try { scene.current = createScene(cv.current, fig.current, { quality: autoQuality() }); setQ(scene.current.quality()); }
    catch { setGl("none"); }
    return () => { scene.current?.dispose(); scene.current = null; };
  }, []);
  useEffect(() => {
    if (!scene.current) return;
    let live = true; setGl("loading"); setCmp(null);
    scene.current.build({ ...d, fps }, S.hall).then(() => live && setGl("ready")).catch(() => live && setGl("none"));
    return () => { live = false; };
  }, [d, fps, S.hall]);
  const pickView = (v: string) => { setView(v); setCmp(null); scene.current?.setView(v); };
  const pickQ = (v: Quality) => { setQ(v); scene.current?.setQuality(v); };
  /** Before/after: snapshot the bare BC room, then rebuild the design and slide between them. */
  const compare = async () => {
    if (!scene.current) return;
    if (cmp) { setCmp(null); return; }
    setGl("loading");
    await scene.current.build({ ...d, ids: [], fps }, S.hall);
    const img = scene.current.snapshot();
    await scene.current.build({ ...d, fps }, S.hall);
    setGl("ready"); setCmp({ img, pos: 50 });
  };

  /* ---------- money ---------- */
  const tot = who.map(() => 0);
  L.forEach((l) => { const p = price(S, l.it) * l.qty; if (l.who === "split") tot.forEach((_, i) => (tot[i] += p / d.n)); else tot[+l.who] += p; });
  const roomTotal = L.reduce((s, l) => s + price(S, l.it) * l.qty, 0), perPerson = roomTotal / d.n, mx = Math.max(...tot, 1);
  const area = d.rt.w * d.rt.d - d.rt.blocks.reduce((s: number, b: number[]) => s + (b[2] - b[0]) * (b[3] - b[1]), 0);
  const used = fps.reduce((s: number, [, f]: any) => s + (f[2] - f[0]) * (f[3] - f[1]), 0) + d.rt.closets.reduce((s: number, c: number[]) => s + c[2] * c[3], 0);
  const hp = HP[S.hall] ?? {};

  /* ---------- add item ---------- */
  const [addId, setAddId] = useState(""), [toast, setToast] = useState<{ t: string; ok: boolean } | null>(null);
  const addItem = () => {
    const it = CAT[addId]; if (!it) return;
    if (isBan(it)) { const r = RULE[it.rule]; setToast({ t: `${SWAP[addId] ? "Swapped" : "Can't add"} ${it.name}: ${r.t} (${r.s})`, ok: false }); if (!SWAP[addId]) return; }
    else setToast({ t: `Added ${it.name}.`, ok: true });
    set({ extra: [...S.extra, addId] }); setAddId("");
  };

  /* ---------- Claude drafting ---------- */
  const [about, setAbout] = useState(""), [ai, setAi] = useState<{ busy: boolean; msg: string }>({ busy: false, msg: "" });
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
      setAi({ busy: false, msg: "" }); setStep("designs");
    } catch (e: any) { setAi({ busy: false, msg: e?.name === "AbortError" ? "" : "Couldn't reach the server." }); }
  };

  /* ---------- invites ---------- */
  const [invite, setInvite] = useState<string | null>(null), [inviteErr, setInviteErr] = useState("");
  const makeInvite = async () => {
    const sb = supabase(); if (!sb) return;
    const { data, error } = await sb.from("plan_invites").insert({ plan_id: planId }).select("token").single();
    if (error) { setInviteErr("Couldn't create an invite link."); return; }
    setInvite(`${location.origin}/invite/${data.token}`);
  };

  const [hl, setHl] = useState<string | null>(null);
  const statusText = { loading: "Loading…", local: "Saved on this device", saved: "Saved · shared live", saving: "Saving…", error: "Couldn't save. Check your connection.", missing: "" }[status];
  const H = HALLS[S.hall];
  const pickRoom = (hall: string, room: string) => set({ hall, room, arr: null, assign: {} });
  const liked = S.liked?.length ? S.liked : [S.style];
  const pickStyle = (k: string) => set({ style: k, aiPicks: null, aiPal: null, aiName: null, aiSummary: null });
  const si = STEPS.findIndex(([k]) => k === step);

  if (status === "missing") return (
    <main className="wrap"><div className="card empty"><h2>Plan not found</h2><p>The link is wrong, or you aren&apos;t a member of this plan yet. Ask a roommate for an invite link.</p><Link className="btn" href="/">Back home</Link></div></main>
  );

  return (<div className="app">
    <header className="appbar">
      <Link href="/" className="logo">Loft</Link>
      <span className="status" aria-live="polite">{statusText}</span>
      {planId !== "local" && (invite
        ? <span className="invite"><input readOnly value={invite} onFocus={(e) => e.target.select()} aria-label="Invite link" /><button className="btn sm" onClick={() => navigator.clipboard?.writeText(invite).catch(() => {})}>Copy</button></span>
        : <button className="btn sm primary" onClick={makeInvite}>Invite roommates</button>)}
      {inviteErr && <span className="bad">{inviteErr}</span>}
    </header>

    <div className="stage">
      {/* ---------- the room, always in view ---------- */}
      <section className="viewer" aria-label="Room preview">
        <div className="fig" ref={fig}>
          <canvas ref={cv} role="img" aria-label={`3D view of ${H.name} ${d.rt.room}, ${d.rt.label.toLowerCase()}, decorated in the ${d.name} style`} />
          <div className="hud">
            <span className="pill glass">{d.name}</span>
            <div className="seg glass" role="group" aria-label="Camera">{(["eye", "corner", "top"] as const).map((v) => <button key={v} aria-pressed={view === v} onClick={() => pickView(v)}>{{ eye: "Walk in", corner: "Corner", top: "Top" }[v]}</button>)}</div>
          </div>
          {cmp && <div className="compare" style={{ ["--pos" as any]: cmp.pos + "%" }}>
            <img src={cmp.img} alt={`${H.name} ${d.rt.room} before decorating: only the BC furniture`} />
            <span className="tagl">Before</span><span className="tagr">After</span>
            <input type="range" min={0} max={100} value={cmp.pos} onChange={(e) => setCmp({ ...cmp, pos: +e.target.value })} aria-label="Slide between before and after" />
          </div>}
          <div className="foot">
            <button className="btn sm glass" onClick={compare} aria-pressed={!!cmp}>{cmp ? "Done comparing" : "Before / after"}</button>
            <label className="glass qual">Quality<select value={q} onChange={(e) => pickQ(e.target.value as Quality)}><option value="high">High</option><option value="medium">Balanced</option><option value="low">Battery saver</option></select></label>
          </div>
          {gl === "loading" && <div className="loading" role="status"><span className="spinner" aria-hidden="true" />Building your room…</div>}
          {gl === "none" && <div className="loading fallback" role="status"><div dangerouslySetInnerHTML={{ __html: planSvg({ ...d, fps }) }} /><p>3D isn&apos;t available on this device, so here&apos;s the floor plan. Everything else still works.</p></div>}
        </div>
        <dl className="facts">
          <div><dt>Room</dt><dd>{ft(d.rt.w)} × {ft(d.rt.d)}</dd></div>
          <div><dt>Open floor</dt><dd>{Math.round(area - used)} sq ft</dd></div>
          <div><dt>Per person</dt><dd>{money(perPerson)}</dd></div>
          <div><dt>Room total</dt><dd>{money(roomTotal)}</dd></div>
        </dl>
      </section>

      {/* ---------- the flow ---------- */}
      <section className="flow">
        <nav className="steps" aria-label="Steps">{STEPS.map(([k, t], i) =>
          <button key={k} aria-current={step === k ? "step" : undefined} onClick={() => setStep(k)}><span className="n">{i + 1}</span>{t}</button>)}</nav>

        {step === "room" && <div className="panel">
          <h2>Pick your room</h2>
          <div className="halls" role="radiogroup" aria-label="Hall">{Object.entries(HALLS).map(([k, h]: any) =>
            <button key={k} role="radio" aria-checked={S.hall === k} className="hall" onClick={() => pickRoom(k, h.rooms[0][0])}><b>{h.name.replace(" Hall", "")}</b><small>{h.campus}</small></button>)}</div>
          <label className="field">Room number
            <select value={d.rt.room} onChange={(e) => pickRoom(S.hall, e.target.value)}>
              {H.rooms.map((r: string[]) => <option key={r[0]} value={r[0]}>{r[0]} · {T[r[1]].label}</option>)}</select></label>
          <div className="card plan">
            <div dangerouslySetInnerHTML={{ __html: planSvg({ ...d, fps }) }} />
            <p className="note">{d.rt.label} for {d.rt.n} · {FLOOR[hp.floor]}{hp.heat === "rad" ? ", radiators" : ", baseboard heat"}{hp.closet === "wardrobe" ? ", wardrobes" : ""}.
              {d.rt.confirmed ? " Measured from BC’s floor plans (±6″)." : " Approximate: some details still need checking."}</p>
          </div>
          {Object.keys(d.rt.arr).length > 1 && <><p className="lbl">Furniture layout</p>
            <div className="chips">{Object.keys(d.rt.arr).map((a) => <button key={a} className="chip" aria-pressed={a === d.an} onClick={() => set({ arr: a })}>{a}</button>)}</div></>}
        </div>}

        {step === "style" && <div className="panel">
          <h2>What styles do you like?</h2>
          <p className="sub">Pick a few. You&apos;ll swipe between them in Designs.</p>
          <div className="vibes">{Object.entries(STYLES).map(([k, s]: any) => {
            const on = liked.includes(k);
            return <button key={k} className="vibe" aria-pressed={on} onClick={() => { const next = on ? liked.filter((x) => x !== k) : [...liked, k]; set({ liked: next.length ? next : [k] }); if (!on) pickStyle(k); }}>
              <span className="sw">{Object.values(s.pal).slice(0, 4).map((c: any, i) => <i key={i} style={{ background: c }} />)}</span><b>{s.name}</b><small>{s.blurb}</small>{on && <span className="tick" aria-hidden="true">✓</span>}</button>; })}</div>
          <div className="card ai">
            <h3>Or describe your vibe</h3>
            <label htmlFor="about" className="note">Age, interests, colors, must-haves. Claude picks the pieces.</label>
            <textarea id="about" value={about} onChange={(e) => setAbout(e.target.value)} placeholder="e.g. sophomores, love tennis and plants, sage green and cream, want a reading corner" />
            <div className="row"><button className="btn primary" disabled={ai.busy} onClick={draft}>{ai.busy ? "Drafting…" : "Draft with Claude"}</button>{ai.busy && <button className="btn" onClick={() => ctl.current?.abort()}>Stop</button>}</div>
            {ai.msg && <p className="note" aria-live="polite">{ai.msg}</p>}
          </div>
        </div>}

        {step === "own" && <div className="panel">
          <h2>What are you bringing?</h2>
          <p className="sub">Tap anything you already have. It stays in the design and comes off the shopping list.</p>
          <div className="chips big">{OWNABLE.map(([slot, label]) => { const on = S.owned?.includes(slot);
            return <button key={slot} className="chip" aria-pressed={on} onClick={() => set({ owned: on ? S.owned.filter((x) => x !== slot) : [...(S.owned ?? []), slot] })}>{on ? "✓ " : ""}{label}</button>; })}</div>
          {S.owned?.length > 0 && <p className="note">{S.owned.length} thing{S.owned.length > 1 ? "s" : ""} you own · saves about {money(d.ids.filter((id) => S.owned.includes(CAT[id].slot)).reduce((s, id) => s + price(S, CAT[id]) * (CAT[id].per === "p" ? d.n : 1), 0))}</p>}
        </div>}

        {step === "designs" && <div className="panel">
          <h2>Your designs</h2>
          <p className="sub">Swipe through the styles you picked. The room updates as you go.</p>
          <div className="carousel" role="listbox" aria-label="Designs">{(S.aiPicks ? ["ai", ...liked] : liked).map((k) => {
            const isAi = k === "ai", s = isAi ? { name: S.aiName, pal: S.aiPal, blurb: "Drafted by Claude" } : STYLES[k], on = isAi ? !!S.aiPicks : !S.aiPicks && S.style === k;
            return <button key={k} role="option" aria-selected={on} className="design" onClick={() => !isAi && pickStyle(k)}>
              <span className="swatch">{Object.values(s.pal ?? {}).slice(0, 5).map((c: any, i) => <i key={i} style={{ background: c }} />)}</span>
              <b>{s.name}</b><small>{isAi ? S.aiSummary : s.blurb}</small></button>; })}</div>
          <div className="card"><h3>BC rules check</h3>
            <ul className="rules">{d.notes.map((r, i) => <li key={i} className={r.k}><span className="ic" aria-hidden="true">{ICON[r.k]}</span><span>{r.t} <small>{r.s}</small></span></li>)}</ul>
            <details><summary>Every rule this design is checked against</summary><ul className="rules">
              {RULES.map((r: any) => <li key={r.id} className={r.k}><span className="ic" aria-hidden="true">{ICON[r.k as keyof typeof ICON]}</span><span>{r.t} <small>{r.s}</small></span></li>)}</ul></details>
            <p className="note">From BC&apos;s Conditions for Residency 2026–2027, sections F.2–F.8.</p>
          </div>
        </div>}

        {step === "shop" && <div className="panel">
          <h2>Shop the look</h2>
          <p className="sub">{money(roomTotal)} for the room · {money(perPerson)} each · {ft(d.rt.w)} × {ft(d.rt.d)} room</p>
          <div className="card budget">
            <div className="row between"><label htmlFor="budget">Budget per person</label><b>{money(S.budget)}</b></div>
            <input type="range" id="budget" min={150} max={900} step={25} value={S.budget} onChange={(e) => set({ budget: +e.target.value })} />
            <div className="row between"><span className="lbl">Shop at</span>
              <div className="seg">{([["low", "Best price"], ["t", "Target"], ["a", "Amazon"]] as const).map(([k, t]) => <button key={k} aria-pressed={S.store === k} onClick={() => set({ store: k })}>{t}</button>)}</div></div>
          </div>
          {L.length === 0 ? <div className="card empty"><p>You already own everything in this design. Nice.</p></div> :
          <ul className="items">{L.map((l) => { const r = l.it.rule && RULE[l.it.rule];
            return <li key={l.key} className={hl === l.key ? "hl" : ""} onMouseEnter={() => { setHl(l.key); scene.current?.highlight(l.key, true); }} onMouseLeave={() => { setHl(null); scene.current?.highlight(l.key, false); }}>
              <div className="it"><b>{l.it.name}{l.qty > 1 ? ` ×${l.qty}` : ""}</b>
                <small>{storeOf(S, l.it) === "t" ? "Target" : "Amazon"}{r && r.k === "caution" ? ` · check ${r.s}` : ""}</small></div>
              <span className="price">{money(price(S, l.it) * l.qty)}</span>
              {d.n > 1 && <select aria-label={`Who buys ${l.it.name}`} value={l.who} onChange={(e) => set({ assign: { ...S.assign, [l.key]: e.target.value } })}>
                <option value="split">Split</option>{who.map((nm, i) => <option key={i} value={String(i)}>{nm}</option>)}</select>}
              <a className="btn sm" href={link(S, l.it)} target="_blank" rel="noopener noreferrer" aria-label={`Find ${l.it.name}`}>Find</a>
            </li>; })}</ul>}
          <div className="row add"><select value={addId} onChange={(e) => setAddId(e.target.value)} aria-label="Add an item"><option value="">Add something else…</option>
            {C.filter((i: any) => !d.ids.includes(i.id) && i.id !== "duv-basic").map((i: any) => <option key={i.id} value={i.id}>{i.name} · {money(price(S, i))}</option>)}</select><button className="btn" onClick={addItem}>Add</button></div>
          {toast && <p className={toast.ok ? "ok" : "bad"} aria-live="polite">{toast.t}</p>}
          <div className="card"><h3>Roommate split</h3>
            <div className="people">{who.map((nm, i) => <div className="person" key={i}>
              <input type="text" defaultValue={nm} key={nm} aria-label={`Roommate ${i + 1} name`} onBlur={(e) => { const names = [...S.names]; names[i] = e.target.value.trim() || `Roommate ${i + 1}`; set({ names }); }} />
              <b>{money(tot[i])}</b><div className="bar"><i style={{ width: `${(tot[i] / mx) * 100}%` }} /></div></div>)}</div>
            {planId === "local" && <p className="note">{sharingEnabled ? <Link href="/">Make a shared plan</Link> : "Shared plans turn on once Supabase is set up (see README)"} so roommates can edit with you.</p>}
          </div>
          <p className="note">Prices are estimates. “Find” opens a store search so you see today&apos;s price.</p>
        </div>}

        <div className="next">
          {si > 0 && <button className="btn" onClick={() => setStep(STEPS[si - 1][0])}>Back</button>}
          {si < STEPS.length - 1 && <button className="btn primary grow" onClick={() => setStep(STEPS[si + 1][0])}>Next: {STEPS[si + 1][1]}</button>}
        </div>
      </section>
    </div>
  </div>);
}
