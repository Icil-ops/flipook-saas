
# Flipook — règles techniques
- Vinted data is collected only client-side by the Chrome extension (extension/) using the user's Vinted session; the server never scrapes Vinted (Cloudflare blocks it and ToS risk).
- Extension posts to /api/public/ingest with the user's Flipook access token; the handler verifies it and writes with the admin client — vinted_* tables are read-only for authenticated users.
- Sales are inferred: item flagged closed, or an active item missing from a `complete` wardrobe snapshot, becomes sold.
- Access requires a unique Discord account linked to each Flipook account (custom OAuth via /api/public/discord/callback, discord_id unique on profiles); the gate is enabled only once DISCORD_CLIENT_ID/SECRET exist. Why: limits multi-accounting since Lovable Cloud has no Discord sign-in.
- Admin access uses public.user_roles + has_role(); never derive admin from profile fields. Why: prevents privilege escalation.
