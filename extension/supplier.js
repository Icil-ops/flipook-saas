// Import d'annonces AliExpress / Temu vers le calculateur Flipook
(() => {
  if (document.getElementById("flipook-supplier")) return;
  const meta = (p) => document.querySelector(`meta[property="${p}"],meta[name="${p}"]`)?.content || "";
  const money = (s) => { const m = String(s || "").replace(/\s/g, "").match(/(\d+(?:[.,]\d{1,2})?)/); return m ? Number(m[1].replace(",", ".")) : null; };
  const findText = (re) => { const el = [...document.querySelectorAll("span,div,p")].find((e) => e.children.length < 3 && re.test(e.textContent || "")); return el?.textContent || ""; };

  function extract() {
    const isTemu = location.hostname.includes("temu");
    const title = meta("og:title") || document.title;
    const photo = meta("og:image") || document.querySelector("img[src*='alicdn'],img[src*='kwcdn']")?.src || "";
    let price = money(meta("product:price:amount") || meta("og:price:amount"));
    if (price == null) {
      const sel = isTemu ? "[class*='price'] , [data-type='price']" : "[class*='price--current'], [class*='uniform-banner-box-price'], [class*='product-price-value']";
      price = money(document.querySelector(sel)?.textContent);
    }
    let shipping = 0;
    const shipTxt = findText(/(livraison|shipping|expédition)/i);
    if (shipTxt && !/gratuit|free/i.test(shipTxt)) shipping = money(shipTxt.split(/livraison|shipping|expédition/i)[1] || shipTxt) || 0;
    return { title: title.slice(0, 300), url: location.href.split("?")[0], price, shipping, photo, source: isTemu ? "Temu" : "AliExpress", at: Date.now() };
  }

  const b = document.createElement("button");
  b.id = "flipook-supplier";
  b.textContent = "→ Flipook";
  Object.assign(b.style, { position: "fixed", right: "18px", bottom: "18px", zIndex: 2147483647, background: "#ff5c47", color: "#fff", border: "0", borderRadius: "12px", padding: "10px 16px", font: "600 14px system-ui", boxShadow: "0 6px 20px rgba(168,85,247,.45)", cursor: "pointer" });
  b.onclick = () => {
    const o = extract();
    if (o.price == null) {
      const v = prompt("Prix non détecté — saisis le prix (€) :");
      o.price = money(v); if (o.price == null) return;
    }
    const s = prompt(`Frais de livraison détectés : ${o.shipping} €. Corrige si besoin :`, String(o.shipping));
    if (s !== null) o.shipping = money(s) || 0;
    chrome.runtime.sendMessage({ type: "saveOffer", offer: o }, (r) => {
      b.textContent = r?.ok ? `✓ Importé (${r.count})` : "Erreur";
      setTimeout(() => (b.textContent = "→ Flipook"), 2500);
    });
  };
  document.body.appendChild(b);
})();
