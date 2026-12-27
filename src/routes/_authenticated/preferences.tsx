import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getConsentHistory, setMarketingConsent } from "@/lib/account.functions";

export const Route = createFileRoute("/_authenticated/preferences")({
  head: () => ({
    meta: [
      { title: "Préférences email — Flipook" },
      { name: "description", content: "Gère tes préférences marketing Flipook ou désinscris-toi en un clic." },
      { property: "og:title", content: "Préférences email — Flipook" },
      { property: "og:description", content: "Gère ou retire ton consentement aux emails marketing." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Preferences,
});

const SRC: Record<string, string> = { signup: "Inscription", preferences: "Préférences", unsubscribe: "Lien de désinscription" };

function Preferences() {
  const fetchHist = useServerFn(getConsentHistory);
  const save = useServerFn(setMarketingConsent);
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["consent"], queryFn: () => fetchHist() });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const done = useRef(false);

  const change = async (consent: boolean, source: "preferences" | "unsubscribe" = "preferences") => {
    setBusy(true); setMsg("");
    try {
      const r = await save({ data: { consent, source } });
      setMsg(consent ? "Tu es inscrit aux emails Flipook." : "Tu es désinscrit : tu ne recevras plus d'emails marketing.");
      if (!r.synced) setMsg((m) => m + " (Synchronisation avec l'outil d'emailing en attente.)");
      qc.invalidateQueries({ queryKey: ["consent"] }); qc.invalidateQueries({ queryKey: ["account-status"] });
    } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  };

  // Lien de désinscription en un clic : /preferences?unsubscribe=1
  useEffect(() => {
    if (done.current || !data) return;
    if (new URLSearchParams(window.location.search).get("unsubscribe") === "1" && data.consent) { done.current = true; change(false, "unsubscribe"); }
  }, [data]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Préférences email</h1>
        <p className="text-muted-foreground">{data?.email}</p>
      </div>
      <div className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <p className="font-medium">Emails marketing (nouveautés Flipook et outils partenaires)</p>
        <p className="text-sm">Statut actuel : <b className={data?.consent ? "text-primary" : "text-muted-foreground"}>{data?.consent ? "inscrit" : "désinscrit"}</b></p>
        <div className="flex flex-wrap gap-2">
          {data?.consent
            ? <button disabled={busy} onClick={() => change(false)} className="rounded-xl border border-destructive px-4 py-2 text-sm text-destructive disabled:opacity-60">Me désinscrire</button>
            : <button disabled={busy} onClick={() => change(true)} className="rounded-xl bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60">Recevoir les emails</button>}
        </div>
        {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
        <p className="text-xs text-muted-foreground">Les emails liés à ton compte (sécurité, connexion) restent envoyés.</p>
      </div>
      <div className="rounded-2xl border border-border bg-card p-5">
        <h2 className="mb-3 font-display text-lg font-semibold">Historique de consentement</h2>
        {!data?.events.length ? <p className="text-sm text-muted-foreground">Aucun changement enregistré.</p> : (
          <ul className="space-y-2 text-sm">
            {data.events.map((e) => (
              <li key={e.id} className="flex justify-between gap-3 border-t border-border pt-2">
                <span>{e.consent ? "✅ Accepté" : "🚫 Retiré"} · {SRC[e.source] ?? e.source}</span>
                <span className="text-muted-foreground">{new Date(e.created_at).toLocaleString("fr-FR")} {e.brevo_synced ? "· synchronisé" : "· non synchronisé"}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
