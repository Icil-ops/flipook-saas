import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { Pause, Play, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { eur } from "@/lib/stats";
import { trackerStats, days, pct, type Group, type TItem } from "@/lib/tracker-stats";
import { runTrackersViaExtension } from "@/lib/extension-bridge";
import { SourcingPanel } from "@/components/SourcingPanel";

export const Route = createFileRoute("/_authenticated/trackers/$id")({
  head: () => ({
    meta: [
      { title: "Statistiques du tracker — Flipook" },
      { name: "description", content: "CA, ventes, vitesse de vente, niches et flux des ventes d'un tracker Vinted." },
      { property: "og:title", content: "Statistiques du tracker — Flipook" },
      { property: "og:description", content: "Volumes, vitesse de vente et modèles qui performent." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TrackerPage,
});

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold">{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

function Chart({ title, data, money }: { title: string; data: { date: string; v: number }[]; money?: boolean }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="mb-2 font-display font-semibold">{title}</p>
      <div className="h-40">
        <ResponsiveContainer>
          <AreaChart data={data}>
            <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" />
            <Tooltip formatter={(v: number) => (money ? eur(v) : v)} contentStyle={{ background: "var(--card)", border: "1px solid var(--border)" }} />
            <Area dataKey="v" stroke="var(--primary)" fill="var(--primary)" fillOpacity={0.2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function GroupTable({ title, rows, label }: { title: string; rows: Group[]; label: string }) {
  const tone = (l: string) => (l === "Élevée" ? "bg-primary/15 text-primary" : l === "Moyenne" ? "bg-accent/20" : "bg-secondary text-muted-foreground");
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <p className="p-4 pb-2 font-display font-semibold">{title}</p>
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-muted-foreground">
          <tr>{[label, "Prix moyen", "Prix médian vendu", "Produits", "% vendus", "Ventes", "Temps de vente", "Liquidité"].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={8} className="px-4 py-6 text-center text-muted-foreground">Pas encore de données.</td></tr>}
          {rows.slice(0, 25).map((g) => (
            <tr key={g.key} className="border-t border-border">
              <td className="px-4 py-2 font-medium">{g.key}</td>
              <td className="px-4 py-2">{eur(g.avgPrice)}</td>
              <td className="px-4 py-2">{g.sales ? eur(g.medianPrice) : "—"}</td>
              <td className="px-4 py-2">{g.products}</td>
              <td className="px-4 py-2">{pct(g.rate)}</td>
              <td className="px-4 py-2">{g.sales}</td>
              <td className="px-4 py-2">{g.sales ? days(g.sellTime) : "—"}</td>
              <td className="px-4 py-2"><span className={`rounded-full px-2 py-0.5 text-xs ${tone(g.liquidity)}`}>{g.liquidity}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TrackerPage() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [period, setPeriod] = useState<number | null>(30);
  const [tab, setTab] = useState<"overview" | "niches" | "feed">("overview");
  const [msg, setMsg] = useState("");

  const { data } = useQuery({
    queryKey: ["tracker", id],
    queryFn: async () => {
      const { data: t } = await supabase.from("trackers").select("*").eq("id", id).maybeSingle();
      if (!t) return null;
      let items: TItem[] = [];
      if (t.kind === "profiles") {
        if (t.seller_ids.length) items = ((await supabase.from("vinted_items").select("*").in("seller_id", t.seller_ids).limit(5000)).data ?? []) as TItem[];
      } else {
        const rows = (await supabase.from("tracker_items").select("vinted_items(*)").eq("tracker_id", id).limit(5000)).data ?? [];
        items = rows.map((r) => r.vinted_items as unknown as TItem).filter(Boolean);
      }
      return { t, items };
    },
  });
  const s = useMemo(() => trackerStats(data?.items ?? [], period), [data, period]);
  if (data === null) return <p className="text-muted-foreground">Tracker introuvable.</p>;
  if (!data) return <p className="text-muted-foreground">Chargement…</p>;
  const t = data.t;

  const refresh = () => qc.invalidateQueries({ queryKey: ["tracker", id] });
  const run = async () => {
    setMsg("Collecte en cours via l'extension…");
    const r = await runTrackersViaExtension(id);
    setMsg(r.ok ? "Tracker mis à jour." : r.error ?? "Échec.");
    refresh();
  };
  const toggle = async () => { await supabase.from("trackers").update({ active: !t.active }).eq("id", id); refresh(); };
  const remove = async () => {
    if (!confirm("Supprimer ce tracker ? Les ventes restent dans la base commune.")) return;
    await supabase.from("trackers").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["trackers"] });
    navigate({ to: "/trackers" });
  };

  const sold = [...s.sold].sort((a, b) => (b.sold_at ?? "").localeCompare(a.sold_at ?? ""));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-border bg-card p-5">
        <div>
          <h1 className="font-display text-3xl font-bold">{t.name}</h1>
          <p className="text-sm text-muted-foreground">{t.kind === "search" ? `Recherche « ${t.query} »` : `${t.seller_ids.length} compte(s) suivi(s)`} · {t.last_run_at ? `mis à jour le ${new Date(t.last_run_at).toLocaleString("fr-FR")}` : "jamais lancé"}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={run} className="flex items-center gap-2 rounded-xl bg-primary px-3 py-2 text-sm text-primary-foreground"><Play className="h-4 w-4" /> Lancer</button>
          <button onClick={toggle} className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm"><Pause className="h-4 w-4" /> {t.active ? "Pause" : "Réactiver"}</button>
          <button onClick={remove} aria-label="Supprimer" className="rounded-xl border border-border px-3 py-2 text-sm hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
        </div>
      </div>
      {msg && <p className="rounded-xl bg-secondary p-3 text-sm">{msg}</p>}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 rounded-xl bg-secondary p-1">
          {([["overview", "Vue d'ensemble"], ["niches", "Niches & états"], ["feed", `Flux des ventes (${s.salesCount})`]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-3 py-1.5 text-sm ${tab === k ? "bg-card font-medium" : "text-muted-foreground"}`}>{l}</button>
          ))}
        </div>
        <div className="flex gap-1">
          {([[7, "7 j"], [14, "14 j"], [30, "30 j"], [null, "Tout"]] as const).map(([d, l]) => (
            <button key={l} onClick={() => setPeriod(d)} className={`rounded-full px-3 py-1 text-xs ${period === d ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>{l}</button>
          ))}
        </div>
      </div>

      {tab === "overview" && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="CA total" value={eur(s.revenue)} />
            <Stat label="Ventes" value={String(s.salesCount)} />
            <Stat label="Panier moyen" value={eur(s.avgBasket)} />
            <Stat label="Prix médian vendu" value={eur(s.medianSold)} />
            <Stat label="Vitesse de vente" value={s.salesCount ? days(s.sellTime) : "—"} sub="temps médian pour vendre" />
            <Stat label="Publications / jour" value={s.publishedPerDay.toFixed(1).replace(".", ",")} />
            <Stat label="Articles trackés" value={String(s.tracked)} />
            <Stat label="Taux de vente" value={s.items.length ? pct(s.salesCount / s.items.length) : "—"} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Chart title="Évolution du CA" data={s.caChart} money />
            <Chart title="Publications" data={s.pubChart} />
          </div>
          <GroupTable title="Modèles & états qui performent" rows={s.conditions} label="État" />
        </>
      )}

      {tab === "niches" && (
        <>
          <GroupTable title="Niches (marque · catégorie)" rows={s.niches} label="Niche" />
          <GroupTable title="Marques" rows={s.brands} label="Marque" />
        </>
      )}

      {tab === "feed" && (
        <div className="grid gap-3 sm:grid-cols-2">
          {sold.length === 0 && <p className="text-muted-foreground">Aucune vente détectée sur la période. Les ventes apparaissent après quelques passages de l'extension.</p>}
          {sold.slice(0, 200).map((i) => {
            const d = (new Date(i.sold_at!).getTime() - new Date(i.first_seen_at).getTime()) / 86400000;
            return (
              <div key={i.id} className="flex gap-3 rounded-2xl border border-border bg-card p-3 hover:border-primary/60">
                {i.photo_url && <img src={i.photo_url} alt={i.title} loading="lazy" className="h-24 w-20 shrink-0 rounded-xl object-cover" />}
                <div className="min-w-0 flex-1">
                  <a href={i.url ?? undefined} target="_blank" rel="noreferrer" className="block truncate font-medium hover:underline">{i.title}</a>
                  <p className="text-xs text-muted-foreground">{[i.brand, i.condition, i.size].filter(Boolean).join(" · ")}</p>
                  <p className="mt-1 font-display text-xl font-bold">{eur(Number(i.price))}</p>
                  <p className="text-xs text-muted-foreground">Vendu le {new Date(i.sold_at!).toLocaleDateString("fr-FR")} · <span className="text-primary">vendu en {days(Math.max(0, d))}</span>{i.favourite_count ? ` · ♥ ${i.favourite_count}` : ""}</p>
                  <SourcingPanel title={i.title} brand={i.brand} photo={i.photo_url} salePrice={Number(i.price)} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
