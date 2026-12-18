import dotenv from "dotenv";
dotenv.config();
import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
import cron from "node-cron";
import crypto from "node:crypto";
import { getSupabase } from "../src/db/supabase.js";
import {
  isValidLicenseCode,
  isValidMembershipType,
  isValidDuration,
} from "../src/validators/license.js";

const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");

// CORS: default same-origin (tanpa header CORS). Isi env CORS_ORIGINS
// (dipisah koma) kalau ada frontend lain yang perlu akses lintas origin.
// Request tanpa Origin (AHK, curl) tetap jalan.
const corsOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((v) => v.trim())
  .filter(Boolean);
app.use(
  cors({
    origin: (origin, cb) => cb(null, !origin || corsOrigins.includes(origin)),
  })
);

// Header keamanan dasar tanpa dependency tambahan.
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  // Respons API berisi data lisensi/admin: jangan pernah di-cache.
  res.setHeader("Cache-Control", "no-store");
  next();
});

app.use(express.json({ limit: "2mb" }));

/* ---------- helpers ---------- */

function randomGroup() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  // crypto.randomInt: kode lisensi tidak boleh bisa diprediksi.
  return Array.from({ length: 4 }, () => chars[crypto.randomInt(chars.length)]).join("");
}

function cleanText(v, max) {
  if (v == null) return v;
  return String(v).trim().slice(0, max);
}

function ok(res, data, status = 200) {
  return res.status(status).json({ success: true, ...data });
}

function fail(res, error, status = 400) {
  return res.status(status).json({ success: false, error });
}

/* ---------- auto-cleanup helpers ---------- */

async function getAutoCleanupSettings() {
  const { data } = await getSupabase()
    .from('app_settings')
    .select('setting_name, setting_value')
    .in('setting_name', ['auto_cleanup_interval_days', 'auto_cleanup_last_run']);

  let intervalDays = 3;
  let lastRun = null;

  if (data) {
    data.forEach(item => {
      if (item.setting_name === 'auto_cleanup_interval_days') intervalDays = parseInt(item.setting_value) || 3;
      if (item.setting_name === 'auto_cleanup_last_run') lastRun = item.setting_value;
    });
  }

  return { intervalDays, lastRun };
}

async function upsertSetting(name, value) {
  const { data: existing } = await getSupabase()
    .from('app_settings')
    .select('setting_name')
    .eq('setting_name', name)
    .maybeSingle();

  if (existing) {
    return getSupabase()
      .from('app_settings')
      .update({ setting_value: value })
      .eq('setting_name', name);
  } else {
    return getSupabase()
      .from('app_settings')
      .insert({ setting_name: name, setting_value: value });
  }
}

async function runAutoCleanup() {
  const { intervalDays } = await getAutoCleanupSettings();

  const { data: deleted, error: delError } = await getSupabase()
    .from("licenses")
    .delete()
    .lt("expires_at", new Date().toISOString())
    .select("id");

  if (delError) throw delError;
  const deletedCount = deleted?.length ?? 0;

  let license_code;
  let attempts = 0;
  while (true) {
    license_code = `TRIAL-${randomGroup()}-${randomGroup()}-${randomGroup()}`;
    const { data } = await getSupabase()
      .from("licenses")
      .select("id")
      .eq("license_code", license_code)
      .maybeSingle();
    if (!data) break;
    if (++attempts > 10) return { error: "Could not generate unique code" };
  }

  const expires_at = new Date(
    Date.now() + intervalDays * 86400000
  ).toISOString();

  const { error: insError } = await getSupabase()
    .from("licenses")
    .insert({
      license_code,
      membership_type: "trial",
      expires_at,
      status: "active",
    });

  if (insError) throw insError;

  await upsertSetting('auto_cleanup_last_run', new Date().toISOString());

  return { deletedCount, generatedCode: license_code, expiresAt: expires_at, intervalDays };
}

/* ---------- HWID helpers ---------- */

// Format baru: {"nihongo":[...],"others":[...]}
// Format lama (array flat) diklasifikasi ke pool nihongo agar program lain tidak terblokir
function parseHwidPools(raw) {
  const pools = { nihongo: [], others: [] };
  if (!raw) return pools;
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    pools.nihongo.push(raw);
    return pools;
  }
  if (Array.isArray(parsed)) {
    pools.nihongo = parsed.filter(Boolean);
  } else if (parsed && typeof parsed === "object") {
    pools.nihongo = Array.isArray(parsed.nihongo) ? parsed.nihongo.filter(Boolean) : [];
    pools.others = Array.isArray(parsed.others) ? parsed.others.filter(Boolean) : [];
  }
  return pools;
}

