import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { ModelMessage } from "ai";
import { createResponsesCall } from "@/lib/ai/responses";

const Offer = z.object({
  title: z.string().max(400).default(""),
  url: z.string().url().max(1000),
  price: z.number().min(0).max(100000),
  shipping: z.number().min(0).max(10000).default(0),
  photo: z.string().url().max(1000).optional(),
});
const Body = z.object({
  item: z.object({ description: z.string().max(1500).default(""), photo: z.string().url().max(1000).optional(), salePrice: z.number().min(0).max(100000), fees: z.number().min(0).max(10000).default(1) }),
  offers: z.array(Offer).min(1).max(12),
});

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
function parseJsonLoose(text: string) {
  const s = text.indexOf("{"), e = text.lastIndexOf("}");
  if (s === -1 || e <= s) return null;
  try { return JSON.parse(text.slice(s, e + 1)); } catch { return null; }
}

export const Route = createFileRoute("/api/public/match-offers")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = request.headers.get("authorization")?.replace("Bearer ", "");
        if (!token) return json({ error: "Non connecté" }, 401);
        const anon = createClient(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, { auth: { persistSession: false } });
        const { data: u } = await anon.auth.getUser(token);
        if (!u.user) return json({ error: "Session invalide" }, 401);
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return json({ error: "Données invalides" }, 400);
        const { item, offers } = parsed.data;
        if (!item.description.trim() && !item.photo) return json({ error: "Ajoute une photo ou une description de l'article." }, 400);
        const key = process.env["LOVABLE_API_KEY"];
        if (!key) return json({ error: "IA indisponible" }, 503);

        const content: Exclude<ModelMessage, { role: "system" | "assistant" | "tool" }>["content"] = [];
        const parts = content as Array<{ type: "text"; text: string } | { type: "image"; image: URL }>;
        parts.push({ type: "text", text: `Article de référence (revendu ${item.salePrice} €) : ${item.description || "(voir photo)"}` });
        if (item.photo) parts.push({ type: "image", image: new URL(item.photo) });
        offers.forEach((o, i) => {
          parts.push({ type: "text", text: `Offre ${i}: ${o.title || "(sans titre)"} — ${o.price} € + ${o.shipping} € livraison — ${o.url}` });
          if (o.photo) parts.push({ type: "image", image: new URL(o.photo) });
        });
        const system = "Tu vérifies si des offres fournisseurs (AliExpress, Temu, Shein…) correspondent au même produit que l'article de référence (forme, matière, couleur, détails, qualité). Réponds UNIQUEMENT en JSON : {\"matches\":[{\"index\":number,\"match_score\":number (0-100),\"verdict\":\"identique\"|\"similaire\"|\"différent\",\"reason\":string}],\"summary\":string}. Une entrée par offre. Textes courts en français.";

        const { result } = createResponsesCall(request, { baseURL: "https://ai.gateway.lovable.dev", apiKey: key, model: "openai/gpt-6-astra" }, [{ role: "user", content }], system);
        let text = "";
        try { text = await result.text; } catch (e) {
          const status = (e as { statusCode?: number })?.statusCode;
          if (status === 402) return json({ error: "Crédits IA épuisés — recharge dans les paramètres." }, 402);
          if (status === 429) return json({ error: "Trop de demandes, réessaie dans un instant." }, 429);
          return json({ error: "Analyse impossible (une photo est peut-être inaccessible)." }, status && status >= 400 ? status : 502);
        }
        const raw = parseJsonLoose(text);
        if (!raw || !Array.isArray(raw.matches)) return json({ error: "Analyse impossible, réessaie." }, 502);
        const ranked = offers.map((o, i) => {
          const m = raw.matches.find((x: { index: number }) => x.index === i) ?? {};
          const cost = o.price + o.shipping;
          const margin = Math.round((item.salePrice - cost - item.fees) * 100) / 100;
          const score = Math.max(0, Math.min(100, Number(m.match_score) || 0));
          return { ...o, index: i, cost, margin, match_score: score, verdict: String(m.verdict ?? "différent"), reason: String(m.reason ?? "").slice(0, 300) };
        }).sort((a, b) => {
          const ok = (x: typeof a) => (x.verdict === "différent" || x.match_score < 50 ? 0 : 1);
          return ok(b) - ok(a) || b.margin - a.margin;
        });
        return json({ ok: true, ranked, summary: String(raw.summary ?? "").slice(0, 500) });
      },
    },
  },
});
