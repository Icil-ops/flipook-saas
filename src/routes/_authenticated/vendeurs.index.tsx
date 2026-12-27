import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/vendeurs/")({
  head: () => ({
    meta: [
      { title: "Vendeurs Vinted suivis — Flipook" },
      { name: "description", content: "Recherche un vendeur Vinted et consulte ses stats de ventes." },
      { property: "og:title", content: "Vendeurs Vinted suivis — Flipook" },
      { property: "og:description", content: "Stats de ventes des vendeurs Vinted." },
    ],
  }),
  component: Vendeurs,
});

export function SellerRow({ s }: { s: { id: number; username: string; country: string | null; feedback_count: number; active_count: number; avatar_url: string | null } }) {
  return (
    <Link to="/vendeurs/$id" params={{ id: String(s.id) }} className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4 hover:border-primary/60">
      <div className="grid h-12 w-12 place-items-center overflow-hidden rounded-full bg-muted font-bold">
        {s.avatar_url ? <img src={s.avatar_url} alt="" className="h-full w-full object-cover" /> : s.username[0]?.toUpperCase()}
      </div>
      <div className="flex-1">
        <p className="font-medium">{s.username}</p>
        <p className="text-xs text-muted-foreground">vinted · {s.country ?? "—"} · {s.feedback_count} avis · {s.active_count} en ligne</p>
      </div>
    </Link>
  );
}

function Vendeurs() {
  const [q, setQ] = useState("");
  const { data = [] } = useQuery({
    queryKey: ["sellers", q],
    queryFn: async () => {
      let r = supabase.from("vinted_sellers").select("*").order("last_synced_at", { ascending: false }).limit(100);
      const term = q.trim();
      if (term) {
        const id = term.match(/member\/(\d+)/)?.[1] ?? (/^\d+$/.test(term) ? term : null);
        r = id ? r.eq("id", Number(id)) : r.ilike("username", `%${term}%`);
      }
      return (await r).data ?? [];
    },
  });
  return (
    <div className="max-w-3xl">
      <h1 className="text-3xl font-bold">Vendeurs</h1>
      <p className="mt-1 text-muted-foreground">
        Colle un lien de profil Vinted, un identifiant ou un pseudo. Un vendeur absent de la liste ? Ouvre son profil sur Vinted avec l'extension Flipook pour l'ajouter.
      </p>
      <Input className="mt-6" placeholder="https://www.vinted.fr/member/123456 ou pseudo" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="mt-6 space-y-3">
        {data.map((s) => <SellerRow key={s.id} s={s} />)}
        {!data.length && <p className="text-muted-foreground">Aucun vendeur trouvé.</p>}
      </div>
    </div>
  );
}
