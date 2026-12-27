import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ResaleAdvisor } from "@/components/ResaleAdvisor";

export const Route = createFileRoute("/_authenticated/suivi")({
  head: () => ({
    meta: [
      { title: "Suivi des ventes réelles — Flipook" },
      { name: "description", content: "Enregistre tes prix de vente réels et frais, compare aux estimations et calcule ta marge finale." },
      { property: "og:title", content: "Suivi des ventes réelles — Flipook" },
      { property: "og:description", content: "Marge finale par article et écart avec les estimations." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Suivi,
});

const eur = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")) || 0);

type Row = {
  id: string; title: string; category: string; platform: string | null;
  purchase_price: number; purchase_fees: number; estimated_price: number | null;
  sale_price: number | null; sale_fees: number; shipping_fees: number; sold_at: string | null;
};

const cost = (r: Row) => Number(r.purchase_price) + Number(r.purchase_fees);
const margin = (r: Row) => r.sale_price == null ? null : Number(r.sale_price) - Number(r.sale_fees) - Number(r.shipping_fees) - cost(r);
const estMargin = (r: Row) => r.estimated_price == null ? null : Number(r.estimated_price) - cost(r);

const empty = { title: "", category: "article", platform: "", purchase_price: "", purchase_fees: "", estimated_price: "", sale_price: "", sale_fees: "", shipping_fees: "" };

function Suivi() {
  const qc = useQueryClient();
  const { data: rows = [] } = useQuery({
    queryKey: ["resales"],
    queryFn: async () => ((await supabase.from("resales").select("*").order("created_at", { ascending: false })).data ?? []) as Row[],
  });
  const [f, setF] = useState(empty);
  const [err, setErr] = useState("");
  const refresh = () => qc.invalidateQueries({ queryKey: ["resales"] });

  const add = async () => {
    if (!f.title.trim()) return setErr("Donne un nom à l'article.");
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    const sale = num(f.sale_price);
    const { error } = await supabase.from("resales").insert({
      user_id: u.user.id, title: f.title.trim(), category: f.category, platform: f.platform || null,
      purchase_price: num(f.purchase_price) ?? 0, purchase_fees: num(f.purchase_fees) ?? 0,
      estimated_price: num(f.estimated_price), sale_price: sale,
      sale_fees: num(f.sale_fees) ?? 0, shipping_fees: num(f.shipping_fees) ?? 0,
      sold_at: sale != null ? new Date().toISOString().slice(0, 10) : null,
    });
    if (error) return setErr(error.message);
    setErr(""); setF(empty); refresh();
  };

  const update = async (id: string, patch: Partial<Row>) => {
    await supabase.from("resales").update(patch).eq("id", id); refresh();
  };
  const remove = async (id: string) => { await supabase.from("resales").delete().eq("id", id); refresh(); };

  const sold = rows.filter((r) => r.sale_price != null);
  const totalMargin = sold.reduce((s, r) => s + (margin(r) ?? 0), 0);
  const withEst = sold.filter((r) => r.estimated_price != null);
  const avgGap = withEst.length ? withEst.reduce((s, r) => s + (Number(r.sale_price) - Number(r.estimated_price)), 0) / withEst.length : null;
  const revenue = sold.reduce((s, r) => s + Number(r.sale_price), 0);

  const input = "rounded-lg border border-input bg-background px-3 py-2 text-sm";
  const field = (k: keyof typeof empty, label: string, ph = "0") => (
    <label className="flex flex-col gap-1 text-xs text-muted-foreground">{label}
      <input className={input} inputMode="decimal" placeholder={ph} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </label>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Suivi des ventes réelles</h1>
        <p className="text-muted-foreground">Enregistre ce que tu as vraiment vendu, avec les frais, pour connaître ta marge finale et la comparer aux estimations.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        {[["Articles vendus", String(sold.length)], ["Chiffre d'affaires", eur(revenue)], ["Marge finale totale", eur(totalMargin)],
          ["Écart moyen vs estimation", avgGap == null ? "—" : `${avgGap >= 0 ? "+" : ""}${eur(avgGap)}`]].map(([l, v]) => (
          <div key={l} className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{l}</p><p className="font-display text-2xl font-bold">{v}</p>
          </div>
        ))}
      </div>

      <ResaleAdvisor />

      <div className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="font-display text-lg font-semibold">Ajouter un article</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1 text-xs text-muted-foreground sm:col-span-2">Article
            <input className={input} placeholder="Ex. Veste Carhartt M" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">Type
            <select className={input} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
              <option value="article">Vêtement / objet</option><option value="livre">Livre</option>
            </select>
          </label>
          {field("purchase_price", "Prix d'achat")}
          {field("purchase_fees", "Frais à l'achat (port, protection)")}
          {field("estimated_price", "Prix de revente estimé", "facultatif")}
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">Plateforme de vente
            <input className={input} placeholder="Vinted, Momox…" value={f.platform} onChange={(e) => setF({ ...f, platform: e.target.value })} />
          </label>
          {field("sale_price", "Prix de vente réel", "vide si pas encore vendu")}
          {field("sale_fees", "Commission plateforme")}
          {field("shipping_fees", "Frais d'envoi à ta charge")}
        </div>
        {err && <p className="text-sm text-destructive">{err}</p>}
        <button onClick={add} className="rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Enregistrer</button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>{["Article", "Coût total", "Estimé", "Vendu", "Frais", "Marge estimée", "Marge finale", "Écart", ""].map((h) => <th key={h} className="p-3">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={9} className="p-6 text-center text-muted-foreground">Aucun article suivi pour l'instant.</td></tr>}
            {rows.map((r) => {
              const m = margin(r), em = estMargin(r);
              const gap = m != null && em != null ? m - em : null;
              return (
                <tr key={r.id} className="border-t border-border">
                  <td className="p-3"><p className="font-medium">{r.title}</p><p className="text-xs text-muted-foreground">{r.category === "livre" ? "Livre" : "Article"}{r.platform ? ` · ${r.platform}` : ""}{r.sold_at ? ` · vendu le ${new Date(r.sold_at).toLocaleDateString("fr-FR")}` : ""}</p></td>
                  <td className="p-3">{eur(cost(r))}</td>
                  <td className="p-3">{r.estimated_price == null ? "—" : eur(Number(r.estimated_price))}</td>
                  <td className="p-3">
                    <input className={`${input} w-24`} inputMode="decimal" placeholder="—" defaultValue={r.sale_price ?? ""}
                      onBlur={(e) => { const v = num(e.target.value); if (v !== r.sale_price) update(r.id, { sale_price: v, sold_at: v == null ? null : r.sold_at ?? new Date().toISOString().slice(0, 10) }); }} />
                  </td>
                  <td className="p-3">
                    <input className={`${input} w-20`} inputMode="decimal" defaultValue={Number(r.sale_fees) + Number(r.shipping_fees)}
                      onBlur={(e) => { const v = num(e.target.value) ?? 0; if (v !== Number(r.sale_fees) + Number(r.shipping_fees)) update(r.id, { sale_fees: v, shipping_fees: 0 }); }} />
                  </td>
                  <td className="p-3">{em == null ? "—" : eur(em)}</td>
                  <td className={`p-3 font-semibold ${m == null ? "" : m >= 0 ? "text-primary" : "text-destructive"}`}>{m == null ? "En stock" : eur(m)}</td>
                  <td className="p-3">{gap == null ? "—" : `${gap >= 0 ? "+" : ""}${eur(gap)}`}</td>
                  <td className="p-3"><button onClick={() => remove(r.id)} aria-label="Supprimer" className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
