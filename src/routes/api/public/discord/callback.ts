import { createFileRoute } from "@tanstack/react-router";

// Retour de Discord après autorisation : relie un compte Discord unique au compte Flipook.
const back = (origin: string, q: string) => Response.redirect(`${origin}/discord${q}`, 302);

export const Route = createFileRoute("/api/public/discord/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const origin = url.origin;
        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");
        if (!code || !state || state.length > 200) return back(origin, "?error=refus");

        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
        const { data: st } = await db.from("discord_states").select("user_id,created_at").eq("state", state).maybeSingle();
        await db.from("discord_states").delete().eq("state", state);
        if (!st || Date.now() - new Date(st.created_at).getTime() > 15 * 60000) return back(origin, "?error=expire");

        const id = process.env["DISCORD_CLIENT_ID"], secret = process.env["DISCORD_CLIENT_SECRET"];
        if (!id || !secret) return back(origin, "?error=config");
        const tok = await fetch("https://discord.com/api/oauth2/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ client_id: id, client_secret: secret, grant_type: "authorization_code", code, redirect_uri: `${origin}/api/public/discord/callback` }),
        });
        if (!tok.ok) { console.error(`Discord token [${tok.status}]: ${await tok.text()}`); return back(origin, "?error=discord"); }
        const { access_token } = (await tok.json()) as { access_token: string };
        const me = await fetch("https://discord.com/api/users/@me", { headers: { Authorization: `Bearer ${access_token}` } });
        if (!me.ok) return back(origin, "?error=discord");
        const u = (await me.json()) as { id: string; username: string; global_name?: string };

        const { data: other } = await db.from("profiles").select("id").eq("discord_id", u.id).neq("id", st.user_id).maybeSingle();
        if (other) return back(origin, "?error=deja");
        const { error } = await db.from("profiles").update({ discord_id: u.id, discord_username: u.global_name || u.username }).eq("id", st.user_id);
        if (error) return back(origin, "?error=deja");
        return back(origin, "?ok=1");
      },
    },
  },
});
