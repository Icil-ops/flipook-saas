import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

// Liste Brevo partagée « Flipook - inscrits ». Brevo sert de base contacts commune à tous les SaaS.
const BREVO_LIST_ID = 6;
const BREVO_GATEWAY = "https://connector-gateway.lovable.dev/brevo";

async function pushToBrevo(email: string, attrs: Record<string, unknown>, blacklisted?: boolean) {
  const lk = process.env["LOVABLE_API_KEY"], bk = process.env["BREVO_API_KEY"];
  if (!lk || !bk) return false;
  const r = await fetch(`${BREVO_GATEWAY}/contacts`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${lk}`, "X-Connection-Api-Key": bk },
    body: JSON.stringify({ email, attributes: attrs, listIds: [BREVO_LIST_ID], updateEnabled: true, ...(blacklisted === undefined ? {} : { emailBlacklisted: blacklisted }) }),
  });
  if (!r.ok && r.status !== 204) { console.error(`Brevo [${r.status}]: ${await r.text()}`); return false; }
  return true;
}

export const getAccountStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const [{ data: p }, { data: admin }] = await Promise.all([
      supabase.from("profiles").select("email,discord_id,discord_username,marketing_consent,brevo_synced_at").eq("id", userId).maybeSingle(),
      supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
    ]);
    // Synchro Brevo une fois par compte (transactionnel + statut d'opt-in)
    if (p?.email && !p.brevo_synced_at) {
      const ok = await pushToBrevo(p.email, { FLIPOOK: true });
      if (ok) {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin.from("profiles").update({ brevo_synced_at: new Date().toISOString() }).eq("id", userId);
      }
    }
    return {
      discordRequired: Boolean(process.env["DISCORD_CLIENT_ID"] && process.env["DISCORD_CLIENT_SECRET"]),
      discordLinked: Boolean(p?.discord_id),
      discordUsername: p?.discord_username ?? null,
      consent: Boolean(p?.marketing_consent),
      isAdmin: Boolean(admin),
    };
  });

export const startDiscordLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { origin: string }) => z.object({ origin: z.string().url().max(200) }).parse(d))
  .handler(async ({ data, context }) => {
    const clientId = process.env["DISCORD_CLIENT_ID"];
    if (!clientId) throw new Error("Discord n'est pas encore configuré");
    const state = crypto.randomUUID() + crypto.randomUUID();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("discord_states").insert({ state, user_id: context.userId });
    const redirect = `${data.origin}/api/public/discord/callback`;
    const q = new URLSearchParams({ client_id: clientId, response_type: "code", scope: "identify", redirect_uri: redirect, state, prompt: "none" });
    return { url: `https://discord.com/oauth2/authorize?${q}` };
  });

export const setMarketingConsent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { consent: boolean; source?: string }) => z.object({ consent: z.boolean(), source: z.enum(["signup", "preferences", "unsubscribe"]).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: p } = await supabaseAdmin.from("profiles").update({ marketing_consent: data.consent }).eq("id", context.userId).select("email").maybeSingle();
    // Désinscription : on bloque aussi les campagnes marketing côté Brevo
    const synced = p?.email ? await pushToBrevo(p.email, { FLIPOOK: true, OPT_IN: data.consent }, !data.consent) : false;
    await supabaseAdmin.from("consent_events").insert({ user_id: context.userId, consent: data.consent, source: data.source ?? "preferences", brevo_synced: synced });
    return { ok: true, synced };
  });

export const getConsentHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [{ data: p }, { data: events }] = await Promise.all([
      context.supabase.from("profiles").select("email,marketing_consent").eq("id", context.userId).maybeSingle(),
      context.supabase.from("consent_events").select("id,consent,source,brevo_synced,created_at").order("created_at", { ascending: false }).limit(50),
    ]);
    return { email: p?.email ?? "", consent: Boolean(p?.marketing_consent), events: events ?? [] };
  });

export const listSubscribers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Accès réservé à l'administrateur");
    const { data } = await context.supabase.from("profiles")
      .select("id,email,plan,discord_username,marketing_consent,brevo_synced_at,created_at")
      .order("created_at", { ascending: false }).limit(5000);
    return data ?? [];
  });
