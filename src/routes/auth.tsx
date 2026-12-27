import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Connexion — Flipook" },
      { name: "description", content: "Connecte-toi à Flipook pour voir les produits vendus sur Vinted." },
      { property: "og:title", content: "Connexion — Flipook" },
      { property: "og:description", content: "Connecte-toi à Flipook." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } =
      mode === "in"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin + "/ventes" } });
    setLoading(false);
    if (error) { toast.error(error.message); return; }
    if (mode === "up") { toast.success("Vérifie ta boîte mail pour confirmer ton compte."); return; }
    navigate({ to: "/ventes" });
  };

  const google = async () => {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) { toast.error("Connexion Google impossible"); return; }
    if (r.redirected) return;
    navigate({ to: "/ventes" });
  };

  return (
    <div className="grid min-h-screen place-items-center p-4">
      <div className="w-full max-w-sm rounded-3xl border border-border bg-card p-8">
        <h1 className="font-display text-3xl font-bold">{mode === "in" ? "Connexion" : "Créer un compte"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">Accède aux produits qui se vendent vraiment.</p>
        <Button variant="secondary" className="mt-6 w-full" onClick={google}>Continuer avec Google</Button>
        <div className="my-4 text-center text-xs text-muted-foreground">ou</div>
        <form onSubmit={submit} className="space-y-3">
          <Input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Input type="password" placeholder="Mot de passe" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
          <Button type="submit" className="w-full" disabled={loading}>{mode === "in" ? "Se connecter" : "S'inscrire"}</Button>
        </form>
        <button className="mt-4 w-full text-sm text-muted-foreground hover:text-foreground" onClick={() => setMode(mode === "in" ? "up" : "in")}>
          {mode === "in" ? "Pas de compte ? Inscris-toi" : "Déjà inscrit ? Connecte-toi"}
        </button>
      </div>
    </div>
  );
}
