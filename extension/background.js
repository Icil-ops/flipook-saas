importScripts("config.js", "collect.js");
const C = self.FLIPOOK;

async function authRequest(body, grant) {
  const r = await fetch(`${C.SUPABASE_URL}/auth/v1/token?grant_type=${grant}`, {
    method: "POST",
    headers: { apikey: C.SUPABASE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error_description || d.msg || "Connexion impossible");
  const session = { access_token: d.access_token, refresh_token: d.refresh_token, expires_at: Date.now() + d.expires_in * 1000, email: d.user?.email };
  await chrome.storage.local.set({ session });
  return session;
}

async function getToken() {
  const { session } = await chrome.storage.local.get("session");
  if (!session) throw new Error("Connecte-toi via l'icône Flipook");
  if (Date.now() < session.expires_at - 60000) return session.access_token;
  return (await authRequest({ refresh_token: session.refresh_token }, "refresh_token")).access_token;
}

function userId(token) {
  const p = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(atob(p)).sub;
}
async function rest(path, init = {}) {
  const t = await getToken();
  const r = await fetch(`${C.SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: C.SUPABASE_KEY, Authorization: `Bearer ${t}`, "Content-Type": "application/json", Prefer: "return=minimal", ...(init.headers || {}) },
  });
  if (!r.ok) throw new Error(`Erreur ${r.status}`);
  return r.status === 204 || r.status === 201 ? null : r.json();
}
async function ingest(payload) {
  const { api } = await chrome.storage.local.get("api");
  const r = await fetch(`${api || C.DEFAULT_API}/api/public/ingest`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await getToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Erreur ${r.status}`);
  return d;
}

// Prix des livres récupérés depuis le navigateur de l'utilisateur
async function bookPrices(isbn, title) {
  const out = {};
  // Momox n'a pas d'API publique : le prix de rachat se lit sur momox.fr/offer/<ISBN> et se saisit à la main.
  try {
    const q = encodeURIComponent(isbn);
    let d = await (await fetch(`https://www.vinted.fr/api/v2/catalog/items?search_text=${q}&per_page=40`, { credentials: "include" })).json();
    if (!(d.items || []).length && title) d = await (await fetch(`https://www.vinted.fr/api/v2/catalog/items?search_text=${encodeURIComponent(title)}&per_page=40`, { credentials: "include" })).json();
    const ps = (d.items || []).map((i) => Number(i.price?.amount ?? i.price) || 0).filter(Boolean).sort((a, b) => a - b);
    if (ps.length) { out.Vinted = ps[Math.floor(ps.length / 2)]; out.vintedCount = ps.length; }
  } catch {}
  return out;
}

// Synchro automatique des comptes suivis (toutes les 6 h, navigateur ouvert)
async function syncFollowed() {
  const rows = await rest("favorites?select=seller_id");
  for (const { seller_id } of rows || []) {
    try {
      await ingest(await self.flipookCollect("https://www.vinted.fr", seller_id));
    } catch (e) { console.warn("Flipook synchro", seller_id, e.message); }
    await new Promise((r) => setTimeout(r, 5000));
  }
  await chrome.storage.local.set({ lastSync: Date.now() });
}
// Trackers (recherches ou listes de comptes) créés sur le site
async function post(path, payload) {
  const { api } = await chrome.storage.local.get("api");
  const r = await fetch(`${api || C.DEFAULT_API}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await getToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Erreur ${r.status}`);
  return d;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function runTracker(t) {
  const origin = "https://www.vinted.fr";
  if (t.kind === "profiles") {
    for (const sid of t.seller_ids || []) {
      try { await ingest(await self.flipookCollect(origin, sid)); } catch (e) { console.warn("Flipook tracker", sid, e.message); }
      await wait(4000);
    }
    await rest(`trackers?id=eq.${t.id}`, { method: "PATCH", body: JSON.stringify({ last_run_at: new Date().toISOString() }) });
    return;
  }
  if (!t.query) return;
  const items = await self.flipookCollectSearch(origin, t.query, 2);
  const seen = new Set(items.map((i) => i.id));
  // Annonces déjà suivies qui ne sont plus dans les résultats : on revérifie (max 40 par passage)
  const tracked = await rest(`tracker_items?tracker_id=eq.${t.id}&select=item_id,vinted_items(status)&limit=2000`);
  const toCheck = (tracked || []).filter((r) => r.vinted_items?.status === "active" && !seen.has(Number(r.item_id))).slice(0, 40);
  const checked = [];
  for (const r of toCheck) {
    const c = await self.flipookCheckItem(origin, Number(r.item_id)).catch(() => null);
    if (c) checked.push(c);
    await wait(1200);
  }
  return post("/api/public/ingest-search", { tracker_id: t.id, items, checked });
}
async function runTrackers(onlyId) {
  const list = await rest(`trackers?active=eq.true&select=*${onlyId ? `&id=eq.${onlyId}` : ""}`, { headers: { Prefer: "" } });
  let done = 0;
  for (const t of list || []) {
    try { await runTracker(t); done++; } catch (e) { console.warn("Flipook tracker", t.name, e.message); }
    await wait(3000);
  }
  return done;
}

chrome.runtime.onInstalled.addListener(() => chrome.alarms.create("sync", { periodInMinutes: 360 }));
chrome.runtime.onStartup.addListener(() => chrome.alarms.create("sync", { periodInMinutes: 360 }));
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "sync") syncFollowed().catch(() => {}).finally(() => runTrackers().catch(() => {})); });

