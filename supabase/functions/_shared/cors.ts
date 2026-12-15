// Origin browser yang diizinkan, dari env CORS_ORIGIN (mis.
// "https://dashboard.example.com"). Kalau kosong, tidak ada header CORS
// sehingga browser diblok - client AHK (WinHttp) tidak terpengaruh CORS.
const allowedOrigin = Deno.env.get("CORS_ORIGIN") ?? "";

export const corsHeaders: Record<string, string> = {
  ...(allowedOrigin ? { "Access-Control-Allow-Origin": allowedOrigin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-api-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  Vary: "Origin",
};

export function handleCors(req: Request): Response | null {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  return null;
}
