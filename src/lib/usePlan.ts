"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_STATE, type PlanState } from "./design";
import { supabase } from "./supabase";

const LOCAL_KEY = "loft-local-plan";
export type SyncStatus = "loading" | "local" | "saved" | "saving" | "error" | "missing";

/**
 * Plan state for one room plan.
 * - id "local": kept in this browser only.
 * - any other id: a Supabase `plans` row, saved on change and kept live for every member.
 */
export function usePlan(planId: string) {
  const [state, setState] = useState<PlanState>(DEFAULT_STATE);
  const [status, setStatus] = useState<SyncStatus>("loading");
  const [title, setTitle] = useState("Our room");
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef<PlanState>(DEFAULT_STATE);
  const local = planId === "local";

  useEffect(() => {
    if (local) {
      try {
        const raw = localStorage.getItem(LOCAL_KEY);
        if (raw) { const s = { ...DEFAULT_STATE, ...JSON.parse(raw) }; latest.current = s; setState(s); }
      } catch {}
      setStatus("local");
      return;
    }
    const sb = supabase();
    if (!sb) { setStatus("missing"); return; }
    let alive = true;
    sb.from("plans").select("title,state").eq("id", planId).maybeSingle().then(({ data, error }) => {
      if (!alive) return;
      if (error || !data) { setStatus("missing"); return; }
      const s = { ...DEFAULT_STATE, ...(data.state as Partial<PlanState>) };
      latest.current = s; setState(s); setTitle(data.title); setStatus("saved");
    });
    const ch = sb.channel("plan-" + planId)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "plans", filter: `id=eq.${planId}` }, (payload) => {
        // Ignore echoes while we have unsaved edits of our own.
        if (pending.current) return;
        const row = payload.new as { state: Partial<PlanState>; title: string };
        const s = { ...DEFAULT_STATE, ...row.state };
        latest.current = s; setState(s); setTitle(row.title);
      })
      .subscribe();
    return () => { alive = false; sb.removeChannel(ch); };
  }, [planId, local]);

  const update = useCallback((patch: Partial<PlanState>) => {
    const next = { ...latest.current, ...patch };
    latest.current = next;
    setState(next);
    if (local) { try { localStorage.setItem(LOCAL_KEY, JSON.stringify(next)); } catch {} return; }
    const sb = supabase(); if (!sb) return;
    setStatus("saving");
    if (pending.current) clearTimeout(pending.current);
    pending.current = setTimeout(async () => {
      const { data: u } = await sb.auth.getUser();
      const { error } = await sb.from("plans").update({ state: latest.current, updated_at: new Date().toISOString(), updated_by: u.user?.id }).eq("id", planId);
      pending.current = null;
      setStatus(error ? "error" : "saved");
    }, 600);
  }, [planId, local]);

  return { state, update, status, title };
}
