import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { eur } from "@/lib/stats";
import { trackerStats, days, pct, type TItem } from "@/lib/tracker-stats";

export const Route = createFileRoute("/_authenticated/tendances")({
  head: () => ({
    meta: [
      { title: "Tendances Vinted — Flipook" },
      { name: "description", content: "Ce qui se vend sur Vinted : marques, niches, prix médians et vitesse de vente, issus de la base commune Flipook." },
      { property: "og:title", content: "Tendances Vinted — Flipook" },
      { property: "og:description", content: "Marques et niches qui se vendent le mieux, d'après toutes les ventes suivies." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Tendances,
});

function Tendances() {
  const [q, setQ] = useState("");
  const [by, setBy] = useState<"brands" | "niches" | "conditions">("brands");
  const { data } = useQuery({
    queryKey: ["tendances"],
    queryFn: async () => {
      const since = new Date(Date.now() - 30 * 86400000).toISOString();
      const [items, total, sold, sellers] = await Promise.all([
        supabase.from("vinted_items").select("*").gte("first_seen_at", since).order("first_seen_at", { ascending: false }).limit(5000),
        supabase.from("vinted_items").select("id", { count: "exact", head: true }),
        supabase.from("vinted_items").select("id", { count: "exact", head: true }).eq("status", "sold"),
        supabase.from("vinted_sellers").select("id", { count: "exact", head: true }),
      ]);
      return { items: (items.data ?? []) as TItem[], total: total.count ?? 0, sold: sold.count ?? 0, sellers: sellers.count ?? 0 };
    },
  });
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (data?.items ?? []).filter((i) => !t || [i.title, i.brand, i.category].join(" ").toLowerCase().includes(t));
  }, [data, q]);
  const s = useMemo(() => trackerStats(filtered, 30), [filtered]);
  const rows = s[by];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Tendances</h1>
        <p className="text-muted-foreground">La base commune Flipook : chaque profil visité et chaque tracker de chaque utilisateur l'enrichit. Plus elle grossit, plus ces chiffres sont fiables.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        {[["Annonces dans la base", data?.total ?? 0], ["Ventes détectées", data?.sold ?? 0], ["Vendeurs connus", data?.sellers ?? 0], ["Ventes (30 j, filtre)", s.salesCount]].map(([l, v]) => (
          <div key={l as string} className="rounded-2xl border border-border bg-card p-4">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{l}</p>
            <p className="mt-1 font-display text-2xl font-bold">{Number(v).toLocaleString("fr-FR")}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input className="min-w-60 flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm" placeholder="Filtrer : marque, mot-clé, catégorie (ex. carhartt, sac)…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="flex gap-1 rounded-xl bg-secondary p-1">
          {([["brands", "Marques"], ["niches", "Niches"], ["conditions", "États"]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setBy(k)} className={`rounded-lg px-3 py-1.5 text-sm ${by === k ? "bg-card font-medium" : "text-muted-foreground"}`}>{l}</button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>{["", "Ventes", "Produits", "% vendus", "Prix médian vendu", "Temps de vente", "Liquidité"].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">Pas encore assez de données — crée des trackers pour remplir la base.</td></tr>}
            {rows.slice(0, 50).map((g) => (
              <tr key={g.key} className="border-t border-border">
                <td className="px-4 py-2 font-medium">{g.key}</td>
                <td className="px-4 py-2">{g.sales}</td>
                <td className="px-4 py-2">{g.products}</td>
                <td className="px-4 py-2">{pct(g.rate)}</td>
                <td className="px-4 py-2">{g.sales ? eur(g.medianPrice) : "—"}</td>
                <td className="px-4 py-2">{g.sales ? days(g.sellTime) : "—"}</td>
                <td className="px-4 py-2">{g.liquidity}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
