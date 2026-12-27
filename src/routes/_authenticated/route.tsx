import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { BookOpen, Flame, Wallet, Radar, TrendingUp, Puzzle, Star, Users, LogOut, Sun, Moon, PackageSearch, Mail } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Shield } from "lucide-react";
import { getAccountStatus } from "@/lib/account.functions";
import { DiscordGate } from "@/components/DiscordGate";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
  },
  component: AppShell,
});

const nav = [
  { to: "/ventes", label: "Produits vendus", icon: Flame },
  { to: "/trackers", label: "Trackers", icon: Radar },
  { to: "/tendances", label: "Tendances", icon: TrendingUp },
  { to: "/vendeurs", label: "Vendeurs", icon: Users },
  { to: "/favoris", label: "Favoris", icon: Star },
  { to: "/sourcing", label: "Sourcing IA", icon: PackageSearch },
  { to: "/livres", label: "Livres", icon: BookOpen },
  { to: "/suivi", label: "Mes ventes", icon: Wallet },
  { to: "/extension", label: "Extension", icon: Puzzle },
  { to: "/preferences", label: "Emails", icon: Mail },
] as const;

function AppShell() {
  const navigate = useNavigate();
  const [light, setLight] = useState(() => !document.documentElement.classList.contains("dark"));
  const toggleTheme = () => {
    const next = !light;
    setLight(next);
    document.documentElement.classList.toggle("dark", !next);
    try { localStorage.setItem("flipook-theme", next ? "light" : "dark"); } catch {}
  };
  const fetchStatus = useServerFn(getAccountStatus);
  const { data: status } = useQuery({ queryKey: ["account-status"], queryFn: () => fetchStatus() });
  if (status?.discordRequired && !status.discordLinked) return <DiscordGate consent={status.consent} />;
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex shrink-0 flex-row gap-1 overflow-x-auto border-b border-border bg-sidebar p-3 md:w-60 md:flex-col md:border-b-0 md:border-r">
        <Link to="/" className="mb-0 mr-3 flex items-center gap-2 px-2 py-2 md:mb-6 md:mr-0">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary font-display font-bold text-primary-foreground">F</span>
          <span className="font-display text-lg font-bold">Flipook</span>
        </Link>
        {nav.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
            activeProps={{ className: "!bg-accent !text-accent-foreground font-medium" }}
          >
            <Icon className="h-4 w-4" /> {label}
          </Link>
        ))}
        {status?.isAdmin && (
          <Link to="/admin" className="flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground" activeProps={{ className: "!bg-accent !text-accent-foreground font-medium" }}>
            <Shield className="h-4 w-4" /> Inscrits
          </Link>
        )}
        <button
          onClick={toggleTheme}
          className="flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
        >
          {light ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />} {light ? "Thème sombre" : "Thème clair"}
        </button>
        <button
          onClick={async () => { await supabase.auth.signOut(); navigate({ to: "/" }); }}
          className="flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2 text-sm text-muted-foreground hover:text-foreground md:mt-auto"
        >
          <LogOut className="h-4 w-4" /> Déconnexion
        </button>
      </aside>
      <main className="flex-1 p-4 md:p-8">
        <Outlet />
      </main>
    </div>
  );
}

