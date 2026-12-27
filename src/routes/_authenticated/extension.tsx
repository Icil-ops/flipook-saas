import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/extension")({
  head: () => ({
    meta: [
      { title: "Extension Chrome — Flipook" },
      { name: "description", content: "Installe l'extension Flipook pour suivre les ventes des vendeurs Vinted." },
      { property: "og:title", content: "Extension Chrome — Flipook" },
      { property: "og:description", content: "Suis les ventes des vendeurs Vinted." },
    ],
  }),
  component: Ext,
});

function Ext() {
  const download = () =>
    fetch("/flipook-extension.zip")
      .then((r) => { if (!r.ok) throw new Error("Téléchargement impossible"); return r.blob(); })
      .then((b) => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "flipook-extension.zip"; a.click(); })
      .catch((e) => alert(e.message));
  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-bold">Extension Chrome</h1>
      <p className="mt-1 text-muted-foreground">Sur chaque profil Vinted, elle affiche les stats du vendeur et envoie ses annonces à Flipook pour détecter les ventes.</p>
      <Button size="lg" className="mt-6" onClick={download}>Télécharger l'extension</Button>
      <ol className="mt-8 list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
        <li>Dézippe le fichier téléchargé.</li>
        <li>Ouvre <code className="text-foreground">chrome://extensions</code> dans Chrome.</li>
        <li>Active le <b className="text-foreground">Mode développeur</b> (en haut à droite).</li>
        <li>Clique sur <b className="text-foreground">Charger l'extension non empaquetée</b> et choisis le dossier.</li>
        <li>Clique sur l'icône Flipook, connecte-toi avec ton email et ton mot de passe Flipook.</li>
        <li>Ouvre un profil Vinted : le panneau Flipook apparaît à droite.</li>
      </ol>
      <p className="mt-6 text-xs text-muted-foreground">Plus tu repasses sur un profil, plus les ventes détectées sont précises : une annonce qui disparaît entre deux passages est comptée comme vendue.</p>
    </div>
  );
}
