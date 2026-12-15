// Best-effort rate limit per isolate. Ini BUKAN pengganti rate limit di
// level platform (Cloudflare/Supabase) karena setiap isolate punya memory
// sendiri - tapi cukup untuk menahan spam sederhana pada endpoint publik.

const buckets = new Map<string, number[]>();
const MAX_KEYS = 5000;

export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("cf-connecting-ip") || "unknown";
}

export function isRateLimited(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  let hits = buckets.get(key);
  if (!hits) {
    if (buckets.size >= MAX_KEYS) buckets.clear();
    hits = [];
    buckets.set(key, hits);
  }
  while (hits.length > 0 && now - hits[0] > windowMs) hits.shift();
  if (hits.length >= max) return true;
  hits.push(now);
  return false;
}
