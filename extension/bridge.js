// Pont entre le site Flipook et l'extension (prix des livres)
document.documentElement.dataset.flipook = "1";
window.postMessage({ flipook: "ready" }, "*");
window.addEventListener("message", (e) => {
  if (e.source !== window || e.data?.flipook !== "bookPrices") return;
  chrome.runtime.sendMessage({ type: "bookPrices", isbn: e.data.isbn, title: e.data.title }, (r) =>
    window.postMessage({ flipook: "bookPricesResult", id: e.data.id, ...(r || { ok: false }) }, "*"));
});
window.addEventListener("message", (e) => {
  if (e.source !== window || e.data?.flipook !== "runTrackers") return;
  chrome.runtime.sendMessage({ type: "runTrackers", trackerId: e.data.trackerId }, (r) =>
    window.postMessage({ flipook: "runTrackersResult", id: e.data.id, ...(r || { ok: false }) }, "*"));
});
window.addEventListener("message", (e) => {
  if (e.source !== window || e.data?.flipook !== "getOffers") return;
  chrome.runtime.sendMessage({ type: "getOffers" }, (r) =>
    window.postMessage({ flipook: "getOffersResult", id: e.data.id, ...(r || { ok: false }) }, "*"));
});
