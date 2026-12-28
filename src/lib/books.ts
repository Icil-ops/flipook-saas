/** Règles de calcul du module Livres : frais, plateformes de revente, prix d'achat maximum. Aucune dépendance. */

export const MIN_MARGIN = 2; // marge minimale en € pour conseiller l'achat

/** Frais payés à l'achat = fixed + rate × prix. Valeurs moyennes, à revoir de temps en temps. */
export const SOURCES = {
  "Brocante / main propre": { fixed: 0, rate: 0, ship: 0, note: "Aucun frais" },
  Vinted: { fixed: 0.7, rate: 0.05, ship: 2.99, note: "Protection acheteur 0,70 € + 5 %" },
  Leboncoin: { fixed: 0.99, rate: 0.04, ship: 3.49, note: "Frais de service ≈ 0,99 € + 4 %" },
  Autre: { fixed: 0, rate: 0, ship: 0, note: "Saisis les frais à la main" },
} as const;
export type Source = keyof typeof SOURCES;

export type Outlet = {
  name: string;
  /** rachat = prix ferme et immédiat ; vente = tu publies une annonce et tu attends un acheteur */
  kind: "rachat" | "vente";
  /** Ce qu'il te reste pour un prix affiché */
  net: (price: number) => number;
  link: (isbn: string) => string;
  /** Vrai si le lien ouvre directement le livre ; sinon il faut coller l'ISBN sur le site */
  direct: boolean;
  info: string;
};

const all = (p: number) => p;
export const OUTLETS: Outlet[] = [
  {
    name: "Momox",
    kind: "rachat",
    net: all,
    direct: true,
    link: (i) => `https://www.momox.fr/offer/${i}`,
    info: "Prix ferme, envoi gratuit",
  },
  {
    name: "Recyclivre",
    kind: "rachat",
    net: all,
    direct: false,
    link: () => "https://www.recyclivre.com/",
    info: "Prix ferme après scan",
  },
  {
    name: "Bouquinerie du Sart",
    kind: "rachat",
    net: all,
    direct: false,
    link: () => "https://www.bouquineriedusart.com/vendre-ses-livres.html",
    info: "Prix ferme après saisie de l'ISBN",
  },
  {
    name: "Gibert",
    kind: "rachat",
    net: all,
    direct: false,
    link: () => "https://www.gibert.com/je-vends",
    info: "Dépôt gratuit en magasin, frais déduits en point relais",
  },
  {
    name: "La Bourse aux Livres",
    kind: "rachat",
    net: all,
    direct: false,
    link: () => "https://labourseauxlivres.fr/pages/vendre-ses-livres",
    info: "Dépôt-vente : payé quand le livre est vendu",
  },
  {
    name: "Vinted",
    kind: "vente",
    net: all,
    direct: true,
    link: (i) => `https://www.vinted.fr/catalog?search_text=${i}`,
    info: "0 frais vendeur, envoi payé par l'acheteur",
  },
  {
    name: "Leboncoin",
    kind: "vente",
    net: all,
    direct: true,
    link: (i) => `https://www.leboncoin.fr/recherche?text=${i}`,
    info: "0 frais vendeur, envoi payé par l'acheteur",
  },
  {
    name: "eBay",
    kind: "vente",
    net: all,
    direct: true,
    link: (i) => `https://www.ebay.fr/sch/i.html?_nkw=${i}&LH_Sold=1&LH_Complete=1`,
    info: "Prix réellement vendus. 0 commission pour un particulier, commission en compte pro",
  },
  {
    name: "Book Village",
    kind: "vente",
    net: all,
    direct: false,
    link: () => "https://bookvillage.app/",
    info: "Entre particuliers, frais à vérifier sur le site",
  },
  {
    name: "Amazon",
    kind: "vente",
    net: (p) => p * 0.85 - 1.01 - 3.5,
    direct: true,
    link: (i) => `https://www.amazon.fr/s?k=${i}`,
    info: "≈ 15 % + 1,01 € + envoi ≈ 3,50 €",
  },
];

/** Comparateur à ouvrir à la main : ses conditions interdisent la lecture automatique de ses prix. */
export const compareLink = (isbn: string) => `https://www.chasse-aux-livres.fr/prix/${isbn}`;

/** Nettoie un code scanné ou tapé et rend un ISBN-13 valide, ou null. */
export function toIsbn13(raw: string): string | null {
  const c = raw.toUpperCase().replace(/[^0-9X]/g, "");
  if (/^97[89]\d{10}$/.test(c)) return check13(c.slice(0, 12)) === c[12] ? c : null;
  if (!/^\d{9}[\dX]$/.test(c)) return null;
  const sum = [...c].reduce((s, d, i) => s + (d === "X" ? 10 : Number(d)) * (10 - i), 0);
  if (sum % 11) return null;
  const base = `978${c.slice(0, 9)}`;
  return base + check13(base);
}
function check13(first12: string) {
  const s = [...first12].reduce((t, d, i) => t + Number(d) * (i % 2 ? 3 : 1), 0);
  return String((10 - (s % 10)) % 10);
}

export type Buy = { source: Source; price: number; ship: number; extraFee: number };
export const buyFees = (b: Buy) =>
  b.source === "Autre"
    ? b.extraFee
    : b.price
      ? SOURCES[b.source].fixed + b.price * SOURCES[b.source].rate
      : 0;
export const buyCost = (b: Buy) => b.price + buyFees(b) + b.ship;

/** Prix d'annonce à ne pas dépasser pour garder la marge minimale. 0 = n'achète pas. */
export function maxBuyPrice(net: number, b: Omit<Buy, "price">, minMargin = MIN_MARGIN): number {
  const s = SOURCES[b.source];
  const fixed = b.source === "Autre" ? b.extraFee : s.fixed;
  const max = (net - minMargin - b.ship - fixed) / (1 + s.rate);
  return max > 0 ? Math.floor(max * 100 + 1e-6) / 100 : 0;
}

export type Row = Outlet & { price: number | null; received: number | null; estimated: boolean };
/** Classe les plateformes : prix vérifiés d'abord, puis du plus rentable au moins rentable. */
export function rankOutlets(
  prices: Record<string, string>,
  estimated: Record<string, boolean>,
): Row[] {
  return OUTLETS.map((o) => {
    const p = Number(String(prices[o.name] ?? "").replace(",", "."));
    const ok = p > 0;
    return {
      ...o,
      price: ok ? p : null,
      received: ok ? o.net(p) : null,
      estimated: ok && !!estimated[o.name],
    };
  }).sort((a, b) => {
    if ((a.received == null) !== (b.received == null)) return a.received == null ? 1 : -1;
    if (a.received == null) return 0;
    if (a.estimated !== b.estimated) return a.estimated ? 1 : -1;
    return b.received! - a.received;
  });
}
