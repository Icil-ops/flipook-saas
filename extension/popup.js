const $ = (id) => document.getElementById(id);
async function refresh() {
  const { session, api } = await chrome.storage.local.get(["session", "api"]);
  $("out").hidden = !!session;
  $("in").hidden = !session;
  if (session) $("who").textContent = session.email || "";
  $("api").value = api || self.FLIPOOK.DEFAULT_API;
}
$("login").onclick = async () => {
  $("msg").textContent = "Connexion…";
  const r = await chrome.runtime.sendMessage({ type: "login", email: $("email").value, password: $("pwd").value });
  $("msg").textContent = r.ok ? "" : r.error;
  refresh();
};
$("logout").onclick = async () => { await chrome.runtime.sendMessage({ type: "logout" }); refresh(); };
$("save").onclick = async () => { await chrome.storage.local.set({ api: $("api").value.replace(/\/$/, "") }); $("msg").textContent = "Enregistré"; };
refresh();
