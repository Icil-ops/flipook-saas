import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

// Reçoit les résultats d'un tracker "recherche" collectés par l'extension.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

const Body = z.object({
  tracker_id: z.string().uuid(),
  items: z.array(z.object({
    id: z.number().int().positive(),
    seller_id: z.number().int().positive(),
    seller_login: z.string().min(1).max(100),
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
  })).max(1000),
  // Annonces suivies revérifiées une par une : vendue ou toujours en ligne
  checked: z.array(z.object({ id: z.number().int().positive(), sold: z.boolean() })).max(200).default([]),
});

export const Route = createFileRoute("/api/public/ingest-search")({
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
        const { tracker_id, items, checked } = parsed.data;

        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
        const { data: tracker } = await db.from("trackers").select("id,user_id").eq("id", tracker_id).maybeSingle();
        if (!tracker || tracker.user_id !== u.user.id) return json({ error: "Tracker introuvable" }, 404);

        const now = new Date().toISOString();
        // Vendeurs : on crée ceux qu'on ne connaît pas, sans écraser leurs stats
        const sellers = [...new Map(items.map((i) => [i.seller_id, { id: i.seller_id, username: i.seller_login }])).values()];
        if (sellers.length) await db.from("vinted_sellers").upsert(sellers, { onConflict: "id", ignoreDuplicates: true });

        const ids = items.map((i) => i.id);
        const { data: existing } = ids.length ? await db.from("vinted_items").select("id,status,sold_at,first_seen_at").in("id", ids) : { data: [] };
        const prev = new Map((existing ?? []).map((e) => [Number(e.id), e]));
        const rows = items.map(({ is_sold, seller_login: _l, ...i }) => {
          const p = prev.get(i.id);
          const sold = is_sold || p?.status === "sold";
          return {
            ...i, brand: i.brand ?? null, category: i.category ?? null, size: i.size ?? null, condition: i.condition ?? null,
            photo_url: i.photo_url ?? null, url: i.url ?? null, last_seen_at: now,
            status: sold ? "sold" : "active", sold_at: sold ? (p?.sold_at ?? now) : null,
          };
        });
        for (let k = 0; k < rows.length; k += 500) await db.from("vinted_items").upsert(rows.slice(k, k + 500));
        if (ids.length) await db.from("tracker_items").upsert(ids.map((item_id) => ({ tracker_id, item_id })), { onConflict: "tracker_id,item_id", ignoreDuplicates: true });

        const soldIds = checked.filter((c) => c.sold).map((c) => c.id);
        const aliveIds = checked.filter((c) => !c.sold).map((c) => c.id);
        if (soldIds.length) await db.from("vinted_items").update({ status: "sold", sold_at: now }).in("id", soldIds).eq("status", "active");
        if (aliveIds.length) await db.from("vinted_items").update({ last_seen_at: now }).in("id", aliveIds);
        await db.from("trackers").update({ last_run_at: now }).eq("id", tracker_id);

        return json({ ok: true, added: items.length, newlySold: soldIds.length });
      },
    },
  },
});
