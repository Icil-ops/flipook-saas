import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createResponsesCall } from "@/lib/ai/responses";

const Body = z.object({
  item: z.object({ title: z.string().min(2).max(300), details: z.string().max(1500).optional(), platform: z.string().max(80).optional() }),
});

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });

function parseJsonLoose(text: string) {
  const s = text.indexOf("{"), e = text.lastIndexOf("}");
  if (s === -1 || e <= s) return null;
  try { return JSON.parse(text.slice(s, e + 1)); } catch { return null; }
}

export const Route = createFileRoute("/api/public/analyze-resales")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = request.headers.get("authorization")?.replace("Bearer ", "");
        if (!token) return json({ error: "Non connecté" }, 401);
        const url = process.env["SUPABASE_URL"]!, pk = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
        const anon = createClient(url, pk, { auth: { persistSession: false } });
        const { data: u } = await anon.auth.getUser(token);
        if (!u.user) return json({ error: "Session invalide" }, 401);
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return json({ error: "Données invalides" }, 400);
        const key = process.env["LOVABLE_API_KEY"];
        if (!key) return json({ error: "IA indisponible" }, 503);

        // Read the caller's own history with RLS applied.
        const userDb = createClient(url, pk, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
        const { data: rows } = await userDb.from("resales").select("*").not("sale_price", "is", null).order("created_at", { ascending: false }).limit(80);
        const hist = (rows ?? []).map((r) => {
          const cost = Number(r.purchase_price) + Number(r.purchase_fees);
          const final = Number(r.sale_price) - Number(r.sale_fees) - Number(r.shipping_fees) - cost;
          const est = r.estimated_price == null ? "?" : (Number(r.estimated_price) - cost).toFixed(2);
          return `${r.title} | ${r.category} | ${r.platform ?? "?"} | coût ${cost.toFixed(2)} | estimé ${r.estimated_price ?? "?"} | vendu ${r.sale_price} | frais ${(Number(r.sale_fees) + Number(r.shipping_fees)).toFixed(2)} | marge estimée ${est} | marge finale ${final.toFixed(2)}`;
        });
        const { item } = parsed.data;

        const system = "Tu es un analyste de la revente seconde main (Vinted, Leboncoin, livres). À partir de l'historique réel du revendeur, analyse les écarts entre ses estimations et ses marges finales (biais d'estimation, frais sous-estimés, plateformes plus rentables), puis recommande un prix d'achat cible maximum pour l'article proposé afin de garantir au moins 2 € de marge nette. Réponds UNIQUEMENT en JSON : {\"target_buy_price\": number, \"max_buy_price\": number, \"expected_sale_price\": number, \"expected_fees\": number, \"estimation_bias_pct\": number, \"confidence\": \"faible\"|\"moyenne\"|\"élevée\", \"insights\": string[], \"advice\": string}. Prix en euros, textes en français.";
        const user = [
          hist.length ? `Historique (${hist.length} ventes) :\n${hist.join("\n")}` : "Aucune vente réelle enregistrée : base-toi sur le marché et mets une confiance faible.",
          `Article à acheter : ${item.title}${item.platform ? ` (revente prévue sur ${item.platform})` : ""}\n${item.details ?? ""}`,
        ].join("\n\n");

        const { result } = createResponsesCall(request, { baseURL: "https://ai.gateway.lovable.dev", apiKey: key, model: "openai/gpt-6-astra" }, [{ role: "user", content: user }], system);
        let text = "";
        try { text = await result.text; } catch (e) {
          const status = (e as { statusCode?: number })?.statusCode;
          if (status === 402) return json({ error: "Crédits IA épuisés — recharge dans les paramètres." }, 402);
          if (status === 429) return json({ error: "Trop de demandes, réessaie dans un instant." }, 429);
          return json({ error: "Analyse impossible pour le moment." }, status && status >= 400 ? status : 502);
        }
        const raw = parseJsonLoose(text);
        if (!raw || typeof raw.target_buy_price !== "number") return json({ error: "Analyse impossible, réessaie." }, 502);
        return json({ ok: true, analysis: { ...raw, insights: Array.isArray(raw.insights) ? raw.insights.slice(0, 6) : [], sample: hist.length } });
      },
    },
  },
});