function formatHwidPools(pools) {
  return JSON.stringify({
    nihongo: pools.nihongo || [],
    others: pools.others || [],
  });
}

/* ---------- program type helpers ---------- */

function parseProgramTypes(pt) {
  if (!pt) return [];
  if (typeof pt === 'string' && pt.startsWith('[')) {
    try { return JSON.parse(pt); } catch { return pt ? [pt] : []; }
  }
  return pt ? [pt] : [];
}

function formatProgramTypes(arr) {
  const filtered = [...new Set((arr || []).filter(Boolean))];
  return filtered.length > 0 ? JSON.stringify(filtered) : null;
}

/* ---------- auth middleware ---------- */

function safeEqual(a, b) {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

function adminAuth(req, res, next) {
  const key = req.headers["x-api-key"];
  const expected = process.env.ADMIN_KEY;
  // Constant-time supaya kunci tidak bisa ditebak lewat timing.
  if (!key || !expected || !safeEqual(key, expected)) {
    return fail(res, "Unauthorized", 401);
  }
  next();
}

// Vercel Cron mengirim "Authorization: Bearer <CRON_SECRET>".
function cronAuth(req, res, next) {
  const expected = process.env.CRON_SECRET;
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!expected || !token || !safeEqual(token, expected)) {
    return fail(res, "Unauthorized", 401);
  }
  next();
}

/* ---------- rate limiters ---------- */

const adminLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  message: { success: false, error: "Too many requests" },
});

const verifyLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: { success: false, error: "Too many requests" },
});

const progressLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  message: { success: false, error: "Too many requests" },
});

const trialLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  message: { success: false, error: "Too many trial requests" },
});

/* ---------- PUBLIC: verify-license (UPDATED DENGAN HWID) ---------- */

app.post("/api/verify-license", verifyLimiter, async (req, res) => {
  try {
    const { license_code, hwid, program_type } = req.body;

    if (!license_code || !isValidLicenseCode(license_code)) {
      return fail(res, "Invalid license code format");
    }

    if (!hwid) {
      return fail(res, "HWID is required for verification");
    }
    if (typeof hwid !== "string" || hwid.length > 256) {
      return fail(res, "Invalid HWID");
    }
    if (program_type != null && (typeof program_type !== "string" || program_type.length > 64)) {
      return fail(res, "Invalid program type");
    }

    // Mengambil data lisensi termasuk kolom hwid & hwid_slots
    const { data, error } = await getSupabase()
      .from("licenses")
      .select("license_code, membership_type, expires_at, status, owner, program_type, hwid, hwid_slots")
      .eq("license_code", license_code)
      .maybeSingle();

    if (error) throw error;
    if (!data) return fail(res, "License code not found", 404);
    if (data.status !== "active") {
      return fail(res, `License is ${data.status}`, 403);
    }

    // PROGRAM TYPE BINDING
    // Hanya program yang sudah terdaftar yang boleh dipakai. Dulu program
    // baru otomatis ditambahkan -> siapa pun bisa memperluas binding.
    if (data.program_type) {
      const pts = parseProgramTypes(data.program_type);
      if (pts.length > 0 && (!program_type || !pts.includes(program_type))) {
        return fail(res, "License is bound to a different program", 403);
      }
    }

    // LOGIKA PENGIKATAN HWID — dipisah per pool:
    // - Nihongo Master: pool sendiri, maksimal max(2, hwid_slots) device
    // - Program lain: pool bersama, maksimal hwid_slots device (tidak bisa dibuka berbarengan antar program lain)
    const maxSlots = data.hwid_slots || 1;
    const pools = parseHwidPools(data.hwid);
    const isNihongo = program_type === "Nihongo Master";
    const pool = isNihongo ? pools.nihongo : pools.others;
    const poolMax = isNihongo ? Math.max(2, maxSlots) : maxSlots;

    const alreadyBound = pools.nihongo.includes(hwid) || pools.others.includes(hwid);
    if (!alreadyBound) {
      if (pool.length >= poolMax) {
        return fail(res, "License is already in use on another device", 403);
      }
      pool.push(hwid);
    }

    const updateFields = { hwid: formatHwidPools(pools) };
    if (!data.program_type && program_type) {
      updateFields.program_type = formatProgramTypes([program_type]);
    }
    await getSupabase()
      .from("licenses")
      .update(updateFields)
      .eq("license_code", license_code);

    const now = new Date();
    const expires = new Date(data.expires_at);

    if (now > expires) {
      await getSupabase()
        .from("licenses")
        .update({ status: "expired" })
        .eq("license_code", license_code);
      return fail(res, "License has expired", 403);
    }

    await getSupabase()
      .from("licenses")
      .update({ last_used_at: now.toISOString() })
      .eq("license_code", license_code);

    return ok(res, {
      membership_type: data.membership_type,
      expires_at: data.expires_at,
      owner: data.owner,
      program_type: data.program_type,
      hwid_slots: data.hwid_slots || 1
    });
  } catch (err) {
    console.error("[api]", err);
    return fail(res, "Internal error", 500);
  }
});

