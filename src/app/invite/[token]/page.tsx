"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useUser } from "@/components/useUser";

export default function Invite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const user = useUser(), router = useRouter();
  const [err, setErr] = useState("");
  useEffect(() => {
    const sb = supabase(); if (!sb || !user) return;
    sb.rpc("accept_invite", { invite_token: token }).then(({ data, error }) => {
      if (error) setErr(error.message); else router.replace(`/plan/${data}`);
    });
  }, [user, token, router]);
  return (<>
    <header className="band top"><div><h1>Loft</h1><p>You&apos;ve been invited to plan a room</p></div></header>
    <main className="band home"><div className="card">
      {user === undefined ? <p>Loading…</p>
        : !user ? <><p>Sign in to join your roommates&apos; plan.</p><Link className="btn primary" href={`/login?next=/invite/${token}`}>Sign in with email</Link></>
        : err ? <p className="bad">This invite didn&apos;t work: {err}</p> : <p>Joining…</p>}
    </div></main>
  </>);
}
