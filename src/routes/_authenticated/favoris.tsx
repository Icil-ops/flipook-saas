import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SellerRow } from "./vendeurs.index";

export const Route = createFileRoute("/_authenticated/favoris")({
  head: () => ({
    meta: [
      { title: "Vendeurs favoris — Flipook" },
      { name: "description", content: "Les vendeurs Vinted que tu suis." },
      { property: "og:title", content: "Vendeurs favoris — Flipook" },
      { property: "og:description", content: "Les vendeurs Vinted que tu suis." },
    ],
  }),
  component: Favoris,
});

function Favoris() {
  const { data = [] } = useQuery({
    queryKey: ["favs"],
    queryFn: async () =>
      ((await supabase.from("favorites").select("vinted_sellers(*)").order("created_at", { ascending: false })).data ?? [])
        .map((f) => f.vinted_sellers)
        .filter((s): s is NonNullable<typeof s> => !!s),
  });
  return (
    <div className="max-w-3xl">
      <h1 className="text-3xl font-bold">Favoris</h1>
      <p className="mt-1 text-muted-foreground">Ajoute un vendeur avec l'étoile sur sa page.</p>
      <div className="mt-6 space-y-3">
        {data.map((s) => <SellerRow key={s.id} s={s} />)}
        {!data.length && <p className="text-muted-foreground">Aucun favori pour l'instant.</p>}
      </div>
    </div>
  );
}
