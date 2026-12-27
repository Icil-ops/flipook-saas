import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

const Body = z.object({
  complete: z.boolean().default(false),
  seller: z.object({
    id: z.number().int().positive(),
    username: z.string().min(1).max(100),
    country: z.string().max(10).nullish(),
    avatar_url: z.string().url().max(500).nullish(),
    feedback_count: z.number().int().min(0).default(0),
    rating: z.number().min(0).max(5).nullish(),
  }),
  items: z.array(z.object({
    id: z.number().int().positive(),
    title: z.string().max(300),
    brand: z.string().max(100).nullish(),
    category: z.string().max(100).nullish(),
    size: z.string().max(50).nullish(),
    condition: z.string().max(60).nullish(),
    favourite_count: z.number().int().min(0).default(0),
    price: z.number().min(0).max(100000),
    photo_url: z.string().max(1000).nullish(),
    url: z.string().max(500).nullish(),
    is_sold: z.boolean().default(false),
  })).max(3000),
});

export const Route = createFileRoute("/api/public/ingest")({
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
        const { seller, items, complete } = parsed.data;

        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
        const now = new Date().toISOString();
        await db.from("vinted_sellers").upsert({
          ...seller, country: seller.country ?? null, avatar_url: seller.avatar_url ?? null, rating: seller.rating ?? null, active_count: items.filter((i) => !i.is_sold).length, last_synced_at: now,
        });

        const { data: existing } = await db.from("vinted_items").select("id,status,sold_at").eq("seller_id", seller.id);
        const prev = new Map((existing ?? []).map((e) => [Number(e.id), e]));
        const seen = new Set(items.map((i) => i.id));

        const rows = items.map(({ is_sold, ...i }) => {
          const p = prev.get(i.id);
          const sold = is_sold || p?.status === "sold";
          return {
            ...i, brand: i.brand ?? null, category: i.category ?? null, size: i.size ?? null, condition: i.condition ?? null,
            photo_url: i.photo_url ?? null, url: i.url ?? null, seller_id: seller.id, last_seen_at: now,
            status: sold ? "sold" : "active",
            sold_at: sold ? (p?.sold_at ?? now) : null,
          };
        });
        for (let k = 0; k < rows.length; k += 500) await db.from("vinted_items").upsert(rows.slice(k, k + 500));

        // Annonce active disparue d'un inventaire complet = vendue
        let newlySold = 0;
        if (complete) {
          const gone = [...prev.entries()].filter(([id, e]) => e.status === "active" && !seen.has(id)).map(([id]) => id);
          newlySold = gone.length;
          if (gone.length) await db.from("vinted_items").update({ status: "sold", sold_at: now }).in("id", gone);
        }

        const { data: all } = await db.from("vinted_items").select("*").eq("seller_id", seller.id).order("sold_at", { ascending: false, nullsFirst: false });
        const sold = (all ?? []).filter((i) => i.status === "sold");
        return json({
          ok: true,
          newlySold,
          tracked: all?.length ?? 0,
          sales: sold.slice(0, 40),
          items: all ?? [],
        });
      },
    },
  },
});
