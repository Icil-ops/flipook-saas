import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { eur } from "@/lib/stats";

export const Route = createFileRoute("/_authenticated/livres")({
  head: () => ({
    meta: [
      { title: "Rentabilité livres — Flipook" },
      { name: "description", content: "Calcule le coût réel d'achat d'un livre et ton gain net sur chaque plateforme de revente." },
      { property: "og:title", content: "Rentabilité livres — Flipook" },
      { property: "og:description", content: "Coût d'achat livraison incluse et gain net par plateforme." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Livres,
});

const MIN_MARGIN = 2; // marge minimale en € pour dire « rentable »

// Frais d'achat (côté acheteur) — valeurs moyennes 2026, modifiables
const SOURCES = {
  Vinted: { fee: (p: number) => 0.7 + p * 0.05, ship: 2.99, note: "Protection acheteur 0,70 € + 5 %" },
  Leboncoin: { fee: (p: number) => Math.max(0.99, p * 0.04 + 0.99), ship: 3.49, note: "Frais de service ≈ 0,99 € + 4 %" },
  "Brocante / main propre": { fee: () => 0, ship: 0, note: "Aucun frais" },
  Autre: { fee: () => 0, ship: 0, note: "Saisis les frais à la main" },
} as const;
type Source = keyof typeof SOURCES;

// Plateformes de revente : gain net = prix − frais vendeur − envoi à ta charge
const OUTLETS = [
  { name: "Momox", kind: "rachat", net: (p: number) => p, link: (i: string) => `https://www.momox.fr/offer/${i}`, info: "Rachat immédiat, envoi gratuit" },
  { name: "Recyclivre", kind: "rachat", net: (p: number) => p, link: (i: string) => `https://www.recyclivre.com/rachat?isbn=${i}`, info: "Rachat, envoi gratuit" },
  { name: "Gibert", kind: "rachat", net: (p: number) => p, link: (i: string) => `https://www.gibert.com/rachat?q=${i}`, info: "Rachat en magasin / ligne" },
  { name: "Vinted", kind: "vente", net: (p: number) => p, link: (i: string) => `https://www.vinted.fr/catalog?search_text=${i}`, info: "0 frais vendeur, envoi payé par l'acheteur" },
  { name: "Leboncoin", kind: "vente", net: (p: number) => p, link: (i: string) => `https://www.leboncoin.fr/recherche?text=${i}`, info: "0 frais vendeur, envoi payé par l'acheteur" },
  { name: "Amazon", kind: "vente", net: (p: number) => p * 0.85 - 1.01 - 3.5, link: (i: string) => `https://www.amazon.fr/s?k=${i}`, info: "15 % + 1,01 € + envoi ≈ 3,50 €" },
  { name: "Rakuten", kind: "vente", net: (p: number) => p * 0.88 - 0.5 - 3.5 + 2.99, link: (i: string) => `https://fr.shopping.rakuten.com/search/${i}`, info: "≈ 12 % + 0,50 €, forfait port reversé" },
] as const;

type Book = { title: string; authors?: string; cover?: string; retail?: number };

type Live = { Momox?: number; Vinted?: number; vintedCount?: number };
// Demande les prix réels à l'extension Flipook (null si absente)
function askExtension(isbn: string, title: string): Promise<Live | null> {
  return new Promise((resolve) => {
    const id = Math.random().toString(36).slice(2);
    const t = setTimeout(() => { window.removeEventListener("message", on); resolve(null); }, 15000);
    function on(e: MessageEvent) {
      if (e.source !== window || e.data?.flipook !== "bookPricesResult" || e.data.id !== id) return;
      clearTimeout(t); window.removeEventListener("message", on);
      resolve(e.data.ok ? e.data.prices ?? {} : {});
    }
    window.addEventListener("message", on);
    window.postMessage({ flipook: "bookPrices", isbn, title, id }, "*");
  });
}

async function fetchBook(isbn: string): Promise<Book | null> {
  const g = await fetch(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}`).then((r) => r.json()).catch(() => null);
  const v = g?.items?.[0];
  if (v) {
    return {
      title: v.volumeInfo?.title ?? "",
      authors: v.volumeInfo?.authors?.join(", "),
      cover: v.volumeInfo?.imageLinks?.thumbnail?.replace("http:", "https:"),
      retail: v.saleInfo?.listPrice?.amount ?? v.saleInfo?.retailPrice?.amount,
    };
  }
  const o = await fetch(`https://openlibrary.org/isbn/${isbn}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  return o ? { title: o.title ?? "", cover: `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg` } : null;
}

function Livres() {
  const qc = useQueryClient();
  const [isbn, setIsbn] = useState("");
  const [book, setBook] = useState<Book | null>(null);
  const [title, setTitle] = useState("");
  const [source, setSource] = useState<Source>("Vinted");
  const [price, setPrice] = useState("");
  const [ship, setShip] = useState(String(SOURCES.Vinted.ship));
  const [extraFee, setExtraFee] = useState("");
  const [prices, setPrices] = useState<Record<string, string>>({});

  const { data: history = [] } = useQuery({
    queryKey: ["books"],
    queryFn: async () => (await supabase.from("book_checks").select("*").order("created_at", { ascending: false }).limit(100)).data ?? [],
  });

  const clean = isbn.replace(/[^0-9X]/gi, "");

  const lookup = async () => {
    if (clean.length < 10) { toast.error("ISBN invalide"); return; }
    const b = await fetchBook(clean);
    setBook(b);
    if (b) {
      setTitle(b.title);
      // Estimation automatique du prix d'occasion : ~35 % du neuf pour Vinted/LBC
      if (b.retail) {
        const est = (b.retail * 0.35).toFixed(2);
        setPrices((p) => ({ Vinted: est, Leboncoin: est, Amazon: (b.retail! * 0.5).toFixed(2), Rakuten: (b.retail! * 0.45).toFixed(2), ...p }));
      }
    } else toast.message("Livre introuvable, saisis le titre à la main.");
    const live = await askExtension(clean, b?.title ?? title);
    if (live && (live.Momox || live.Vinted)) {
      setPrices((p) => ({ ...p, ...(live.Momox ? { Momox: String(live.Momox) } : {}), ...(live.Vinted ? { Vinted: String(live.Vinted) } : {}) }));
      toast.success(`Prix réels récupérés${live.Momox ? ` · Momox ${live.Momox} €` : ""}${live.Vinted ? ` · Vinted médiane ${live.Vinted} € (${live.vintedCount} annonces)` : ""}`);
    } else if (live === null) toast.message("Installe l'extension Flipook (v1.2) pour récupérer les prix Momox et Vinted automatiquement.");
  };

  const changeSource = (s: Source) => { setSource(s); setShip(String(SOURCES[s].ship)); };

  const p = Number(price) || 0;
  const fees = source === "Autre" ? Number(extraFee) || 0 : SOURCES[source].fee(p);
  const cost = p ? p + fees + (Number(ship) || 0) : 0;

  const rows = OUTLETS.map((o) => {
    const v = Number(prices[o.name]);
    const net = v ? o.net(v) : null;
    return { ...o, net, margin: net != null ? net - cost : null };
  });
  const best = rows.filter((r) => r.margin != null).sort((a, b) => b.margin! - a.margin!)[0];
  const ok = best && best.margin! >= MIN_MARGIN;

  const save = async () => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user || !clean) return;
    const { error } = await supabase.from("book_checks").insert({
      user_id: u.user.id, isbn: clean, title, buyback_price: best?.net ?? 0, purchase_price: cost, platform: best ? `${source} → ${best.name}` : source,
    });
    if (error) { toast.error(error.message); return; }
    toast.success("Enregistré");
    setIsbn(""); setTitle(""); setPrice(""); setPrices({}); setBook(null);
    qc.invalidateQueries({ queryKey: ["books"] });
  };

  const totalMargin = history.reduce((s, h) => s + Number(h.buyback_price) - Number(h.purchase_price), 0);

  return (
    <div className="max-w-5xl">
      <h1 className="text-3xl font-bold">Livres</h1>
      <p className="mt-1 text-muted-foreground">Scanne l'ISBN, indique où et combien tu l'achètes : Flipook calcule le coût réel (frais + livraison) et ton gain net sur chaque plateforme.</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-4 rounded-3xl border border-border bg-card p-6">
          <div className="flex gap-2">
            <Input placeholder="ISBN (code-barres)" value={isbn} onChange={(e) => setIsbn(e.target.value)} onKeyDown={(e) => e.key === "Enter" && lookup()} />
            <Button variant="secondary" onClick={lookup}>Chercher</Button>
          </div>
          {book && (
            <div className="flex gap-3">
              {book.cover && <img src={book.cover} alt={book.title} className="h-24 w-16 rounded object-cover" />}
              <div className="text-sm"><p className="font-semibold">{book.title}</p><p className="text-muted-foreground">{book.authors}</p>{book.retail && <p className="text-muted-foreground">Prix neuf : {eur(book.retail)}</p>}</div>
            </div>
          )}
          <Input placeholder="Titre" value={title} onChange={(e) => setTitle(e.target.value)} />

          <p className="pt-2 text-sm font-semibold">1. Achat</p>
          <select value={source} onChange={(e) => changeSource(e.target.value as Source)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
            {Object.keys(SOURCES).map((x) => <option key={x}>{x}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-muted-foreground">Prix de l'annonce (€)<Input type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
            <label className="text-xs text-muted-foreground">Livraison (€)<Input type="number" step="0.01" value={ship} onChange={(e) => setShip(e.target.value)} /></label>
          </div>
          {source === "Autre" && <Input type="number" step="0.01" placeholder="Autres frais (€)" value={extraFee} onChange={(e) => setExtraFee(e.target.value)} />}
          <div className="rounded-2xl bg-muted p-3 text-sm">
            <div className="flex justify-between"><span>Frais acheteur</span><span>{eur(fees)}</span></div>
            <p className="text-xs text-muted-foreground">{SOURCES[source].note}</p>
            <div className="mt-1 flex justify-between font-bold"><span>Coût réel</span><span>{eur(cost)}</span></div>
          </div>
        </div>

        <div className="space-y-4">
          <div className={`rounded-3xl border p-6 text-center ${ok ? "border-primary bg-accent" : "border-border bg-card"}`}>
            <p className="text-sm text-muted-foreground">Meilleure option {best ? `: ${best.name}` : ""}</p>
            <p className="font-display text-5xl font-bold">{best ? eur(best.margin!) : "—"}</p>
            <p className={`mt-2 font-bold ${ok ? "text-primary" : "text-destructive"}`}>
              {best && p ? (ok ? "Rentable ✓ — achète" : "Pas rentable — passe ton tour") : "Remplis le prix d'achat et au moins une offre"}
            </p>
          </div>

          <div className="rounded-3xl border border-border bg-card p-4">
            <p className="mb-2 text-sm font-semibold">2. Revente — prix constaté par plateforme</p>
            <div className="space-y-2">
              {rows.map((r) => (
                <div key={r.name} className={`grid grid-cols-[1fr_90px_80px] items-center gap-2 rounded-xl p-2 text-sm ${best?.name === r.name ? "bg-accent" : ""}`}>
                  <div>
                    <a href={clean ? r.link(clean) : undefined} target="_blank" rel="noreferrer" className="font-medium underline-offset-2 hover:underline">{r.name} ↗</a>
                    <span className="ml-2 text-xs text-muted-foreground">{r.kind}</span>
                    <p className="text-xs text-muted-foreground">{r.info}</p>
                  </div>
                  <Input type="number" step="0.01" placeholder="Prix €" value={prices[r.name] ?? ""} onChange={(e) => setPrices({ ...prices, [r.name]: e.target.value })} />
                  <span className={`text-right font-bold ${r.margin == null ? "text-muted-foreground" : r.margin >= MIN_MARGIN ? "text-primary" : "text-destructive"}`}>
                    {r.margin == null ? "—" : eur(r.margin)}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Les prix Vinted/LBC/Amazon sont pré-estimés depuis le prix neuf quand il est connu. Clique sur une plateforme pour vérifier l'offre réelle.</p>
          </div>
          <Button className="w-full" onClick={save} disabled={!clean}>Enregistrer cette vérification</Button>
        </div>
      </div>

      <div className="mt-10 flex items-end justify-between">
        <h2 className="text-xl font-bold">Historique</h2>
        <p className="text-sm text-muted-foreground">{history.length} livres · marge potentielle {eur(totalMargin)}</p>
      </div>
      <div className="mt-3 overflow-hidden rounded-2xl border border-border">
        {history.map((h) => {
          const m = Number(h.buyback_price) - Number(h.purchase_price);
          return (
            <div key={h.id} className="flex items-center justify-between border-b border-border p-3 text-sm last:border-0">
              <div><p className="font-medium">{h.title || h.isbn}</p><p className="text-xs text-muted-foreground">{h.isbn} · {h.platform} · coût {eur(Number(h.purchase_price))}</p></div>
              <span className={m >= MIN_MARGIN ? "text-primary" : "text-destructive"}>{eur(m)}</span>
            </div>
          );
        })}
        {!history.length && <p className="p-4 text-sm text-muted-foreground">Aucun livre vérifié.</p>}
      </div>
    </div>
  );
}
