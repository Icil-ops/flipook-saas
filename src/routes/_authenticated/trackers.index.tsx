import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Play, Plus, Search, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { runTrackersViaExtension } from "@/lib/extension-bridge";

export const Route = createFileRoute("/_authenticated/trackers/")({
  head: () => ({
    meta: [
      { title: "Trackers Vinted — Flipook" },
      { name: "description", content: "Suis des recherches Vinted ou des comptes concurrents et détecte leurs ventes réelles." },
      { property: "og:title", content: "Trackers Vinted — Flipook" },
      { property: "og:description", content: "Recherches et comptes concurrents suivis, ventes détectées automatiquement." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Trackers,
});

// Accepte des IDs ou des liens de profils Vinted (…/member/12345-pseudo)
const parseSellers = (s: string) =>
  [...new Set(s.split(/[\s,;]+/).map((x) => x.match(/member\/(\d+)/)?.[1] ?? x.match(/^\d+$/)?.[0]).filter(Boolean).map(Number))];

function Trackers() {
  const qc = useQueryClient();
  const { data: trackers = [] } = useQuery({
    queryKey: ["trackers"],
    queryFn: async () => (await supabase.from("trackers").select("*, tracker_items(count)").order("created_at", { ascending: false })).data ?? [],
  });
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", kind: "search", query: "", sellers: "", tags: "" });
  const [msg, setMsg] = useState("");
  const [running, setRunning] = useState(false);
  const input = "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm";

  const create = async () => {
    const seller_ids = parseSellers(f.sellers);
    if (!f.name.trim()) return setMsg("Donne un nom au tracker.");
    if (f.kind === "search" && f.query.trim().length < 2) return setMsg("Indique une recherche Vinted.");
    if (f.kind === "profiles" && !seller_ids.length) return setMsg("Colle au moins un lien de profil Vinted.");
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    const { error } = await supabase.from("trackers").insert({
      user_id: u.user.id, name: f.name.trim(), kind: f.kind, query: f.kind === "search" ? f.query.trim() : null,
      seller_ids, tags: f.tags.trim() || null,
    });
    if (error) return setMsg(error.message);
    setMsg(""); setOpen(false); setF({ name: "", kind: "search", query: "", sellers: "", tags: "" });
    qc.invalidateQueries({ queryKey: ["trackers"] });
  };

  const runAll = async () => {
    setRunning(true); setMsg("Collecte en cours via l'extension… (garde l'onglet ouvert)");
    const r = await runTrackersViaExtension();
    setRunning(false);
    setMsg(r.ok ? `${r.done ?? 0} tracker(s) mis à jour.` : r.error ?? "Échec.");
    qc.invalidateQueries({ queryKey: ["trackers"] });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Trackers</h1>
          <p className="text-muted-foreground">Suis une recherche Vinted ou une liste de comptes concurrents : l'extension repasse toutes les 6 h et détecte les ventes réelles.</p>
        </div>
        <div className="flex gap-2">
          <button disabled={running} onClick={runAll} className="flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm disabled:opacity-60"><Play className="h-4 w-4" /> Lancer maintenant</button>
          <button onClick={() => setOpen(!open)} className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"><Plus className="h-4 w-4" /> Créer</button>
        </div>
      </div>
      {msg && <p className="rounded-xl bg-secondary p-3 text-sm">{msg}</p>}

      {open && (
        <div className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex gap-2">
            {[["search", "Recherche / niche", Search], ["profiles", "Comptes concurrents", Users]].map(([k, l, I]) => {
              const Icon = I as typeof Search;
              return (
                <button key={k as string} onClick={() => setF({ ...f, kind: k as string })} className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm ${f.kind === k ? "bg-accent text-accent-foreground" : "bg-secondary"}`}>
                  <Icon className="h-4 w-4" /> {l as string}
                </button>
              );
            })}
          </div>
          <input className={input} placeholder="Nom (ex. Sacs vintage Y2K)" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          {f.kind === "search"
            ? <input className={input} placeholder="Recherche Vinted (ex. sac à main noir y2k)" value={f.query} onChange={(e) => setF({ ...f, query: e.target.value })} />
            : <textarea className={input} rows={3} placeholder="Liens des profils Vinted, un par ligne (https://www.vinted.fr/member/12345-pseudo)" value={f.sellers} onChange={(e) => setF({ ...f, sellers: e.target.value })} />}
          <input className={input} placeholder="Tags (facultatif, ex. drop, concurrent)" value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} />
          <button onClick={create} className="rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Créer le tracker</button>
        </div>
      )}

      {trackers.length === 0 && !open && <p className="rounded-2xl border border-dashed border-border p-8 text-center text-muted-foreground">Aucun tracker. Crée ton premier pour commencer à collecter des ventes.</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {trackers.map((t) => {
          const n = (t.tracker_items as unknown as { count: number }[])?.[0]?.count ?? 0;
          return (
            <Link key={t.id} to="/trackers/$id" params={{ id: t.id }} className="rounded-2xl border border-border bg-card p-5 transition hover:border-primary/60">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-display text-lg font-semibold">{t.name}</h3>
                <span className={`rounded-full px-2 py-0.5 text-xs ${t.active ? "bg-primary/15 text-primary" : "bg-secondary text-muted-foreground"}`}>{t.active ? "Actif" : "En pause"}</span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{t.kind === "search" ? `🔎 ${t.query}` : `👥 ${t.seller_ids.length} compte(s)`}</p>
              <p className="mt-1 text-xs text-muted-foreground">{t.kind === "search" ? `${n} annonces suivies · ` : ""}{t.last_run_at ? `mis à jour le ${new Date(t.last_run_at).toLocaleString("fr-FR")}` : "jamais lancé"}</p>
              {t.tags && <div className="mt-3 flex flex-wrap gap-1">{t.tags.split(",").map((g) => <span key={g} className="rounded-full bg-accent/20 px-2 py-0.5 text-xs">{g.trim()}</span>)}</div>}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
