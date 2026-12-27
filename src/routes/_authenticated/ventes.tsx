import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ItemCard } from "@/components/ItemCard";
import { Input } from "@/components/ui/input";
import type { Item } from "@/lib/stats";

export const Route = createFileRoute("/_authenticated/ventes")({
  head: () => ({
    meta: [
      { title: "Produits vendus — Flipook" },
      { name: "description", content: "Tous les produits vendus récemment sur Vinted." },
      { property: "og:title", content: "Produits vendus — Flipook" },
      { property: "og:description", content: "Tous les produits vendus récemment sur Vinted." },
    ],
  }),
  component: Ventes,
});

const FREE_LIMIT = 12;

function Ventes() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [days, setDays] = useState(30);
  const [sort, setSort] = useState<"recent" | "prix">("recent");

  const { data: plan } = useQuery({
    queryKey: ["plan"],
    queryFn: async () => (await supabase.from("profiles").select("plan").maybeSingle()).data?.plan ?? "free",
  });
  const { data = [], isLoading } = useQuery({
    queryKey: ["sold", days],
    queryFn: async () => {
      const since = new Date(Date.now() - days * 86400000).toISOString();
      const { data, error } = await supabase
        .from("vinted_items").select("*").eq("status", "sold").gte("sold_at", since)
        .order("sold_at", { ascending: false }).limit(500);
      if (error) throw error;
      return data as Item[];
    },
  });

  const cats = useMemo(() => [...new Set(data.map((i) => i.category).filter(Boolean))] as string[], [data]);
  const list = useMemo(() => {
    let l = data.filter((i) =>
      (!cat || i.category === cat) &&
      (!q || `${i.title} ${i.brand}`.toLowerCase().includes(q.toLowerCase())));
    if (sort === "prix") l = [...l].sort((a, b) => Number(b.price) - Number(a.price));
    return l;
  }, [data, q, cat, sort]);
  const locked = plan !== "pro";

  return (
    <div>
      <h1 className="text-3xl font-bold">Produits vendus</h1>
      <p className="mt-1 text-muted-foreground">{list.length} ventes détectées sur les {days} derniers jours.</p>

      <div className="mt-6 flex flex-wrap gap-2">
        <Input placeholder="Rechercher (titre, marque)…" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs" />
        <select value={cat} onChange={(e) => setCat(e.target.value)} className="rounded-md border border-input bg-background px-3 text-sm">
          <option value="">Toutes catégories</option>
          {cats.map((c) => <option key={c}>{c}</option>)}
        </select>
        {[7, 14, 30, 90].map((d) => (
          <button key={d} onClick={() => setDays(d)} className={`rounded-full px-3 text-sm ${days === d ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>{d}j</button>
        ))}
        <button onClick={() => setSort(sort === "recent" ? "prix" : "recent")} className="rounded-full bg-secondary px-3 text-sm">
          Tri : {sort === "recent" ? "récentes" : "prix ↓"}
        </button>
      </div>

      {isLoading ? <p className="mt-10 text-muted-foreground">Chargement…</p> : (
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {list.map((item, i) => <ItemCard key={item.id} item={item} locked={locked && i >= FREE_LIMIT} />)}
        </div>
      )}
      {locked && list.length > FREE_LIMIT && (
        <div className="mt-8 rounded-3xl border border-primary/40 bg-accent p-6 text-center">
          <p className="font-display text-xl font-bold">Débloque les {list.length - FREE_LIMIT} autres ventes</p>
          <p className="mt-1 text-sm text-muted-foreground">L'abonnement Pro arrive bientôt.</p>
        </div>
      )}
    </div>
  );
}