chrome.runtime.onMessage.addListener((msg, _s, reply) => {
  (async () => {
    try {
      if (msg.type === "login") return reply({ ok: true, session: await authRequest({ email: msg.email, password: msg.password }, "password") });
      if (msg.type === "logout") { await chrome.storage.local.remove("session"); return reply({ ok: true }); }
      if (msg.type === "isFollowed") {
        const rows = await rest(`favorites?select=seller_id&seller_id=eq.${Number(msg.sellerId)}`);
        return reply({ ok: true, followed: rows.length > 0 });
      }
      if (msg.type === "follow") {
        const t = await getToken();
        await rest("favorites", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify({ user_id: userId(t), seller_id: Number(msg.sellerId) }) });
        return reply({ ok: true });
      }
      if (msg.type === "unfollow") {
        await rest(`favorites?seller_id=eq.${Number(msg.sellerId)}`, { method: "DELETE" });
        return reply({ ok: true });
      }
      if (msg.type === "bookPrices") return reply({ ok: true, prices: await bookPrices(msg.isbn, msg.title) });
      if (msg.type === "estimate") {
        const { api } = await chrome.storage.local.get("api");
        const r = await fetch(`${api || C.DEFAULT_API}/api/public/estimate`, {
          method: "POST",
          headers: { Authorization: `Bearer ${await getToken()}`, "Content-Type": "application/json" },
          body: JSON.stringify(msg.payload),
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || `Erreur ${r.status}`);
        return reply({ ok: true, estimate: d.estimate });
      }
      if (msg.type === "runTrackers") return reply({ ok: true, done: await runTrackers(msg.trackerId) });
      if (msg.type === "saveOffer") {
        const { offers = [] } = await chrome.storage.local.get("offers");
        const next = [msg.offer, ...offers.filter((o) => o.url !== msg.offer.url)].slice(0, 12);
        await chrome.storage.local.set({ offers: next });
        return reply({ ok: true, count: next.length });
      }
      if (msg.type === "getOffers") {
        const { offers = [] } = await chrome.storage.local.get("offers");
        await chrome.storage.local.set({ offers: [] });
        return reply({ ok: true, offers });
      }
      if (msg.type === "syncNow") { await syncFollowed(); return reply({ ok: true }); }
      if (msg.type === "ingest") {
        const { api } = await chrome.storage.local.get("api");
        const r = await fetch(`${api || C.DEFAULT_API}/api/public/ingest`, {
          method: "POST",
          headers: { Authorization: `Bearer ${await getToken()}`, "Content-Type": "application/json" },
          body: JSON.stringify(msg.payload),
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || `Erreur ${r.status}`);
        return reply({ ok: true, data: d });
      }
    } catch (e) {
      reply({ ok: false, error: e.message });
    }
  })();
  return true;
});
