import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { eur } from "@/lib/stats";
import { IsbnScanner } from "@/components/IsbnScanner";
import { buyCost, buyFees, compareLink, maxBuyPrice, MIN_MARGIN, rankOutlets, SOURCES, toIsbn13, type Source } from "@/lib/books";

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
  const [source, setSource] = useState<Source>("Brocante / main propre");
  const [price, setPrice] = useState("");
  const [ship, setShip] = useState("0");
  const [extraFee, setExtraFee] = useState("");
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [estimated, setEstimated] = useState<Record<string, boolean>>({});
  const [scan, setScan] = useState(false);
  const run = useRef(0);

  const { data: history = [] } = useQuery({
    queryKey: ["books"],
    queryFn: async () => (await supabase.from("book_checks").select("*").order("created_at", { ascending: false }).limit(100)).data ?? [],
  });

  const clean = toIsbn13(isbn) ?? "";

  const lookup = async (raw = isbn) => {
    const code = toIsbn13(raw);
    if (!code) { toast.error("ISBN invalide : vérifie les 13 chiffres du code-barres"); return; }
    const id = ++run.current; // un nouveau livre annule les réponses du précédent
    setIsbn(code); setTitle(""); setBook(null); setPrices({}); setEstimated({});
    const b = await fetchBook(code);
    if (id !== run.current) return;
    setBook(b);
    if (b) {
      setTitle(b.title);
      if (b.retail) {
        const est = (b.retail * 0.35).toFixed(2);
        setPrices({ Vinted: est, Leboncoin: est, Amazon: (b.retail * 0.5).toFixed(2) });
        setEstimated({ Vinted: true, Leboncoin: true, Amazon: true });
      }
    } else toast.message("Livre introuvable, saisis le titre à la main.");
    const live = await askExtension(code, b?.title ?? "");
    if (id !== run.current) return;
    const real = Object.entries({ Momox: live?.Momox, Vinted: live?.Vinted }).filter((x): x is [string, number] => !!x[1]);
    if (real.length) {
      setPrices((p) => ({ ...p, ...Object.fromEntries(real.map(([k, v]) => [k, String(v)])) }));
      setEstimated((e) => ({ ...e, ...Object.fromEntries(real.map(([k]) => [k, false])) }));
      toast.success(`Prix trouvés : ${real.map(([k, v]) => `${k} ${eur(v)}`).join(", ")}`);
    } else if (live === null) toast.message("Sans l'extension Flipook sur ordinateur, ouvre les sites et saisis leurs prix.");
  };

  const changeSource = (s: Source) => { setSource(s); setShip(String(SOURCES[s].ship)); };

  const p = Number(price) || 0;
  const buy = { source, price: p, ship: Number(ship) || 0, extraFee: Number(extraFee) || 0 };
  const fees = buyFees(buy);
  const cost = p ? buyCost(buy) : 0;

  const rows = rankOutlets(prices, estimated).map((r) => ({ ...r, margin: r.received == null ? null : r.received - cost }));
  const best = rows[0]?.received != null ? rows[0] : undefined;
  const max = best ? maxBuyPrice(best.received!, buy) : null;
  const verdict = !best ? null : best.estimated ? "verifier" : max === 0 || (p > 0 && best.margin! < MIN_MARGIN) ? "laisse" : "achete";
  const ok = verdict === "achete";

  const save = async () => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user || !clean) return;
    const { error } = await supabase.from("book_checks").insert({
      user_id: u.user.id, isbn: clean, title, buyback_price: best?.received ?? 0, purchase_price: cost, platform: best ? `${source} → ${best.name}` : source,
    });
    if (error) { toast.error(error.message); return; }
    toast.success("Enregistré");
    setIsbn(""); setTitle(""); setPrice(""); setPrices({}); setEstimated({}); setBook(null);
    qc.invalidateQueries({ queryKey: ["books"] });
  };

  const totalMargin = history.reduce((s, h) => s + Number(h.buyback_price) - Number(h.purchase_price), 0);

  return (
    <div className="max-w-5xl">
      <h1 className="text-3xl font-bold">Livres</h1>
      <p className="mt-1 text-muted-foreground">Scanne le code-barres : Flipook classe les sites de revente et te dit combien payer au maximum.</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-4 rounded-3xl border border-border bg-card p-6">
          <div className="flex gap-2">
            <Input placeholder="ISBN (code-barres)" value={isbn} onChange={(e) => setIsbn(e.target.value)} onKeyDown={(e) => e.key === "Enter" && lookup()} />
            <Button variant="secondary" onClick={() => lookup()}>Chercher</Button>
          </div>
          {scan ? <IsbnScanner onClose={() => setScan(false)} onIsbn={(i) => { setScan(false); void lookup(i); }} /> : <Button className="w-full" onClick={() => setScan(true)}>Scanner le code-barres</Button>}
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
          <div className={`rounded-3xl border p-6 text-center ${ok ? "border-primary border-2 bg-card" : "border-border bg-card"}`}>
            <p className={`font-bold ${ok ? "text-primary" : verdict === "laisse" ? "text-destructive" : "text-muted-foreground"}`}>
              {verdict === "achete" ? "Achète" : verdict === "laisse" ? "Laisse-le" : verdict === "verifier" ? "À vérifier : prix estimé" : "Scanne un livre ou saisis un prix de revente"}
            </p>
            <p className="font-display text-5xl font-bold">{max == null ? "—" : eur(max)}</p>
            <p className="mt-1 text-sm text-muted-foreground">prix d'achat maximum, pour gagner au moins {eur(MIN_MARGIN)}</p>
            {best && <p className="mt-3 text-sm">Meilleur site : <b>{best.name}</b>, {eur(best.received!)} pour toi{p > 0 && <>, soit <b>{eur(best.margin!)}</b> de marge</>}</p>}
          </div>

          <div className="rounded-3xl border border-border bg-card p-4">
            <p className="mb-2 text-sm font-semibold">2. Revente — prix constaté par plateforme</p>
            <div className="space-y-2">
              {rows.map((r) => (
                <div key={r.name} className={`grid grid-cols-[1fr_90px_80px] items-center gap-2 rounded-xl p-2 text-sm ${best?.name === r.name ? "ring-1 ring-primary" : ""}`}>
                  <div>
                    <a href={!r.direct || clean ? r.link(clean) : undefined} target="_blank" rel="noreferrer" className="font-medium underline-offset-2 hover:underline">{r.name} ↗</a>
                    <span className="ml-2 text-xs text-muted-foreground">{r.kind}{r.estimated ? ", estimé" : ""}</span>
                    <p className="text-xs text-muted-foreground">{r.info}</p>
                  </div>
                  <Input type="number" step="0.01" placeholder="Prix €" value={prices[r.name] ?? ""} aria-label={`Prix sur ${r.name}`} onChange={(e) => { setPrices({ ...prices, [r.name]: e.target.value }); setEstimated({ ...estimated, [r.name]: false }); }} />
                  <span className={`text-right font-bold ${r.margin == null ? "text-muted-foreground" : r.margin >= MIN_MARGIN ? "text-primary" : "text-destructive"}`}>
                    {r.margin == null ? "—" : eur(r.margin)}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Un prix « estimé » vient du prix neuf : ouvre le site, puis corrige-le avec le vrai prix.</p>
            {clean && <a href={compareLink(clean)} target="_blank" rel="noreferrer" className="mt-3 block rounded-xl border border-border p-3 text-center text-sm font-semibold hover:bg-accent">Voir les prix d'une trentaine de sites sur Chasse aux Livres ↗</a>}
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
