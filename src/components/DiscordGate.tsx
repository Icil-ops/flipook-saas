import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { startDiscordLink, setMarketingConsent } from "@/lib/account.functions";

export function DiscordGate({ consent }: { consent: boolean }) {
  const start = useServerFn(startDiscordLink);
  const saveConsent = useServerFn(setMarketingConsent);
  const [optIn, setOptIn] = useState(consent);
  const [err, setErr] = useState("");
  const go = async () => {
    try {
      if (optIn !== consent) await saveConsent({ data: { consent: optIn } });
      const { url } = await start({ data: { origin: window.location.origin } });
      window.location.href = url;
    } catch (e) { setErr((e as Error).message); }
  };
  return (
    <div className="grid min-h-screen place-items-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8">
        <h1 className="font-display text-2xl font-bold">Dernière étape : relie ton Discord</h1>
        <p className="mt-2 text-sm text-muted-foreground">Pour garantir un seul compte par personne, l'accès à Flipook nécessite un compte Discord. On ne lit que ton pseudo, rien d'autre.</p>
        <label className="mt-5 flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={optIn} onChange={(e) => setOptIn(e.target.checked)} />
          <span>J'accepte de recevoir par email les nouveautés et offres de Flipook et des outils partenaires (désinscription en un clic).</span>
        </label>
        {err && <p className="mt-3 text-sm text-destructive">{err}</p>}
        <button onClick={go} className="mt-6 w-full rounded-xl bg-accent px-4 py-3 font-medium text-accent-foreground">Continuer avec Discord</button>
      </div>
    </div>
  );
}
