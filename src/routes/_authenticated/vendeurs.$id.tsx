import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Star } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { ItemCard } from "@/components/ItemCard";
import { eur, sellerStats, type Item } from "@/lib/stats";

export const Route = createFileRoute("/_authenticated/vendeurs/$id")({
  head: () => ({
    meta: [
      { title: "Stats vendeur Vinted — Flipook" },
      { name: "description", content: "CA estimé, ventes et prix moyen d'un vendeur Vinted." },
      { property: "og:title", content: "Stats vendeur Vinted — Flipook" },
      { property: "og:description", content: "CA estimé, ventes et prix moyen d'un vendeur Vinted." },
    ],
  }),
  component: Seller,
});

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-secondary p-4">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold">{value}</p>
    </div>
  );
}

function Seller() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const [days, setDays] = useState<number | null>(30);
  const [tab, setTab] = useState<"sold" | "active">("sold");

  const { data } = useQuery({
    queryKey: ["seller", id],
    queryFn: async () => {
      const [s, i, f] = await Promise.all([
        supabase.from("vinted_sellers").select("*").eq("id", Number(id)).maybeSingle(),
        supabase.from("vinted_items").select("*").eq("seller_id", Number(id)).order("last_seen_at", { ascending: false }).limit(2000),
        supabase.from("favorites").select("seller_id").eq("seller_id", Number(id)),
      ]);
      return { seller: s.data, items: (i.data ?? []) as Item[], fav: !!f.data?.length };
    },
  });
  if (!data) return <p className="text-muted-foreground">Chargement…</p>;
  if (!data.seller) return <p className="text-muted-foreground">Vendeur introuvable.</p>;
  const st = sellerStats(data.items, days);

  const toggleFav = async () => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    if (data.fav) await supabase.from("favorites").delete().eq("seller_id", Number(id));
    else await supabase.from("favorites").insert({ seller_id: Number(id), user_id: u.user.id });
    qc.invalidateQueries({ queryKey: ["seller", id] });
    qc.invalidateQueries({ queryKey: ["favs"] });
  };

  const shown = tab === "sold" ? st.sold : st.active;
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4 rounded-3xl border border-border bg-card p-6">
        <div className="grid h-16 w-16 place-items-center overflow-hidden rounded-full bg-muted text-xl font-bold">
          {data.seller.avatar_url ? <img src={data.seller.avatar_url} alt="" className="h-full w-full object-cover" /> : data.seller.username[0]?.toUpperCase()}
        </div>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{data.seller.username}</h1>
          <p className="text-sm text-muted-foreground">
            vinted · {data.seller.country ?? "—"} · {data.seller.feedback_count} avis{data.seller.rating ? ` · ${data.seller.rating}★` : ""}
          </p>
        </div>
        <a href={`https://www.vinted.fr/member/${id}`} target="_blank" rel="noreferrer" className="hidden text-sm text-muted-foreground hover:text-foreground sm:block">Voir sur Vinted</a>
        <button onClick={toggleFav} aria-label="Favori" className="rounded-full p-2 hover:bg-secondary">
          <Star className={`h-6 w-6 ${data.fav ? "fill-primary text-primary" : ""}`} />
        </button>
      </div>

      <div className="flex gap-2">
        {[7, 14, 30, null].map((d) => (
          <button key={String(d)} onClick={() => setDays(d)} className={`rounded-full px-3 py-1 text-sm ${days === d ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>
            {d ? `${d}j` : "Tout"}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <Stat label="CA estimé" value={eur(st.revenue)} />
        <Stat label="Ventes" value={String(st.salesCount)} />
        <Stat label="Prix moyen vendu" value={eur(st.avgPrice)} />
        <Stat label="Ventes / jour" value={st.perDay.toFixed(1)} />
        <Stat label="Délai moyen" value={`${st.avgDelay.toFixed(0)} j`} />
        <Stat label="En ligne" value={String(st.active.length)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-3xl border border-border bg-card p-5 lg:col-span-2">
          <p className="font-medium">CA par jour</p>
          <div className="mt-4 h-56">
            <ResponsiveContainer>
              <AreaChart data={st.chart}>
                <XAxis dataKey="date" stroke="var(--muted-foreground)" fontSize={11} />
                <YAxis stroke="var(--muted-foreground)" fontSize={11} />
                <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)" }} />
                <Area dataKey="ca" stroke="var(--primary)" fill="var(--primary)" fillOpacity={0.2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="space-y-4">
          {[{ t: "Top marques", d: st.topBrands }, { t: "Top catégories", d: st.topCategories }].map(({ t, d }) => (
            <div key={t} className="rounded-3xl border border-border bg-card p-5">
              <p className="font-medium">{t}</p>
              <ul className="mt-3 space-y-1 text-sm">
                {d.map(([k, v]) => (
                  <li key={k} className="flex justify-between"><span className="text-muted-foreground">{k}</span><span>{v.n} · {eur(v.ca)}</span></li>
                ))}
                {!d.length && <li className="text-muted-foreground">—</li>}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="flex gap-2">
          <button onClick={() => setTab("sold")} className={`rounded-full px-4 py-1.5 text-sm ${tab === "sold" ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>Vendus ({st.sold.length})</button>
          <button onClick={() => setTab("active")} className={`rounded-full px-4 py-1.5 text-sm ${tab === "active" ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>En ligne ({st.active.length})</button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {shown.map((i) => <ItemCard key={i.id} item={i} />)}
        </div>
      </div>
    </div>
  );
}