/* ---------- PUBLIC: progress (sync) ---------- */

app.get("/api/progress", progressLimiter, async (req, res) => {
  try {
    const { license_code } = req.query;
    if (!license_code) return fail(res, "license_code is required");
    if (!isValidLicenseCode(license_code)) return fail(res, "Invalid license code format");

    const { data: lic, error: licErr } = await getSupabase()
      .from("licenses")
      .select("license_code, status")
      .eq("license_code", license_code)
      .maybeSingle();
    if (licErr) throw licErr;
    if (!lic || lic.status !== "active") return fail(res, "License not active", 403);

    const { data, error } = await getSupabase()
      .from("user_progress")
      .select("progress, marked_words, bunpou_understand, completed_levels")
      .eq("license_code", license_code)
      .maybeSingle();

    if (error) throw error;

    return ok(res, {
      progress: data?.progress || {},
      marked_words: data?.marked_words || {},
      bunpou_understand: data?.bunpou_understand || {},
      completed_levels: data?.completed_levels || {}
    });
  } catch (err) {
    console.error("[api]", err);
    return fail(res, "Internal error", 500);
  }
});

app.post("/api/progress", progressLimiter, async (req, res) => {
  try {
    const { license_code, progress, marked_words, bunpou_understand, completed_levels } = req.body;
    if (!license_code) return fail(res, "license_code is required");
    if (!isValidLicenseCode(license_code)) return fail(res, "Invalid license code format");

    const { data: lic, error: licErr } = await getSupabase()
      .from("licenses")
      .select("license_code, status")
      .eq("license_code", license_code)
      .maybeSingle();
    if (licErr) throw licErr;
    if (!lic || lic.status !== "active") return fail(res, "License not active", 403);

    for (const [k, v] of Object.entries({ progress, marked_words, bunpou_understand, completed_levels })) {
      if (v !== undefined && (typeof v !== "object" || v === null)) {
        return fail(res, `${k} must be an object`);
      }
    }

    const upsertData = { license_code, updated_at: new Date().toISOString() };
    if (progress !== undefined) upsertData.progress = progress;
    if (marked_words !== undefined) upsertData.marked_words = marked_words;
    if (bunpou_understand !== undefined) upsertData.bunpou_understand = bunpou_understand;
    if (completed_levels !== undefined) upsertData.completed_levels = completed_levels;

    const { data: existing } = await getSupabase()
      .from("user_progress")
      .select("id")
      .eq("license_code", license_code)
      .maybeSingle();

    if (existing) {
      const { error } = await getSupabase()
        .from("user_progress")
        .update(upsertData)
        .eq("license_code", license_code);
      if (error) throw error;
    } else {
      const { error } = await getSupabase()
        .from("user_progress")
        .insert(upsertData);
      if (error) throw error;
    }

    return ok(res, { message: "Progress saved" });
  } catch (err) {
    console.error("[api]", err);
    return fail(res, "Internal error", 500);
  }
});

/* ---------- PUBLIC: leaderboard (peringkat) ---------- */

