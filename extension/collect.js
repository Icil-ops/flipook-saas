// Collecte d'un dressing Vinted (partagé entre content.js et background.js)
(() => {
  async function vinted(origin, path) {
    const r = await fetch(`${origin}/api/v2/${path}`, { credentials: "include", headers: { Accept: "application/json" } });
    if (!r.ok) throw new Error(`Vinted a répondu ${r.status}`);
    return r.json();
  }
  const price = (p) => Number(typeof p === "object" && p ? p.amount : p) || 0;

  async function collect(origin, id) {
    const { user } = await vinted(origin, `users/${id}`);
    const items = [];
    let complete = true;
    for (let page = 1; page <= 20; page++) {
      const d = await vinted(origin, `wardrobe/${id}/items?page=${page}&per_page=96&order=newest_first`);
      items.push(...(d.items || []));
      const pg = d.pagination || {};
      if (!pg.total_pages || page >= pg.total_pages) break;
      if (page === 20) complete = false;
      await new Promise((r) => setTimeout(r, 600)); // rester discret
    }
    return {
      complete,
      seller: {
        id: Number(id),
        username: user.login,
        country: user.country_iso_code || user.country_code || null,
        avatar_url: user.photo?.url || null,
        feedback_count: user.feedback_count || 0,
        rating: user.feedback_reputation != null ? Math.round(user.feedback_reputation * 50) / 10 : null,
      },
      items: items.map((i) => ({
        id: i.id,
        title: (i.title || "").slice(0, 300),
        brand: i.brand_title || i.brand || null,
        category: i.catalog_title || null,
        size: i.size_title || null,
        condition: typeof i.status === "string" ? i.status.slice(0, 60) : null,
        favourite_count: Number(i.favourite_count) || 0,
        price: price(i.price),
        photo_url: i.photo?.url || i.photos?.[0]?.url || null,
        url: i.url || `${origin}/items/${i.id}`,
        is_sold: Boolean(i.is_closed || i.item_closing_action === "sold" || i.is_sold),
      })),
    };
  }

  // Tracker "recherche" : annonces récentes d'une requête Vinted
  async function collectSearch(origin, query, pages = 2) {
    const out = [];
    for (let page = 1; page <= pages; page++) {
      const d = await vinted(origin, `catalog/items?search_text=${encodeURIComponent(query)}&order=newest_first&per_page=96&page=${page}`);
      for (const i of d.items || []) {
        if (!i.user?.id) continue;
        out.push({
          id: i.id, seller_id: Number(i.user.id), seller_login: i.user.login || String(i.user.id),
          title: (i.title || "").slice(0, 300), brand: i.brand_title || null, category: i.catalog_title || null,
          size: i.size_title || null, condition: typeof i.status === "string" ? i.status.slice(0, 60) : null,
          favourite_count: Number(i.favourite_count) || 0, price: price(i.price),
          photo_url: i.photo?.url || null, url: i.url || `${origin}/items/${i.id}`,
          is_sold: Boolean(i.is_closed || i.is_sold),
        });
      }
      if (!(d.items || []).length) break;
      await new Promise((r) => setTimeout(r, 800));
    }
    return out;
  }
  // Revérifie une annonce suivie : vendue (fermée ou disparue) ou toujours en ligne
  async function checkItem(origin, id) {
    const r = await fetch(`${origin}/api/v2/items/${id}`, { credentials: "include", headers: { Accept: "application/json" } });
    if (r.status === 404) return { id, sold: true };
    if (!r.ok) return null;
    const { item } = await r.json();
    return { id, sold: Boolean(item?.is_closed || item?.is_sold || item?.item_closing_action === "sold") };
  }

  self.flipookCollect = collect;
  self.flipookCollectSearch = collectSearch;
  self.flipookCheckItem = checkItem;
})();
