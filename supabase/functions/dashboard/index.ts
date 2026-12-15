import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { corsHeaders } from "../_shared/cors.ts";

// Dashboard HTML lama membaca DB langsung tanpa auth dan menyisipkan data ke
// HTML (rawan stored XSS). Sekarang halaman hanya shell: semua data diambil
// lewat fungsi admin yang butuh x-api-key, dan dirender via textContent.
const BASE = `${Deno.env.get("SUPABASE_URL") ?? ""}/functions/v1`;

const HTML = `<!DOCTYPE html>
<html>
<head><title>License Dashboard</title>
<style>
body{font-family:system-ui,sans-serif;margin:20px}
table{border-collapse:collapse;width:100%}
td,th{border:1px solid #ccc;padding:6px;font-size:13px}
code{font-size:12px}
#msg{margin:8px 0;font-weight:bold}
</style></head>
<body>
<h2>License Dashboard</h2>
<div>
  Admin key: <input id="key" type="password" style="width:260px">
  <button onclick="refetch()">Muat</button>
</div>
<div id="msg"></div>
<hr>
<form onsubmit="event.preventDefault();generate()">
  Type: <select id="genType"><option>monthly</option><option>weekly</option><option>yearly</option><option>lifetime</option></select>
  Days: <input id="genDays" type="number" value="30" style="width:60px">
  Phone: <input id="genPhone" style="width:140px">
  <button type="submit">Generate</button>
  <button type="button" onclick="generateTrial()">Trial</button>
</form>
<hr>
<table>
<thead><tr><th>Code</th><th>Type</th><th>Program</th><th>Owner</th><th>Expires</th><th>Last Used</th><th>Status</th><th>Action</th></tr></thead>
<tbody id="rows"></tbody>
</table>
<script>
const B = ${JSON.stringify(BASE)};
function key() { return document.getElementById("key").value.trim(); }
function show(t, e) {
  const m = document.getElementById("msg");
  m.textContent = (e ? "Error: " : "OK: ") + t;
  m.style.color = e ? "#b00" : "#070";
}
async function call(fn, body) {
  const r = await fetch(B + "/" + fn, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": key() },
    body: JSON.stringify(body || {}),
  });
  const d = await r.json();
  show(d.license_code || d.message || d.error || "selesai", !d.success);
  refetch();
  return d;
}
function generate() {
  const b = { membership_type: genType.value };
  if (genType.value != "lifetime") b.duration_days = +genDays.value;
  if (genPhone.value.trim()) b.phone = genPhone.value.trim();
  call("generate-code", b);
}
function generateTrial() { call("generate-trial", {}); }
function extendLicense(c) { const d = prompt("Days:", 30); if (d) call("extend-license", { license_code: c, duration_days: +d }); }
function suspendLicense(c) { if (confirm("Suspend?")) call("suspend-license", { license_code: c }); }
function deleteLicense(c) { if (confirm("Delete?")) call("delete-license", { license_code: c }); }
function updateProgram(c) { const p = prompt("Program type:"); if (p !== null) call("update-license", { license_code: c, program_type: p }); }
function updateOwner(c) { const o = prompt("Owner:"); if (o !== null) call("update-license", { license_code: c, owner: o }); }
function td(row, text) { const c = document.createElement("td"); c.textContent = text; row.appendChild(c); return c; }
function btn(cell, label, fn) { const b = document.createElement("button"); b.textContent = label; b.onclick = fn; cell.appendChild(b); }
async function refetch() {
  const r = await fetch(B + "/list-licenses", { headers: { "x-api-key": key() } });
  const d = await r.json();
  const rows = document.getElementById("rows");
  rows.textContent = "";
  if (!d.success) { show(d.error || "gagal memuat", true); return; }
  for (const l of d.data || []) {
    const tr = document.createElement("tr");
    td(tr, l.license_code);
    td(tr, l.membership_type);
    td(tr, l.program_type || "-");
    td(tr, l.owner || "-");
    td(tr, l.membership_type === "lifetime" ? "Lifetime" : new Date(l.expires_at).toLocaleString());
    td(tr, l.last_used_at ? new Date(l.last_used_at).toLocaleString() : "-");
    td(tr, l.status);
    const act = document.createElement("td");
    btn(act, "Extend", () => extendLicense(l.license_code));
    btn(act, "Program", () => updateProgram(l.license_code));
    btn(act, "Owner", () => updateOwner(l.license_code));
    btn(act, "Suspend", () => suspendLicense(l.license_code));
    btn(act, "Delete", () => deleteLicense(l.license_code));
    tr.appendChild(act);
    rows.appendChild(tr);
  }
}
</script>
</body>
</html>`;

serve((req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  return new Response(HTML, {
    headers: {
      ...corsHeaders,
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
    },
  });
});