app.get("/api/leaderboard", async (req, res) => {
  try {
    const { data: licenses, error: licErr } = await getSupabase()
      .from("licenses")
      .select("license_code, owner, program_type");
    if (licErr) throw licErr;

    const { data: rows, error: progErr } = await getSupabase()
      .from("user_progress")
      .select("license_code, progress");
    if (progErr) throw progErr;

    const progressByCode = {};
    for (const row of rows || []) {
      progressByCode[row.license_code] = row.progress || {};
    }

    const merged = (licenses || [])
      .filter((lic) => parseProgramTypes(lic.program_type).includes("Nihongo Master"))
      .map((lic) => {
        const p = progressByCode[lic.license_code] || {};
        return {
          license_code: lic.license_code,
          owner: lic.owner || "Anonymous",
          streak: p.streak || 0,
          bestScore: p.bestScore || 0
        };
      })
      .sort((a, b) => (b.streak - a.streak) || (b.bestScore - a.bestScore))
      .slice(0, 50)
      .map((entry, i) => ({ rank: i + 1, owner: entry.owner, streak: entry.streak, bestScore: entry.bestScore }));

    return ok(res, { leaderboard: merged });
  } catch (err) {
    console.error("[api]", err);
    return fail(res, "Internal error", 500);
  }
});

/* ---------- PUBLIC: generate-trial ---------- */

app.post("/api/generate-trial", trialLimiter, async (req, res) => {
  try {
    let license_code;
    let attempts = 0;

    while (true) {
      license_code = `TRIAL-${randomGroup()}-${randomGroup()}-${randomGroup()}`;
      const { data } = await getSupabase()
        .from("licenses")
        .select("id")
        .eq("license_code", license_code)
        .maybeSingle();

      if (!data) break;
      if (++attempts > 10) {
        return fail(res, "Could not generate unique code", 500);
      }
    }

    const trialMinutes = Math.max(1, Math.min(43200, parseInt(req.body.trial_minutes) || 60));
    const expires_at = new Date(Date.now() + trialMinutes * 60000).toISOString();
    const trialData = {
      license_code,
      membership_type: "trial",
      expires_at,
      status: "active",
      hwid: null // Trial awal belum terikat HWID
    };
    const { owner: trialOwner, program_type: trialProgram } = req.body;
    if (trialOwner != null) trialData.owner = cleanText(trialOwner, 120);
    if (trialProgram != null) trialData.program_type = formatProgramTypes([trialProgram]);
    const { error } = await getSupabase().from("licenses").insert(trialData);

    if (error) throw error;

    return ok(res, { license_code, expires_at });
  } catch (err) {
    console.error("[api]", err);
    return fail(res, "Internal error", 500);
  }
});

/* ---------- ADMIN: list-licenses ---------- */

app.get("/api/licenses", adminAuth, adminLimiter, async (req, res) => {
  try {
    const { data, error } = await getSupabase()
      .from("licenses")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return ok(res, { data });
  } catch (err) {
    console.error("[api]", err);
    return fail(res, "Internal error", 500);
  }
});

/* ---------- ADMIN: generate-code ---------- */

