import { useState } from "react";
import { PackageSearch } from "lucide-react";
import { eur } from "@/lib/stats";

// Aide à sourcer un article vendu sur AliExpress, Temu et Shein + calcul de marge.
const clean = (t: string) => t.replace(/[^\p{L}\p{N}\s-]/gu, " ").replace(/\s+/g, " ").trim().split(" ").slice(0, 7).join(" ");

export function SourcingPanel({ title, brand, photo, salePrice }: { title: string; brand?: string | null; photo?: string | null; salePrice: number }) {
  const [open, setOpen] = useState(false);
  const [cost, setCost] = useState("");
  const [ship, setShip] = useState("");
  const q = encodeURIComponent(clean(`${title}`));
  const links = [
    ["AliExpress", `https://fr.aliexpress.com/w/wholesale-${q.replace(/%20/g, "-")}.html?SortType=total_tranpro_desc`],
    ["Temu", `https://www.temu.com/fr/search_result.html?search_key=${q}`],
    ["Shein", `https://fr.shein.com/pdsearch/${q}/`],
    ...(photo ? [["Recherche par photo (Google Lens)", `https://lens.google.com/uploadbyurl?url=${encodeURIComponent(photo)}`]] : []),
  ];
  // Frais vendeur Vinted = 0 ; on garde 1 € d'emballage par défaut
  const buy = (Number(cost.replace(",", ".")) || 0) + (Number(ship.replace(",", ".")) || 0);
  const margin = salePrice - buy - 1;
  return (
    <div onClick={(e) => e.stopPropagation()}>
      <button onClick={(e) => { e.preventDefault(); setOpen(!open); }} className="mt-2 flex items-center gap-1 rounded-lg bg-accent/20 px-2 py-1 text-xs font-medium">
        <PackageSearch className="h-3.5 w-3.5" /> Sourcer ce produit
      </button>
      {open && (
        <div className="mt-2 space-y-2 rounded-xl border border-border bg-background p-3 text-xs">
          <div className="flex flex-wrap gap-1">
            {links.map(([l, u]) => <a key={l} href={u} target="_blank" rel="noreferrer" className="rounded-lg bg-secondary px-2 py-1 hover:bg-primary hover:text-primary-foreground">{l} ↗</a>)}
          </div>
          <a href={`/sourcing?title=${encodeURIComponent(title)}&price=${salePrice}${photo ? `&photo=${encodeURIComponent(photo)}` : ""}`} className="inline-block rounded-lg bg-primary px-2 py-1 text-primary-foreground">Comparer les offres avec l'IA →</a>
          {brand && <p className="text-muted-foreground">Article de marque ({brand}) : sur ces sites tu trouveras surtout des modèles similaires sans marque.</p>}
          <div className="flex gap-2">
            <input className="w-24 rounded-lg border border-input bg-background px-2 py-1" inputMode="decimal" placeholder="Prix fournisseur" value={cost} onChange={(e) => setCost(e.target.value)} />
            <input className="w-24 rounded-lg border border-input bg-background px-2 py-1" inputMode="decimal" placeholder="Livraison" value={ship} onChange={(e) => setShip(e.target.value)} />
          </div>
          {buy > 0 && <p>Marge estimée en revendant {eur(salePrice)} : <b className={margin >= 2 ? "text-primary" : "text-destructive"}>{eur(margin)}</b> <span className="text-muted-foreground">(emballage 1 € inclus)</span></p>}
        </div>
      )}
    </div>
  );
}
