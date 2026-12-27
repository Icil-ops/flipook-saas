import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Download, Plus, Sparkles, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { eur } from "@/lib/stats";
import { getExtensionOffers, type ImportedOffer } from "@/lib/extension-bridge";

export const Route = createFileRoute("/_authenticated/sourcing")({
  head: () => ({
    meta: [
      { title: "Sourcing IA — Flipook" },
      { name: "description", content: "Compare les offres AliExpress, Temu et Shein à ton article et classe-les par marge." },
      { property: "og:title", content: "Sourcing IA — Flipook" },
      { property: "og:description", content: "Vérifie les correspondances fournisseurs et classe-les par marge potentielle." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Sourcing,
});

type Row = { title: string; url: string; price: string; shipping: string; photo: string };
type Ranked = { title: string; url: string; photo?: string; price: number; shipping: number; cost: number; margin: number; match_score: number; verdict: string; reason: string };
const empty: Row = { title: "", url: "", price: "", shipping: "", photo: "" };
const num = (s: string) => Number(String(s).replace(",", ".")) || 0;
const input = "rounded-lg border border-input bg-background px-3 py-2 text-sm";

function Sourcing() {
  const [desc, setDesc] = useState("");
  const [photo, setPhoto] = useState("");
  const [sale, setSale] = useState("");
  const [fees, setFees] = useState("1");
  const [rows, setRows] = useState<Row[]>([{ ...empty }]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [out, setOut] = useState<{ ranked: Ranked[]; summary: string } | null>(null);

  // Préremplissage depuis le panneau « Sourcer » (?title=&photo=&price=)
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("title")) setDesc(p.get("title")!);
    if (p.get("photo")) setPhoto(p.get("photo")!);
    if (p.get("price")) setSale(p.get("price")!);
  }, []);

  const toRow = (o: ImportedOffer): Row => ({ title: o.title, url: o.url, price: String(o.price ?? ""), shipping: String(o.shipping ?? 0), photo: o.photo ?? "" });
  const importExt = async () => {
    setMsg("");
    const r = await getExtensionOffers();
    if (!r.ok) return setMsg(r.error ?? "Import impossible");
    if (!r.offers?.length) return setMsg("Aucune offre importée : clique « → Flipook » sur une annonce AliExpress ou Temu.");
    setRows((cur) => [...cur.filter((x) => x.url), ...r.offers!.map(toRow)].slice(0, 12));
    setMsg(`${r.offers.length} offre(s) importée(s).`);
  };
  const set = (i: number, k: keyof Row, v: string) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  const run = async () => {
    const offers = rows.filter((r) => r.url && r.price).map((r) => ({ title: r.title, url: r.url, price: num(r.price), shipping: num(r.shipping), photo: r.photo || undefined }));
    if (!offers.length) return setMsg("Ajoute au moins une offre avec lien et prix.");
    if (!num(sale)) return setMsg("Indique ton prix de revente.");
    setLoading(true); setMsg(""); setOut(null);
    const { data } = await supabase.auth.getSession();
    const res = await fetch("/api/public/match-offers", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` },
      body: JSON.stringify({ item: { description: desc, photo: photo || undefined, salePrice: num(sale), fees: num(fees) }, offers }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    setLoading(false);
    if (!res?.ok || !body?.ok) return setMsg(body?.error ?? "Analyse impossible.");
    setOut(body);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Sourcing IA</h1>
        <p className="text-muted-foreground">Donne la photo ou la description de l'article, ajoute les offres fournisseurs : l'IA vérifie que c'est le même produit et classe les offres par marge.</p>
      </div>
      <div className="grid gap-3 rounded-2xl border border-border bg-card p-5 sm:grid-cols-4">
        <textarea className={`${input} sm:col-span-4`} rows={2} placeholder="Description de l'article (marque, matière, couleur…)" value={desc} onChange={(e) => setDesc(e.target.value)} />
        <input className={`${input} sm:col-span-2`} placeholder="Lien de la photo (optionnel)" value={photo} onChange={(e) => setPhoto(e.target.value)} />
        <input className={input} inputMode="decimal" placeholder="Prix de revente €" value={sale} onChange={(e) => setSale(e.target.value)} />
        <input className={input} inputMode="decimal" placeholder="Frais (emballage…) €" value={fees} onChange={(e) => setFees(e.target.value)} />
      </div>

      <div className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold">Offres fournisseurs</h2>
          <div className="flex gap-2">
            <button onClick={importExt} className="flex items-center gap-1 rounded-xl border border-border px-3 py-2 text-sm"><Download className="h-4 w-4" /> Importer depuis l'extension</button>
            <button onClick={() => setRows((r) => [...r, { ...empty }].slice(0, 12))} className="flex items-center gap-1 rounded-xl border border-border px-3 py-2 text-sm"><Plus className="h-4 w-4" /> Ajouter</button>
          </div>
        </div>
        {rows.map((r, i) => (
          <div key={i} className="grid items-center gap-2 sm:grid-cols-[56px_2fr_2fr_1fr_1fr_auto]">
            {r.photo ? <img src={r.photo} alt="" className="h-14 w-14 rounded-lg object-cover" /> : <div className="h-14 w-14 rounded-lg bg-secondary" />}
            <input className={input} placeholder="Titre" value={r.title} onChange={(e) => set(i, "title", e.target.value)} />
            <input className={input} placeholder="Lien AliExpress / Temu" value={r.url} onChange={(e) => set(i, "url", e.target.value)} />
            <input className={input} inputMode="decimal" placeholder="Prix €" value={r.price} onChange={(e) => set(i, "price", e.target.value)} />
            <input className={input} inputMode="decimal" placeholder="Livraison €" value={r.shipping} onChange={(e) => set(i, "shipping", e.target.value)} />
            <button aria-label="Retirer" onClick={() => setRows((x) => x.filter((_, j) => j !== i))} className="p-2 text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
        {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
        <button disabled={loading} onClick={run} className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60">
          <Sparkles className="h-4 w-4" /> {loading ? "Vérification en cours…" : "Vérifier et classer"}
        </button>
      </div>

      {out && (
        <div className="space-y-3">
          {out.summary && <p className="rounded-xl border border-accent/40 p-3 text-sm">{out.summary}</p>}
          {out.ranked.map((o, i) => (
            <a key={o.url + i} href={o.url} target="_blank" rel="noreferrer" className="flex gap-3 rounded-2xl border border-border bg-card p-4 hover:border-primary">
              {o.photo && <img src={o.photo} alt="" className="h-16 w-16 rounded-lg object-cover" />}
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">#{i + 1} · {o.title || o.url}</p>
                <p className="text-xs text-muted-foreground">{eur(o.price)} + {eur(o.shipping)} livraison · correspondance {o.match_score}/100 ({o.verdict})</p>
                <p className="text-sm">{o.reason}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">Marge</p>
                <p className={`font-display text-xl font-bold ${o.margin >= 2 ? "text-primary" : "text-destructive"}`}>{eur(o.margin)}</p>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
