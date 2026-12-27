export type Item = {
  id: number;
  seller_id: number;
  title: string;
  brand: string | null;
  category: string | null;
  size: string | null;
  price: number;
  photo_url: string | null;
  url: string | null;
  status: string;
  first_seen_at: string;
  last_seen_at: string;
  sold_at: string | null;
};

export const eur = (n: number) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(n || 0);

export function sellerStats(items: Item[], days: number | null) {
  const since = days ? Date.now() - days * 86400000 : 0;
  const sold = items.filter((i) => i.status === "sold" && i.sold_at && new Date(i.sold_at).getTime() >= since);
  const active = items.filter((i) => i.status === "active");
  const revenue = sold.reduce((s, i) => s + Number(i.price), 0);
  const delays = sold
    .map((i) => (new Date(i.sold_at!).getTime() - new Date(i.first_seen_at).getTime()) / 86400000)
    .filter((d) => d >= 0);
  const count = (key: "brand" | "category") => {
    const m = new Map<string, { n: number; ca: number }>();
    sold.forEach((i) => {
      const k = i[key] || "—";
      const v = m.get(k) ?? { n: 0, ca: 0 };
      v.n++; v.ca += Number(i.price);
      m.set(k, v);
    });
    return [...m.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 5);
  };
  const perDay = new Map<string, number>();
  sold.forEach((i) => {
    const d = i.sold_at!.slice(0, 10);
    perDay.set(d, (perDay.get(d) ?? 0) + Number(i.price));
  });
  const chart = [...perDay.entries()].sort().map(([date, ca]) => ({ date: date.slice(5), ca: Math.round(ca) }));
  const span = days ?? Math.max(1, ...sold.map((i) => (Date.now() - new Date(i.sold_at!).getTime()) / 86400000));
  return {
    sold, active, revenue,
    salesCount: sold.length,
    avgPrice: sold.length ? revenue / sold.length : 0,
    perDay: sold.length / Math.max(1, span),
    avgDelay: delays.length ? delays.reduce((a, b) => a + b, 0) / delays.length : 0,
    topBrands: count("brand"),
    topCategories: count("category"),
    chart,
  };
}
