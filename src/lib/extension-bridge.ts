// Demande à l'extension Flipook (si installée) de lancer les trackers maintenant.
export function runTrackersViaExtension(trackerId?: string): Promise<{ ok: boolean; done?: number; error?: string }> {
  return new Promise((resolve) => {
    if (!document.documentElement.dataset["flipook"]) return resolve({ ok: false, error: "Extension Flipook non détectée sur cette page : installe-la (v1.4) puis recharge." });
    const id = Math.random().toString(36).slice(2);
    const timer = setTimeout(() => { window.removeEventListener("message", on); resolve({ ok: false, error: "Extension Flipook introuvable ou trop longue — vérifie qu'elle est installée (v1.4) et que tu es connecté à Vinted." }); }, 180000);
    function on(e: MessageEvent) {
      if (e.source !== window || e.data?.flipook !== "runTrackersResult" || e.data.id !== id) return;
      clearTimeout(timer); window.removeEventListener("message", on); resolve(e.data);
    }
    window.addEventListener("message", on);
    window.postMessage({ flipook: "runTrackers", trackerId, id }, "*");
  });
}

export type ImportedOffer = { title: string; url: string; price: number | null; shipping: number; photo?: string; source?: string };
// Récupère les annonces AliExpress / Temu importées avec le bouton « → Flipook ».
export function getExtensionOffers(): Promise<{ ok: boolean; offers?: ImportedOffer[]; error?: string }> {
  return new Promise((resolve) => {
    if (!document.documentElement.dataset["flipook"]) return resolve({ ok: false, error: "Extension Flipook non détectée : installe la v1.4 puis recharge la page." });
    const id = Math.random().toString(36).slice(2);
    const timer = setTimeout(() => { window.removeEventListener("message", on); resolve({ ok: false, error: "L'extension ne répond pas." }); }, 8000);
    function on(e: MessageEvent) {
      if (e.source !== window || e.data?.flipook !== "getOffersResult" || e.data.id !== id) return;
      clearTimeout(timer); window.removeEventListener("message", on); resolve(e.data);
    }
    window.addEventListener("message", on);
    window.postMessage({ flipook: "getOffers", id }, "*");
  });
}
