// Flipook : panneau de stats sur les profils Vinted
(() => {
  const CORAL = "#ff5c47";
  const VIOLET = "#a855f7";
  let host, root, currentId, cache;

  const eur = (n) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(n || 0);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&", "<": "<", ">": ">", '"': """, "'": "&#39;" }[c]));
  const memberId = () => location.pathname.match(/\/member\/(\d+)/)?.[1];

  // Appels aux adresses internes de Vinted avec la session du navigateur

  function stats(items, days) {
    const since = days ? Date.now() - days * 864e5 : 0;
    const sold = items.filter((i) => i.status === "sold" && i.sold_at && new Date(i.sold_at) >= since);
    const ca = sold.reduce((s, i) => s + Number(i.price), 0);
    return { sold, ca, avg: sold.length ? ca / sold.length : 0 };
  }

  function mount() {
    if (host) return;
    host = document.createElement("div");
    host.style.cssText = "position:fixed;top:80px;right:16px;z-index:2147483647;";
    root = host.attachShadow({ mode: "open" });
    document.body.appendChild(host);
  }
  function unmount() { host?.remove(); host = null; }

  function estimateResultHTML(e) {
    if (!e) return "";
    const colors = { excellent: CORAL, bon: VIOLET, moyen: "#f5a524", faible: "#8b8598" };
    const c = colors[e.verdict] || "#8b8598";
    return `
      <div class="est">
        <div class="esth"><span class="badge" style="color:${c};border-color:${c}66;background:${c}1a">${esc(e.verdict)}</span><b>${eur(e.price_low)} – ${eur(e.price_high)}</b></div>
        <p class="m">${esc(e.demand)} · revente estimée en ~${e.days_to_sell} j</p>
        ${e.tips?.length ? `<ul>${e.tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
        ${e.reasoning ? `<p class="m small">${esc(e.reasoning)}</p>` : ""}
      </div>`;
  }

  function render(state) {
    mount();
    const days = state.days ?? 30;
    let body = "";
    if (state.loading) body = `<p class="m">Analyse du vendeur…</p>`;
    else if (state.error) body = `<p class="err">${esc(state.error)}</p>`;
    else {
      const { seller, data } = state;
      const s = stats(data.items, days);
      body = `
        <div class="card prof">
          <div class="av">${seller.avatar_url ? `<img src="${esc(seller.avatar_url)}">` : esc(seller.username[0])}</div>
          <div><b>${esc(seller.username)}</b><div class="m">vinted · ${esc(seller.country || "")} · ${seller.feedback_count} avis</div></div>
        </div>
        <div class="grid">
          <div class="k"><span>Articles trackés</span><b>${data.tracked}</b></div>
          <div class="k"><span>Ventes trackées</span><b>${s.sold.length}</b></div>
          <div class="k"><span>CA estimé</span><b>${eur(s.ca)}</b></div>
          <div class="k"><span>Prix moyen vendu</span><b>${eur(s.avg)}</b></div>
        </div>
        <div class="chips">${[7, 14, 30, 0].map((d) => `<button data-d="${d}" class="${d === days ? "on" : ""}">${d ? d + "j" : "Tout"}</button>`).join("")}</div>
        <button class="fol ${state.followed ? "on" : ""}">${state.followed ? "✓ Compte suivi (synchro auto)" : "+ Suivre ce compte"}</button>
        ${data.newlySold ? `<p class="m">+${data.newlySold} nouvelle(s) vente(s) détectée(s)</p>` : ""}
        <h3>Dernières ventes</h3>
        <div class="gal">${s.sold.slice(0, 20).map((i) => `
          <a href="${esc(i.url || "#")}" target="_blank"><img src="${esc(i.photo_url || "")}"><span>${eur(Number(i.price))}</span></a>`).join("") || `<p class="m">Aucune vente détectée pour l'instant. Repasse sur ce profil dans quelques jours.</p>`}
        </div>
        <h3>Estimer un article</h3>
        <div class="estb">
          <textarea id="f-desc" rows="3" placeholder="Décris l'article : marque, modèle, taille, état…"></textarea>
          <input id="f-price" type="number" min="0" step="0.5" placeholder="Prix d'achat envisagé (€, optionnel)" />
          <button id="f-est" class="fol">✨ Estimer le potentiel de revente</button>
          <div id="f-est-out"></div>
        </div>`;
    }
    root.innerHTML = `
      <style>
        *{box-sizing:border-box;font-family:system-ui,sans-serif}
        .w{width:340px;max-height:80vh;overflow:auto;background:#141021;color:#f4f1fb;border-radius:20px;padding:16px;box-shadow:0 20px 60px #0008;border:1px solid #ffffff14}
        .hd{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}
        .hd b{font-size:17px}.tag{background:${VIOLET}22;color:${VIOLET};border:1px solid ${VIOLET}55;border-radius:6px;font-size:10px;padding:1px 6px;margin-left:6px}
        .x{background:none;border:0;color:#8b8598;font-size:18px;cursor:pointer}
        .card{background:#1e1730;border-radius:14px;padding:12px}
        .prof{display:flex;gap:10px;align-items:center}
        .av{width:44px;height:44px;border-radius:50%;background:#2a2140;overflow:hidden;display:grid;place-items:center;font-weight:700}
        .av img{width:100%;height:100%;object-fit:cover}
        .m{color:#a79dc4;font-size:12px;margin:6px 0}.err{color:#ff8a7a;font-size:13px}
        .grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
        .k{background:#251c3a;border-radius:12px;padding:10px}.k span{display:block;font-size:10px;text-transform:uppercase;color:#a79dc4}.k b{font-size:20px}
        .chips{display:flex;gap:6px;margin:10px 0}.chips button{background:#251c3a;color:#cfc6e8;border:1px solid #ffffff14;border-radius:999px;padding:3px 10px;font-size:12px;cursor:pointer}
        .chips .on{background:${CORAL}1f;color:${CORAL};border-color:${CORAL}66}
        .fol{width:100%;margin-top:4px;background:${CORAL};color:#fff7f5;border:0;border-radius:10px;padding:8px;font-weight:700;cursor:pointer}.fol.on{background:#251c3a;color:${CORAL};border:1px solid ${CORAL}66}
        h3{font-size:14px;margin:12px 0 8px}
        .gal{display:grid;grid-template-columns:1fr 1fr;gap:8px}.gal a{position:relative;display:block;border-radius:10px;overflow:hidden;aspect-ratio:4/5;background:#251c3a}
        .gal img{width:100%;height:100%;object-fit:cover}.gal span{position:absolute;bottom:6px;left:6px;background:#000b;color:${CORAL};font-weight:700;font-size:12px;padding:2px 6px;border-radius:6px}
        .estb{display:flex;flex-direction:column;gap:6px}
        .estb textarea,.estb input{width:100%;background:#1e1730;color:#f4f1fb;border:1px solid #ffffff1f;border-radius:10px;padding:8px;font-size:13px;resize:vertical}
        .estb textarea::placeholder,.estb input::placeholder{color:#7d7398}
        .est{background:#1e1730;border:1px solid #ffffff14;border-radius:12px;padding:10px;margin-top:6px}
        .esth{display:flex;justify-content:space-between;align-items:center;gap:8px}
        .badge{border:1px solid;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:700;text-transform:uppercase}
        .est ul{margin:6px 0 0;padding-left:18px;color:#cfc6e8;font-size:12px}
        .est .small{font-size:11px;opacity:.85}
        #f-est:disabled{opacity:.6;cursor:wait}
      </style>
      <div class="w"><div class="hd"><div><b>Flipook</b><span class="tag">BETA</span></div><button class="x">×</button></div>${body}</div>`;
    root.querySelector(".x").onclick = unmount;
    const fol = root.querySelector(".fol:not(#f-est)");
    if (fol) fol.onclick = async () => {
      const res = await chrome.runtime.sendMessage({ type: state.followed ? "unfollow" : "follow", sellerId: state.seller.id });
      if (res?.ok) { cache = { ...state, followed: !state.followed }; render(cache); }
    };
    root.querySelectorAll(".chips button").forEach((b) => (b.onclick = () => render({ ...state, days: Number(b.dataset.d) || null })));
    const estBtn = root.querySelector("#f-est");
    if (estBtn) estBtn.onclick = async () => {
      const desc = root.querySelector("#f-desc").value.trim();
      if (!desc) { root.querySelector("#f-est-out").innerHTML = `<p class="err">Décris d'abord l'article.</p>`; return; }
      const out = root.querySelector("#f-est-out");
      out.innerHTML = `<p class="m">Analyse IA en cours…</p>`;
      estBtn.disabled = true;
      try {
        const price = Number(root.querySelector("#f-price").value) || null;
        const res = await chrome.runtime.sendMessage({ type: "estimate", payload: { seller_id: state.seller.id, description: desc, price } });
        if (!res?.ok) throw new Error(res?.error || "Estimation impossible");
        out.innerHTML = estimateResultHTML(res.estimate);
      } catch (e) {
        out.innerHTML = `<p class="err">${esc(e.message)}</p>`;
      }
      estBtn.disabled = false;
    };
  }

  async function run() {
    const id = memberId();
    if (!id) { currentId = null; return unmount(); }
    if (id === currentId) return;
    currentId = id;
    render({ loading: true });
    try {
      const payload = await self.flipookCollect(location.origin, id);
      const res = await chrome.runtime.sendMessage({ type: "ingest", payload });
      if (!res?.ok) throw new Error(res?.error || "Envoi impossible");
      const f = await chrome.runtime.sendMessage({ type: "isFollowed", sellerId: payload.seller.id });
      cache = { seller: payload.seller, data: res.data, followed: Boolean(f?.followed) };
      render(cache);
    } catch (e) {
      render({ error: e.message });
    }
  }

  // Vinted change de page sans recharger : on surveille l'adresse
  let last = "";
  setInterval(() => { if (location.pathname !== last) { last = location.pathname; run(); } }, 1000);
})();
