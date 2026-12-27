import type { Item } from "@/lib/stats";

export type TItem = Item & { condition?: string | null; favourite_count?: number };

const median = (a: number[]) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};
const sellDays = (i: TItem) => (new Date(i.sold_at!).getTime() - new Date(i.first_seen_at).getTime()) / 86400000;

export type Group = { key: string; avgPrice: number; medianPrice: number; products: number; sales: number; rate: number; sellTime: number; liquidity: "Élevée" | "Moyenne" | "Faible" };

function group(items: TItem[], keyOf: (i: TItem) => string): Group[] {
  const m = new Map<string, TItem[]>();
  items.forEach((i) => { const k = keyOf(i); m.set(k, [...(m.get(k) ?? []), i]); });
  return [...m.entries()].map(([key, list]) => {
    const sold = list.filter((i) => i.status === "sold" && i.sold_at);
    const rate = sold.length / list.length;
    const st = median(sold.map(sellDays).filter((d) => d >= 0));
    return {
      key, products: list.length, sales: sold.length, rate,
      avgPrice: list.reduce((s, i) => s + Number(i.price), 0) / list.length,
      medianPrice: median(sold.map((i) => Number(i.price))),
      sellTime: st,
      liquidity: (rate >= 0.5 && st <= 10 ? "Élevée" : rate >= 0.25 ? "Moyenne" : "Faible") as Group["liquidity"],
    };
  }).sort((a, b) => b.sales - a.sales || b.products - a.products);
}

export function trackerStats(all: TItem[], days: number | null) {
  const since = days ? Date.now() - days * 86400000 : 0;
  const items = all.filter((i) => new Date(i.first_seen_at).getTime() >= since || (i.sold_at && new Date(i.sold_at).getTime() >= since));
  const sold = items.filter((i) => i.status === "sold" && i.sold_at && new Date(i.sold_at).getTime() >= since);
  const revenue = sold.reduce((s, i) => s + Number(i.price), 0);
  const span = days ?? Math.max(1, ...all.map((i) => (Date.now() - new Date(i.first_seen_at).getTime()) / 86400000));
  const published = all.filter((i) => new Date(i.first_seen_at).getTime() >= since).length;

  const byDay = (list: TItem[], field: "sold_at" | "first_seen_at", value: (i: TItem) => number) => {
    const n = Math.min(Math.ceil(span), 90), out: { date: string; v: number }[] = [];
    const m = new Map<string, number>();
    list.forEach((i) => { const d = (i[field] as string).slice(0, 10); m.set(d, (m.get(d) ?? 0) + value(i)); });
    for (let k = n - 1; k >= 0; k--) {
      const d = new Date(Date.now() - k * 86400000).toISOString().slice(0, 10);
      out.push({ date: d.slice(8, 10) + "/" + d.slice(5, 7), v: Math.round(m.get(d) ?? 0) });
    }
    return out;
  };

  return {
    items, sold, revenue,
    salesCount: sold.length,
    avgBasket: sold.length ? revenue / sold.length : 0,
    medianSold: median(sold.map((i) => Number(i.price))),
    sellTime: median(sold.map(sellDays).filter((d) => d >= 0)),
    publishedPerDay: published / Math.max(1, span),
    tracked: all.length,
    caChart: byDay(sold, "sold_at", (i) => Number(i.price)),
    pubChart: byDay(all.filter((i) => new Date(i.first_seen_at).getTime() >= since), "first_seen_at", () => 1),
    niches: group(items, (i) => [i.brand, i.category].filter(Boolean).join(" · ") || "Autre"),
    conditions: group(items, (i) => i.condition || "Non précisé"),
    brands: group(items, (i) => i.brand || "Sans marque"),
  };
}

export const days = (n: number) => (n < 1 ? `${Math.round(n * 24)} h` : `${n.toFixed(1).replace(".", ",")} j`);
export const pct = (n: number) => `${Math.round(n * 100)} %`;
