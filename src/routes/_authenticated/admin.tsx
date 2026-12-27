import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Download } from "lucide-react";
import { listSubscribers } from "@/lib/account.functions";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Inscrits — Admin Flipook" },
      { name: "description", content: "Liste des inscrits Flipook et export pour le mailing." },
      { property: "og:title", content: "Inscrits — Admin Flipook" },
      { property: "og:description", content: "Liste des inscrits et export CSV." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Admin,
});

function Admin() {
  const fetchSubs = useServerFn(listSubscribers);
  const { data = [], error } = useQuery({ queryKey: ["subscribers"], queryFn: () => fetchSubs() });
  if (error) return <p className="text-destructive">{(error as Error).message}</p>;
  const optIn = data.filter((d) => d.marketing_consent);

  const exportCsv = (onlyOptIn: boolean) => {
    const rows = (onlyOptIn ? optIn : data).map((d) => [d.email, d.plan, d.discord_username ?? "", d.marketing_consent ? "oui" : "non", d.created_at.slice(0, 10)]);
    const csv = [["email", "plan", "discord", "opt_in", "inscrit_le"], ...rows].map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `flipook-inscrits${onlyOptIn ? "-optin" : ""}.csv`;
    a.click();
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Inscrits</h1>
          <p className="text-muted-foreground">{data.length} inscrits · {optIn.length} acceptent les emails marketing. Tous sont envoyés automatiquement dans ta liste Brevo « Flipook - inscrits ».</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => exportCsv(true)} className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm text-primary-foreground"><Download className="h-4 w-4" /> Export opt-in</button>
          <button onClick={() => exportCsv(false)} className="flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm"><Download className="h-4 w-4" /> Tout exporter</button>
        </div>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground"><tr>{["Email", "Plan", "Discord", "Emails marketing", "Brevo", "Inscrit le"].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}</tr></thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.id} className="border-t border-border">
                <td className="px-4 py-2">{d.email}</td>
                <td className="px-4 py-2">{d.plan}</td>
                <td className="px-4 py-2">{d.discord_username ?? "—"}</td>
                <td className="px-4 py-2">{d.marketing_consent ? "Oui" : "Non"}</td>
                <td className="px-4 py-2">{d.brevo_synced_at ? "✓" : "—"}</td>
                <td className="px-4 py-2">{new Date(d.created_at).toLocaleDateString("fr-FR")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
