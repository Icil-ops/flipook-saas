import { eur, type Item } from "@/lib/stats";

export function ItemCard({ item, locked = false }: { item: Item; locked?: boolean }) {
  const sold = item.status === "sold";
  return (
    <a
      href={locked ? undefined : item.url ?? undefined}
      target="_blank"
      rel="noreferrer"
      className="group block overflow-hidden rounded-2xl border border-border bg-card transition hover:border-primary/60"
    >
      <div className="relative aspect-[4/5] overflow-hidden bg-muted">
        {item.photo_url && (
          <img
            src={item.photo_url}
            alt={item.title}
            loading="lazy"
            className={`h-full w-full object-cover transition group-hover:scale-105 ${locked ? "blur-xl" : ""}`}
          />
        )}
        <span
          className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-xs font-bold ${
            sold ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"
          }`}
        >
          {sold ? "Vendu" : "En ligne"}
        </span>
      </div>
      <div className="p-3">
        <p className={`truncate text-sm font-medium ${locked ? "blur-sm select-none" : ""}`}>{item.title}</p>
        <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
          <span className="truncate">{item.brand}</span>
          <span className="font-display text-base font-bold text-foreground">{eur(Number(item.price))}</span>
        </div>
      </div>
    </a>
  );
}
