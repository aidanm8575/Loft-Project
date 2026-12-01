"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { supabase, sharingEnabled } from "@/lib/supabase";

function LoginForm() {
  const next = useSearchParams().get("next") || "/";
  const [email, setEmail] = useState(""), [sent, setSent] = useState(false), [err, setErr] = useState("");
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const sb = supabase(); if (!sb) return;
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}${next.startsWith("/") ? next : "/"}` } });
    if (error) setErr(error.message); else setSent(true);
  };
  if (!sharingEnabled) return <p>Sign-in isn&apos;t configured yet. See the README.</p>;
  return sent ? <p>Check <b>{email}</b> for a sign-in link.</p> : (
    <form onSubmit={send} className="row">
      <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@bc.edu" aria-label="Email" />
      <button className="primary" type="submit">Email me a link</button>
      {err && <p className="bad">{err}</p>}
    </form>);
}

export default function Login() {
  return (<>
    <header className="band top"><div><h1>Loft</h1><p>Sign in to share a room plan</p></div></header>
    <main className="band home"><div className="card"><h2>Sign in</h2><Suspense><LoginForm /></Suspense></div></main>
  </>);
}
