import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createResponsesCall } from "@/lib/ai/responses";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

const Body = z.object({
  seller_id: z.number().int().positive(),
  description: z.string().min(3).max(2000),
  price: z.number().min(0).max(100000).nullish(),
});

const EstimateSchema = z.object({
  verdict: z.enum(["faible", "moyen", "bon", "excellent"]),
  demand: z.string(),
  price_low: z.number(),
  price_best: z.number(),
  price_high: z.number(),
  days_to_sell: z.number(),
  reasoning: z.string(),
  tips: z.array(z.string()),
});

function parseJsonLoose(text: string) {
  const s = text.indexOf("{");
  const e = text.lastIndexOf("}");
  if (s === -1 || e <= s) return null;
  try { return JSON.parse(text.slice(s, e + 1)); } catch { return null; }
}

function normalize(raw: unknown) {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const verdicts = ["faible", "moyen", "bon", "excellent"];
  const num = (v: unknown, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
  const low = Math.max(0, num(r["price_low"]));
  const high = Math.max(low, Math.max(0, num(r["price_high"], low)));
  const best = Math.min(high, Math.max(low, Math.max(0, num(r["price_best"], (low + high) / 2))));
  const verdict = String(r["verdict"] ?? "");
  return {
    verdict: verdicts.includes(verdict) ? verdict : "moyen",
    demand: String(r["demand"] ?? "").slice(0, 300),
    price_low: low, price_best: best, price_high: high,
    days_to_sell: Math.min(Math.max(1, Math.round(num(r["days_to_sell"], 14))), 365),
    reasoning: String(r["reasoning"] ?? "").slice(0, 600),
    tips: Array.isArray(r["tips"]) ? (r["tips"] as unknown[]).map((t) => String(t).slice(0, 200)).slice(0, 5) : [],
  };
}

export const Route = createFileRoute("/api/public/estimate")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { headers: cors }),
      POST: async ({ request }) => {
        const token = request.headers.get("authorization")?.replace("Bearer ", "");
        if (!token) return json({ error: "Non connecté" }, 401);
        const anon = createClient(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, { auth: { persistSession: false } });
        const { data: u } = await anon.auth.getUser(token);
        if (!u.user) return json({ error: "Session invalide" }, 401);

        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return json({ error: "Données invalides" }, 400);
        const { seller_id, description, price } = parsed.data;

        const key = process.env["LOVABLE_API_KEY"];
        if (!key) return json({ error: "IA indisponible" }, 503);

        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
        const [{ data: seller }, { data: items }] = await Promise.all([
          db.from("vinted_sellers").select("username,country,feedback_count,rating").eq("id", seller_id).maybeSingle(),
          db.from("vinted_items").select("title,brand,category,size,price,status,sold_at").eq("seller_id", seller_id).limit(60),
        ]);
        if (!seller) return json({ error: "Vendeur inconnu" }, 404);

        const sold = (items ?? []).filter((i) => i.status === "sold");
        const active = (items ?? []).filter((i) => i.status === "active");
        const context = [
          `Vendeur observé : ${seller.username} (${seller.country ?? "?"}, ${seller.feedback_count} avis, note ${seller.rating ?? "?"}/5).`,
          `${sold.length} ventes suivies, ${active.length} annonces actives.`,
          sold.length
            ? `Ventes suivies (titre | marque | catégorie | taille | prix €) :\n${sold.slice(0, 40).map((i) => [i.title, i.brand, i.category, i.size, i.price].filter(Boolean).join(" | ")).join("\n")}`
            : "Aucune vente suivie pour ce vendeur : base-toi sur ta connaissance du marché et indique-le dans le raisonnement.",
        ].join("\n\n");

        const system =
          "Tu es un expert de la revente sur Vinted (mode, streetwear, sneakers, livres). Un revendeur décrit un article qu'il envisage d'acheter puis de revendre. En t'appuyant sur l'historique de ventes suivies du vendeur et sur ta connaissance du marché français de la seconde main, estime son potentiel de revente : verdict global, fourchette de prix de revente réaliste, demande, délai estimé pour vendre, et conseils concrets. Réponds uniquement en JSON valide respectant le schéma, en français, avec des prix en euros.";

        const user = [
          context,
          `Article décrit par le revendeur :\n${description}`,
          price != null ? `Prix d'achat envisagé : ${price} €` : "",
        ].filter(Boolean).join("\n\n");

        const { result } = createResponsesCall(
          request,
          { baseURL: "https://ai.gateway.lovable.dev", apiKey: key, model: "openai/gpt-6-astra" },
          [{ role: "user", content: user }],
          system,
          undefined,
        );

        let raw: unknown = null;
        try { raw = parseJsonLoose(await result.text); } catch { raw = null; }
        const est = normalize(raw);
        if (!est) return json({ error: "Estimation impossible, réessaie" }, 502);
        return json({ ok: true, estimate: est });
      },
    },
  },
});
