import { createFileRoute, Link } from "@tanstack/react-router";

const ERR: Record<string, string> = {
  deja: "Ce compte Discord est déjà relié à un autre compte Flipook. Un Discord = un seul compte.",
  refus: "Autorisation Discord annulée.",
  expire: "Le lien a expiré, recommence.",
  discord: "Discord n'a pas répondu, réessaie.",
  config: "La connexion Discord n'est pas encore configurée.",
};

export const Route = createFileRoute("/discord")({
  validateSearch: (s: Record<string, unknown>) => ({ ok: s["ok"] ? String(s["ok"]) : undefined, error: s["error"] ? String(s["error"]) : undefined }),
  head: () => ({
    meta: [
      { title: "Liaison Discord — Flipook" },
      { name: "description", content: "Résultat de la liaison de ton compte Discord à Flipook." },
      { property: "og:title", content: "Liaison Discord — Flipook" },
      { property: "og:description", content: "Relie ton compte Discord à Flipook." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DiscordResult,
});

function DiscordResult() {
  const { ok, error } = Route.useSearch();
  return (
    <div className="grid min-h-screen place-items-center p-4">
      <div className="w-full max-w-sm rounded-3xl border border-border bg-card p-8 text-center">
        <h1 className="font-display text-2xl font-bold">{ok ? "Discord relié ✓" : "Liaison impossible"}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{ok ? "Ton compte est vérifié, tu as accès à Flipook." : ERR[error ?? ""] ?? "Une erreur est survenue."}</p>
        <Link to="/ventes" className="mt-6 inline-block rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">{ok ? "Accéder à Flipook" : "Réessayer"}</Link>
      </div>
    </div>
  );
}
