// Admin key disimpan di sessionStorage (bukan localStorage) supaya hilang
// saat tab ditutup dan tidak persisten kalau ada XSS.
const LS_KEY = "dashboard_api_key";

export function getApiKey() {
  return sessionStorage.getItem(LS_KEY);
}

export function setApiKey(key) {
  sessionStorage.setItem(LS_KEY, key);
}

export function clearApiKey() {
  sessionStorage.removeItem(LS_KEY);
}

export async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json" };
  const apiKey = getApiKey();
  if (apiKey) headers["x-api-key"] = apiKey;

  const res = await fetch(path, { ...options, headers: { ...headers, ...options.headers } });
  return res.json();
}

export async function verifyKey(key) {
  const res = await fetch("/api/licenses", {
    headers: { "Content-Type": "application/json", "x-api-key": key },
  });
  const d = await res.json();
  return d.success;
}
