import { corsHeaders } from "./cors.ts";

// Semua fungsi admin memakai SERVICE ROLE (bypass RLS), jadi wajib punya
// gerbang sendiri. Header `x-api-key` harus sama dengan ADMIN_KEY.
// Perbandingan constant-time supaya tidak bisa ditebak lewat timing.
export function requireAdmin(req: Request): Response | null {
  const key = req.headers.get("x-api-key") ?? "";
  const expected = Deno.env.get("ADMIN_KEY") ?? "";
  if (expected.length === 0 || !safeEqual(key, expected)) {
    return new Response(
      JSON.stringify({ success: false, error: "Unauthorized" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 401 },
    );
  }
  return null;
}

export function safeEqual(a: string, b: string): boolean {
  const ab = new TextEncoder().encode(a);
  const bb = new TextEncoder().encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) diff |= ab[i] ^ bb[i];
  return diff === 0;
}
