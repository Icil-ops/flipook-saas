import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Puzzle, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Flipook — Les produits qui se vendent sur Vinted" },
      { name: "description", content: "Vois ce qui se vend sur Vinted, analyse le CA de n'importe quel vendeur et vérifie la rentabilité de tes livres." },
      { property: "og:title", content: "Flipook — Les produits qui se vendent sur Vinted" },
      { property: "og:description", content: "Produits vendus, stats vendeurs et rentabilité des livres." },
    ],
  }),
  component: Landing,
});

const seeds = Array.from({ length: 12 }, (_, i) => i + 1);

function Landing() {
  return (
    <div className="min-h-screen overflow-hidden">
      <header className="mx-auto flex max-w-6xl items-center justify-between p-5">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary font-display font-bold text-primary-foreground">F</span>
          <span className="font-display text-xl font-bold">Flipook</span>
        </div>
        <Button asChild variant="secondary"><Link to="/auth">Connexion</Link></Button>
      </header>

      <section className="mx-auto max-w-6xl px-5 pb-16 pt-10 text-center md:pt-20">
        <p className="mx-auto inline-block rounded-full border border-primary/40 bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">
          Pour les revendeurs Vinted
        </p>
        <h1 className="mx-auto mt-6 max-w-4xl font-display text-5xl font-bold leading-[1.05] md:text-7xl">
          Arrête de deviner. <span className="text-primary">Copie ce qui se vend déjà.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
          Flipook suit les vendeurs Vinted, détecte chaque vente et te montre le chiffre d'affaires, les prix et les produits qui partent le plus vite.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg"><Link to="/auth">Voir les produits vendus <ArrowRight className="ml-1 h-4 w-4" /></Link></Button>
        </div>
      </section>

      <section className="relative mx-auto max-w-6xl px-5">
        <div className="grid grid-cols-3 gap-3 md:grid-cols-6">
          {seeds.map((s) => (
            <div key={s} className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-muted">
              <img src={`https://picsum.photos/seed/flipook${s}/300/380`} alt="" className="h-full w-full object-cover blur-[6px]" loading="lazy" />
              <span className="absolute left-2 top-2 rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">Vendu</span>
            </div>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-background" />
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-5 py-20 md:grid-cols-3">
        {[
          { icon: TrendingUp, t: "Stats de n'importe quel vendeur", d: "CA estimé, nombre de ventes, prix moyen, marques et catégories qui marchent." },
          { icon: Puzzle, t: "Extension Chrome", d: "Ouvre un profil Vinted : Flipook enregistre ses annonces et repère celles qui sont vendues." },
          { icon: BookOpen, t: "Module livres", d: "Scanne un ISBN, compare le prix de rachat et le prix d'achat : rentable ou pas, en 2 secondes." },
        ].map(({ icon: Icon, t, d }) => (
          <div key={t} className="rounded-3xl border border-border bg-card p-6">
            <Icon className="h-6 w-6 text-primary" />
            <h3 className="mt-4 text-xl font-bold">{t}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{d}</p>
          </div>
        ))}
      </section>

      <footer className="border-t border-border py-8 text-center text-sm text-muted-foreground">© 2026 Flipook</footer>
    </div>
  );
}