app.post("/api/generate-code", adminAuth, adminLimiter, async (req, res) => {
  try {
    const { membership_type, duration_days, phone, program_type, hwid_slots } = req.body;
    const { owner } = req.body;

    if (!isValidMembershipType(membership_type)) {
      return fail(res, "Invalid membership type");
    }

    if (membership_type !== "lifetime" && !isValidDuration(duration_days)) {
      return fail(res, "Duration must be between 1 and 3650 days");
    }

    const prefix =
      membership_type === "weekly" ? "WL" :
      membership_type === "monthly" ? "ML" :
      membership_type === "yearly" ? "YL" :
      "LT";

    const phoneStr = phone != null ? String(phone).trim().replace(/\s+/g, "_").replace(/[^A-Za-z0-9@._-]/g, "") : "";
    const useEZ = phoneStr !== "";

    let license_code;

    if (useEZ) {
      license_code = `${prefix}-${phoneStr}`;
      const newExpiry =
        membership_type === "lifetime"
          ? new Date(Date.now() + 36500 * 86400000).toISOString()
          : new Date(Date.now() + duration_days * 86400000).toISOString();

      const { data: existing } = await getSupabase()
        .from("licenses")
        .select("id, expires_at")
        .eq("license_code", license_code)
        .maybeSingle();

      if (existing) {
        const finalExpiry =
          new Date(newExpiry) > new Date(existing.expires_at)
            ? newExpiry
            : existing.expires_at;

        const updateData = { membership_type, expires_at: finalExpiry };
        if (owner != null) updateData.owner = cleanText(owner, 120);
        if (program_type != null) updateData.program_type = formatProgramTypes([program_type]);
        if (hwid_slots != null) updateData.hwid_slots = Math.max(1, Math.min(50, parseInt(hwid_slots) || 1));
        await getSupabase()
          .from("licenses")
          .update(updateData)
          .eq("license_code", license_code);

        const slots = updateData.hwid_slots || 1;
        return ok(res, { license_code, expires_at: finalExpiry, hwid_slots: slots });
      }

      const insertData = {
        license_code,
        membership_type,
        expires_at: newExpiry,
        status: "active",
        hwid: null,
      };
      if (owner != null) insertData.owner = cleanText(owner, 120);
      if (program_type != null) insertData.program_type = formatProgramTypes([program_type]);
      if (hwid_slots != null) insertData.hwid_slots = Math.max(1, Math.min(50, parseInt(hwid_slots) || 1));
      const { error } = await getSupabase().from("licenses").insert(insertData);

      if (error) throw error;
      const slots2 = insertData.hwid_slots || 1;
      return ok(res, { license_code, expires_at: newExpiry, hwid_slots: slots2 });
    }

    let attempts = 0;
    while (true) {
      license_code = `${prefix}-${randomGroup()}-${randomGroup()}-${randomGroup()}`;
      const { data } = await getSupabase()
        .from("licenses")
        .select("id")
        .eq("license_code", license_code)
        .maybeSingle();

      if (!data) break;
      if (++attempts > 10) {
        return fail(res, "Could not generate unique code", 500);
      }
    }

    const expires_at =
      membership_type === "lifetime"
        ? new Date(Date.now() + 36500 * 86400000).toISOString()
        : new Date(Date.now() + duration_days * 86400000).toISOString();

    const insertData = {
      license_code,
      membership_type,
      expires_at,
      status: "active",
      hwid: null,
    };
    if (owner != null) insertData.owner = cleanText(owner, 120);
    if (program_type != null) insertData.program_type = formatProgramTypes([program_type]);
    if (hwid_slots != null) insertData.hwid_slots = Math.max(1, Math.min(50, parseInt(hwid_slots) || 1));
    const { error } = await getSupabase().from("licenses").insert(insertData);

    if (error) throw error;
    const slots3 = insertData.hwid_slots || 1;
    return ok(res, { license_code, expires_at, hwid_slots: slots3 });
  } catch (err) {
    console.error("[api]", err);
    return fail(res, "Internal error", 500);
  }
});

/* ---------- ADMIN: extend-license ---------- */

app.post("/api/extend-license", adminAuth, adminLimiter, async (req, res) => {
  try {
    const { license_code, duration_days, owner: extOwner } = req.body;

    if (!license_code || !isValidLicenseCode(license_code)) {
      return fail(res, "Invalid license code format");
    }

    if (!isValidDuration(duration_days)) {
      return fail(res, "Duration must be between 1 and 3650 days");
    }

    const { data: existing, error: fetchError } = await getSupabase()
      .from("licenses")
      .select("id, expires_at, status")
      .eq("license_code", license_code)
      .maybeSingle();

    if (fetchError) throw fetchError;
    if (!existing) return fail(res, "License code not found", 404);

    const currentExpiry = new Date(existing.expires_at);
    const now = new Date();
    const base = currentExpiry > now ? currentExpiry : now;
    const newExpiry = new Date(
      base.getTime() + duration_days * 86400000
    ).toISOString();

    const extData = {
      expires_at: newExpiry,
      last_used_at: now.toISOString(),
      status: "active",
    };
    if (extOwner != null) extData.owner = cleanText(extOwner, 120);
    if (req.body.program_type !== undefined) extData.program_type = formatProgramTypes([req.body.program_type]);
    const { error: updateError } = await getSupabase()
      .from("licenses")
      .update(extData)
      .eq("license_code", license_code);

    if (updateError) throw updateError;

    return ok(res, { license_code, expires_at: newExpiry });
  } catch (err) {
    console.error("[api]", err);
    return fail(res, "Internal error", 500);
  }
});

/* ---------- ADMIN: suspend-license (toggle) ---------- */

