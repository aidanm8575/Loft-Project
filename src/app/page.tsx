"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase, sharingEnabled } from "@/lib/supabase";
import { useUser } from "@/components/useUser";
import { DEFAULT_STATE } from "@/lib/design";

type Row = { id: string; title: string; updated_at: string };

export default function Home() {
  const user = useUser(), router = useRouter();
  const [plans, setPlans] = useState<Row[]>([]), [title, setTitle] = useState("Our room"), [err, setErr] = useState("");

  useEffect(() => {
    const sb = supabase(); if (!sb || !user) return;
    sb.from("plans").select("id,title,updated_at").order("updated_at", { ascending: false }).then(({ data }) => setPlans(data ?? []));
  }, [user]);

  const create = async () => {
    const sb = supabase(); if (!sb || !user) return;
    const { data, error } = await sb.from("plans").insert({ title: title.trim() || "Our room", state: DEFAULT_STATE, owner: user.id }).select("id").single();
    if (error) { setErr("Couldn't create the plan."); return; }
    router.push(`/plan/${data.id}`);
  };

  return (<>
    <header className="band top"><div><h1>Loft</h1><p>Plan your Boston College room in 3D with real dimensions, BC&apos;s rules and one shared shopping list.</p></div></header>
    <main className="band home">
      <div className="card">
        <h2>Try it now</h2>
        <p>Pick your hall and room, choose a vibe, and get a furnished 3D draft. Saved in this browser only.</p>
        <Link className="btn primary" href="/plan/local">Open the planner</Link>
      </div>
      <div className="card">
        <h2>Plan with roommates</h2>
        {!sharingEnabled ? <p className="note">Shared plans need Supabase. Add the two NEXT_PUBLIC_SUPABASE_* variables (see README) and restart.</p>
          : user === undefined ? <p className="lbl">Loading…</p>
          : !user ? <><p>Sign in to make a plan your roommates can open, edit and split costs on.</p><Link className="btn primary" href="/login">Sign in with email</Link></>
          : <>
            <p className="lbl">Signed in as {user.email} · <button className="link" onClick={() => supabase()?.auth.signOut()}>Sign out</button></p>
            <div className="row"><input type="text" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Plan name" /><button className="primary" onClick={create}>New shared plan</button></div>
            {err && <p className="bad">{err}</p>}
            {plans.length > 0 && <ul className="plans">{plans.map((p) => <li key={p.id}><Link href={`/plan/${p.id}`}>{p.title}</Link> <span className="lbl">updated {new Date(p.updated_at).toLocaleDateString()}</span></li>)}</ul>}
          </>}
      </div>
    </main>
  </>);
}
