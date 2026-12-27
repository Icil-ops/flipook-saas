import { useState } from "react";
import { Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type Analysis = {
  target_buy_price: number; max_buy_price: number; expected_sale_price: number; expected_fees: number;
  estimation_bias_pct: number; confidence: string; insights: string[]; advice: string; sample: number;
};
const eur = (n: number) => Number(n).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

export function ResaleAdvisor() {
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [platform, setPlatform] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [a, setA] = useState<Analysis | null>(null);
  const input = "rounded-lg border border-input bg-background px-3 py-2 text-sm";

  const run = async () => {
    if (title.trim().length < 2) return setErr("Décris l'article.");
    setLoading(true); setErr(""); setA(null);
    const { data } = await supabase.auth.getSession();
    const res = await fetch("/api/public/analyze-resales", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` },
      body: JSON.stringify({ item: { title, details: details || undefined, platform: platform || undefined } }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    setLoading(false);
    if (!res?.ok || !body?.ok) return setErr(body?.error ?? "Analyse impossible.");
    setA(body.analysis);
  };

  return (
    <div className="space-y-3 rounded-2xl border border-accent/40 bg-card p-5">
      <h2 className="flex items-center gap-2 font-display text-lg font-semibold"><Sparkles className="h-5 w-5 text-accent" /> Prix d'achat cible (IA)</h2>
      <p className="text-sm text-muted-foreground">L'IA compare tes estimations à tes marges réelles et te dit jusqu'à combien acheter ce nouvel article.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <input className={`${input} sm:col-span-2`} placeholder="Ex. Sweat Nike vintage L" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input className={input} placeholder="Revente sur… (Vinted)" value={platform} onChange={(e) => setPlatform(e.target.value)} />
        <textarea className={`${input} sm:col-span-3`} rows={2} placeholder="État, marque, taille, prix demandé…" value={details} onChange={(e) => setDetails(e.target.value)} />
      </div>
      {err && <p className="text-sm text-destructive">{err}</p>}
      <button disabled={loading} onClick={run} className="rounded-xl bg-accent px-4 py-2 text-sm font-medium text-accent-foreground disabled:opacity-60">
        {loading ? "Analyse en cours…" : "Analyser"}
      </button>
      {a && (
        <div className="space-y-3 pt-2">
          <div className="grid gap-3 sm:grid-cols-4">
            {[["Prix d'achat cible", eur(a.target_buy_price)], ["Maximum à payer", eur(a.max_buy_price)], ["Revente attendue", eur(a.expected_sale_price)], ["Frais attendus", eur(a.expected_fees)]].map(([l, v]) => (
              <div key={l} className="rounded-xl bg-secondary p-3"><p className="text-xs text-muted-foreground">{l}</p><p className="font-display text-xl font-bold">{v}</p></div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Basé sur {a.sample} vente(s) réelle(s) · confiance {a.confidence} · tes estimations sont en moyenne {a.estimation_bias_pct >= 0 ? "+" : ""}{Math.round(a.estimation_bias_pct)} % vs la réalité
          </p>
          {a.insights.length > 0 && <ul className="list-disc space-y-1 pl-5 text-sm">{a.insights.map((t, i) => <li key={i}>{t}</li>)}</ul>}
          {a.advice && <p className="rounded-xl border border-primary/40 p-3 text-sm">{a.advice}</p>}
        </div>
      )}
    </div>
  );
}