app.post("/api/suspend-license", adminAuth, adminLimiter, async (req, res) => {
  try {
    const { license_code } = req.body;

    if (!license_code || !isValidLicenseCode(license_code)) {
      return fail(res, "Invalid license code format");
    }

    const { data: existing, error: fetchError } = await getSupabase()
      .from("licenses")
      .select("id, status")
      .eq("license_code", license_code)
      .maybeSingle();

    if (fetchError) throw fetchError;
    if (!existing) return fail(res, "License code not found", 404);

    const newStatus =
      existing.status === "suspended" ? "active" : "suspended";

    const { error } = await getSupabase()
      .from("licenses")
      .update({ status: newStatus })
      .eq("license_code", license_code);

    if (error) throw error;

    return ok(res, {
      license_code,
      status: newStatus,
      message: `License ${newStatus === "active" ? "unsuspended" : "suspended"}`,
    });
  } catch (err) {
    console.error("[api]", err);
    return fail(res, "Internal error", 500);
  }
});

/* ---------- ADMIN: reset-hwid (BARU) ---------- */

app.post("/api/reset-hwid", adminAuth, adminLimiter, async (req, res) => {
  try {
    const { license_code } = req.body;

    if (!license_code || !isValidLicenseCode(license_code)) {
      return fail(res, "Invalid license code format");
    }

    const { error } = await getSupabase()
      .from("licenses")
      .update({ hwid: null })
      .eq("license_code", license_code);

    if (error) throw error;

    return ok(res, { message: "HWID reset successfully" });
  } catch (err) {
    console.error("[api]", err);
    return fail(res, "Internal error", 500);
  }
});

/* ---------- ADMIN: update-license (program_type, owner, hwid_slots) ---------- */

app.post("/api/update-license", adminAuth, adminLimiter, async (req, res) => {
  try {
    const { license_code, program_type, program_types, owner, hwid_slots } = req.body;

    if (!license_code || !isValidLicenseCode(license_code)) {
      return fail(res, "Invalid license code format");
    }

    const { data: existing, error: fetchError } = await getSupabase()
      .from("licenses")
      .select("id, program_type")
      .eq("license_code", license_code)
      .maybeSingle();

    if (fetchError) throw fetchError;
    if (!existing) return fail(res, "License code not found", 404);

    const updateData = {};
    if (owner !== undefined) updateData.owner = cleanText(owner, 120);
    if (hwid_slots !== undefined) {
      updateData.hwid_slots = Math.max(1, Math.min(50, parseInt(hwid_slots, 10) || 1));
    }

    if (program_types !== undefined) {
      // Replace with full array
      updateData.program_type = formatProgramTypes(program_types);
    } else if (program_type !== undefined) {
      // Add single program type to existing
      const current = parseProgramTypes(existing.program_type);
      if (program_type === "") {
        // Clear all
        updateData.program_type = null;
      } else {
        if (!current.includes(program_type)) current.push(program_type);
        updateData.program_type = formatProgramTypes(current);
      }
    }

    if (Object.keys(updateData).length === 0) {
      return ok(res, { message: "Nothing to update" });
    }

    const { error } = await getSupabase()
      .from("licenses")
      .update(updateData)
      .eq("license_code", license_code);

    if (error) throw error;

    return ok(res, { message: "License updated" });
  } catch (err) {
    console.error("[api]", err);
    return fail(res, "Internal error", 500);
  }
});

/* ---------- ADMIN: delete-license ---------- */

app.delete("/api/licenses", adminAuth, adminLimiter, async (req, res) => {
  try {
    const { license_code } = req.body;

    if (!license_code || !isValidLicenseCode(license_code)) {
      return fail(res, "Invalid license code format");
    }

    const { data: existing, error: fetchError } = await getSupabase()
      .from("licenses")
      .select("id")
      .eq("license_code", license_code)
      .maybeSingle();

    if (fetchError) throw fetchError;
    if (!existing) return fail(res, "License code not found", 404);

    const { error } = await getSupabase()
      .from("licenses")
      .delete()
      .eq("license_code", license_code);

    if (error) throw error;

    return ok(res, { message: "License deleted" });
  } catch (err) {
    console.error("[api]", err);
    return fail(res, "Internal error", 500);
  }
});

/* ---------- PUBLIC: check-update ---------- */

app.get("/api/check-update", async (req, res) => {
  try {
    const program = req.query.program || "Piano";

    const { data, error } = await getSupabase()
      .from('program_types')
      .select('latest_version, discord_link')
      .eq('name', program)
      .maybeSingle();

    if (error) throw error;

    return ok(res, {
      latest_version: data?.latest_version || "1.0.0",
      update_link: data?.discord_link || "https://discord.gg/NQAnnRZcAx",
      program,
    });
  } catch (err) {
    return ok(res, {
      latest_version: "1.0.0",
      update_link: "https://discord.gg/NQAnnRZcAx"
    });
  }
});

/* ---------- ADMIN: program types CRUD ---------- */

app.get("/api/programs", adminAuth, adminLimiter, async (req, res) => {
  try {
    const { data, error } = await getSupabase()
      .from('program_types')
      .select('*')
      .order('name');

    if (error) throw error;
    return ok(res, { programs: data || [] });
  } catch (err) {
    console.error("[api]", err);
    return fail(res, "Internal error", 500);
  }
});

app.post("/api/programs", adminAuth, adminLimiter, async (req, res) => {
  try {
    const { name, color, latest_version, discord_link } = req.body;
    if (!name || !name.trim()) return fail(res, "Name is required");

    const { data, error } = await getSupabase()
      .from('program_types')
      .insert({ name: name.trim(), color: color || '#8b5cf6', latest_version: latest_version || '1.0.0', discord_link: discord_link || '' })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') return fail(res, "Program type already exists");
      throw error;
    }
    return ok(res, { program: data }, 201);
  } catch (err) {
    console.error("[api]", err);
    return fail(res, "Internal error", 500);
  }
});

app.put("/api/programs/:id", adminAuth, adminLimiter, async (req, res) => {
  try {
    const { name, color, latest_version, discord_link } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name.trim();
    if (color !== undefined) updates.color = color;
    if (latest_version !== undefined) updates.latest_version = latest_version;
    if (discord_link !== undefined) updates.discord_link = discord_link;

    const { data, error } = await getSupabase()
      .from('program_types')
      .update(updates)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) {
      if (error.code === '23505') return fail(res, "Program type already exists");
      throw error;
    }
    if (!data) return fail(res, "Program type not found", 404);
    return ok(res, { program: data });
  } catch (err) {
    console.error("[api]", err);
    return fail(res, "Internal error", 500);
  }
});

app.delete("/api/programs/:id", adminAuth, adminLimiter, async (req, res) => {
  try {
    const { data: program, error: fetchError } = await getSupabase()
      .from('program_types')
      .select('name')
      .eq('id', req.params.id)
      .single();

    if (fetchError) return fail(res, "Program type not found", 404);

    // Check if any licenses use this program
    const { data: used, error: usedError } = await getSupabase()
      .from('licenses')
      .select('id')
      .ilike('program_type', `%${program.name}%`)
      .limit(1);

    if (!usedError && used && used.length > 0) {
      return fail(res, `Cannot delete: licenses still use "${program.name}"`, 400);
    }

    const { error } = await getSupabase()
      .from('program_types')
      .delete()
      .eq('id', req.params.id);

    if (error) throw error;
    return ok(res, { message: "Program type deleted" });
  } catch (err) {
    console.error("[api]", err);
    return fail(res, "Internal error", 500);
  }
});

/* ---------- ADMIN: get settings ---------- */

app.get("/api/admin/settings", adminAuth, adminLimiter, async (req, res) => {
  try {
    const [appRes, progRes] = await Promise.all([
      getSupabase().from('app_settings').select('setting_name, setting_value'),
      getSupabase().from('program_types').select('*').order('name'),
    ]);

    if (appRes.error) throw appRes.error;
    if (progRes.error) throw progRes.error;

    let settings = {};
    if (appRes.data) {
      appRes.data.forEach(item => {
        settings[item.setting_name] = item.setting_value;
      });
    }

    return ok(res, { settings, programs: progRes.data || [] });
  } catch (err) {
    console.error("[api]", err);
    return fail(res, "Internal error", 500);
  }
});

/* ---------- ADMIN: update settings ---------- */

app.post("/api/admin/update-settings", adminAuth, adminLimiter, async (req, res) => {
  try {
    for (const [key, value] of Object.entries(req.body)) {
      if (key.endsWith("_version")) {
        const name = key.slice(0, -8);
        await getSupabase().from('program_types').update({ latest_version: value }).eq('name', name);
      } else if (key.endsWith("_link")) {
        const name = key.slice(0, -5);
        await getSupabase().from('program_types').update({ discord_link: value }).eq('name', name);
      }
    }

    return ok(res, { message: "App settings updated successfully" });
  } catch (err) {
    console.error("[api]", err);
    return fail(res, "Internal error", 500);
  }
});

/* ---------- ADMIN: auto-cleanup (delete expired + generate trial) ---------- */

// Handler bersama untuk cleanup manual (admin) dan cron (CRON_SECRET).
async function autoCleanupHandler(req, res) {
  try {
    const result = await runAutoCleanup();
    if (result.error) return fail(res, result.error, 500);

    return ok(res, {
      deleted_count: result.deletedCount,
      generated_code: result.generatedCode,
      expires_at: result.expiresAt,
      interval_days: result.intervalDays,
      message: `Deleted ${result.deletedCount} expired license(s) & generated trial: ${result.generatedCode} (${result.intervalDays}-day interval)`,
    });
  } catch (err) {
    console.error("[api]", err);
    return fail(res, "Internal error", 500);
  }
}

app.post("/api/auto-cleanup", adminAuth, adminLimiter, autoCleanupHandler);

// Dipanggil oleh Vercel Cron (Authorization: Bearer $CRON_SECRET).
app.all("/api/cron/auto-cleanup", cronAuth, autoCleanupHandler);

/* ---------- auto-cleanup status & settings ---------- */

app.get("/api/auto-cleanup/status", adminAuth, adminLimiter, async (req, res) => {
  try {
    const { intervalDays, lastRun } = await getAutoCleanupSettings();

    let nextRun = null;
    let remainingMs = 0;

    if (lastRun) {
      const last = new Date(lastRun).getTime();
      nextRun = new Date(last + intervalDays * 86400000).toISOString();
      remainingMs = Math.max(0, new Date(nextRun).getTime() - Date.now());
    }

    return ok(res, {
      interval_days: intervalDays,
      last_run: lastRun,
      next_run: nextRun,
      remaining_ms: remainingMs,
    });
  } catch (err) {
    console.error("[api]", err);
    return fail(res, "Internal error", 500);
  }
});

app.post("/api/auto-cleanup/settings", adminAuth, adminLimiter, async (req, res) => {
  try {
    const { interval_days } = req.body;
    const days = Math.max(1, Math.min(365, parseInt(interval_days) || 3));

    const { error } = await upsertSetting('auto_cleanup_interval_days', String(days));
    if (error) throw error;

    // Start countdown immediately if cleanup has never run
    const { data: lastRunRow } = await getSupabase()
      .from('app_settings')
      .select('setting_value')
      .eq('setting_name', 'auto_cleanup_last_run')
      .maybeSingle();

    if (!lastRunRow) {
      await upsertSetting('auto_cleanup_last_run', new Date().toISOString());
    }

    return ok(res, {
      interval_days: days,
      message: `Auto-cleanup interval set to ${days} day(s)`,
    });
  } catch (err) {
    console.error("[api]", err);
    return fail(res, "Internal error", 500);
  }
});

/* ---------- serve static frontend ---------- */

app.use(express.static("frontend/dist"));

/* ---------- start / export ---------- */

const PORT = process.env.PORT || 3000;
const isVercel = process.env.VERCEL === "1";

if (!isVercel) {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });

  // Auto cleanup & trial generation every minute (runs when countdown expires)
  cron.schedule("* * * * *", async () => {
    try {
      const { intervalDays, lastRun } = await getAutoCleanupSettings();
      const now = Date.now();

      if (lastRun) {
        const elapsed = now - new Date(lastRun).getTime();
        if (elapsed < intervalDays * 86400000) {
          return;
        }
      }

      console.log(`[Cron] Running cleanup (${intervalDays}-day interval)...`);
      const result = await runAutoCleanup();
      if (result.error) {
        console.error("[Cron] Cleanup error:", result.error);
      } else {
        console.log(`[Cron] Deleted ${result.deletedCount} expired, generated trial: ${result.generatedCode}`);
      }
    } catch (err) {
      console.error("[Cron] Error:", err.message);
    }
  });
}

export default app;