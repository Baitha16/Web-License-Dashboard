import { useState, useEffect, useMemo, useCallback } from "react";
import { api, clearApiKey } from "../lib/api";
import { useTheme } from "../lib/theme";
import { VIEW_META } from "../lib/navigation";
import Icon from "./Icon";
import Sidebar from "./Sidebar";
import Toast from "./Toast";
import StatsBar from "./StatsBar";
import Toolbar from "./Toolbar";
import LicenseTable from "./LicenseTable";
import { ConfirmModal, PromptModal } from "./Modals";

export default function Dashboard({ onLogout }) {
  const { dark, toggle: toggleTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [licenses, setLicenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [type, setType] = useState("monthly");
  const [days, setDays] = useState(30);
  const [phone, setPhone] = useState("");
  const [owner, setOwner] = useState("");
  const [programType, setProgramType] = useState("");
  const [trialMinutes, setTrialMinutes] = useState(60);
  const [trialProgramType, setTrialProgramType] = useState("");
  const [hwidSlots, setHwidSlots] = useState(1);
  const [search, setSearch] = useState("");
  const [programs, setPrograms] = useState([]);
  const [programSettings, setProgramSettings] = useState({});
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [autoCleanupStatus, setAutoCleanupStatus] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const [promptState, setPromptState] = useState(null);

  const add = useCallback((text, err = false) => {
    const id = Date.now() + Math.random();
    setToasts((p) => [...p, { id, text, err }]);
    setTimeout(() => setToasts((p) => p.filter((t) => t.id !== id)), 3000);
  }, []);

  const confirm = useCallback((msg, danger = false) => {
    return new Promise((resolve) => {
      setConfirmState({ msg, danger, resolve });
    });
  }, []);

  const prompt = useCallback((msg, def = "", opts = {}) => {
    return new Promise((resolve) => {
      setPromptState({ msg, def: String(def), ...opts, resolve });
    });
  }, []);

  const changeType = (t) => {
    setType(t);
    if (t === "monthly") setDays(30);
    else if (t === "weekly") setDays(7);
    else if (t === "yearly") setDays(365);
    else if (t === "trial") setTrialMinutes(60);
  };

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const d = await api("/api/licenses");
      if (d.success) setLicenses(d.data);
      else if (!silent) add(d.error, true);
    } catch (e) {
      if (!silent) add(e.message, true);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [add]);

  const loadPrograms = useCallback(async () => {
    try {
      const d = await api("/api/programs");
      if (d.success && d.programs) {
        setPrograms(d.programs);
        const settings = {};
        d.programs.forEach((p) => {
          settings[p.name] = {
            latest_version: p.latest_version || "",
            discord_link: p.discord_link || "",
          };
        });
        setProgramSettings(settings);
        if (d.programs.length > 0) {
          setProgramType((prev) =>
            d.programs.some((p) => p.name === prev) ? prev : d.programs[0].name
          );
          setTrialProgramType((prev) =>
            d.programs.some((p) => p.name === prev) ? prev : d.programs[0].name
          );
        }
      }
    } catch (_) {}
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const d = await api("/api/admin/settings");
      if (d.success && d.programs) {
        setPrograms(d.programs);
        const settings = {};
        d.programs.forEach((p) => {
          settings[p.name] = {
            latest_version: p.latest_version || "",
            discord_link: p.discord_link || "",
          };
        });
        setProgramSettings(settings);
      }
    } catch (_) {}
  }, []);

  const loadAutoCleanupStatus = useCallback(async () => {
    try {
      const d = await api("/api/auto-cleanup/status");
      if (d.success) setAutoCleanupStatus(d);
    } catch (_) {}
  }, []);

  const saveCleanupSettings = async (intervalDays) => {
    try {
      const d = await api("/api/auto-cleanup/settings", {
        method: "POST",
        body: JSON.stringify({ interval_days: intervalDays }),
      });
      if (d.success) add(`Cleanup interval: ${d.interval_days} day(s)`);
      else add(d.error, true);
      loadAutoCleanupStatus();
    } catch (e) {
      add(e.message, true);
    }
  };

  const saveSettings = async () => {
    setSettingsSaving(true);
    try {
      const body = {};
      programs.forEach((p) => {
        const s = programSettings[p.name] || {};
        body[`${p.name}_version`] = s.latest_version || "";
        body[`${p.name}_link`] = s.discord_link || "";
      });
      const d = await api("/api/admin/update-settings", {
        method: "POST",
        body: JSON.stringify(body),
      });
      if (d.success) add("Settings saved");
      else add(d.error, true);
    } catch (e) {
      add(e.message, true);
    } finally {
      setSettingsSaving(false);
    }
  };

  useEffect(() => {
    load();
    loadSettings();
    loadPrograms();
    loadAutoCleanupStatus();
    const id = setInterval(() => load(true), 10000);
    const id2 = setInterval(() => loadAutoCleanupStatus(), 1000);
    return () => {
      clearInterval(id);
      clearInterval(id2);
    };
  }, [load, loadSettings, loadPrograms, loadAutoCleanupStatus]);

  function isExpired(l) {
    return (
      l.membership_type !== "lifetime" &&
      l.expires_at &&
      new Date(l.expires_at).getTime() <= Date.now()
    );
  }

  const stats = useMemo(() => {
    const s = { total: licenses.length, active: 0, expired: 0, suspended: 0 };
    licenses.forEach((l) => {
      if (l.status === "suspended") s.suspended++;
      else if (isExpired(l)) s.expired++;
      else s.active++;
    });
    return s;
  }, [licenses]);

  const generate = async () => {
    const body = { membership_type: type };
    if (type !== "lifetime") body.duration_days = +days;
    if (phone.trim()) body.phone = phone.trim();
    if (owner.trim()) body.owner = owner.trim();
    if (programType.trim()) body.program_type = programType.trim();
    if (hwidSlots > 1) body.hwid_slots = hwidSlots;
    try {
      const d = await api("/api/generate-code", {
        method: "POST",
        body: JSON.stringify(body),
      });
      if (d.success) add(`Generated: ${d.license_code}`);
      else add(d.error, true);
      load();
    } catch (e) {
      add(e.message, true);
    }
  };

  const genTrial = async () => {
    try {
      const body = { trial_minutes: trialMinutes };
      if (trialProgramType.trim()) body.program_type = trialProgramType.trim();
      const d = await api("/api/generate-trial", {
        method: "POST",
        body: JSON.stringify(body),
      });
      const hrs = Math.floor(trialMinutes / 60);
      const mins = trialMinutes % 60;
      const label = hrs > 0 ? `${hrs}h${mins > 0 ? ` ${mins}m` : ""}` : `${mins}m`;
      if (d.success) add(`Trial (${label}): ${d.license_code}`);
      else add(d.error, true);
      load();
    } catch (e) {
      add(e.message, true);
    }
  };

  // Actions sent down to LicenseTable.
  const act = async (code, endpoint, successMsg) => {
    if (endpoint === "delete-license") {
      const ok = await confirm(`Delete license ${code}? This cannot be undone.`, true);
      if (!ok) return;
    }
    if (endpoint === "suspend-license") {
      const ok = await confirm(`Toggle suspend for license ${code}?`, false);
      if (!ok) return;
    }
    if (endpoint === "reset-hwid") {
      const ok = await confirm(
        `Reset HWID limit for license ${code}? This allows the user to log in on a new PC.`,
        false
      );
      if (!ok) return;
    }

    let body = { license_code: code };
    if (endpoint === "update-program") {
      const existing = licenses.find((l) => l.license_code === code)?.program_type;
      let def = "[]";
      if (existing) {
        try {
          def = existing.startsWith("[") ? existing : JSON.stringify([existing]);
        } catch {
          def = "[]";
        }
      }
      const opts = programs.map((p) => p.name);
      if (opts.length === 0) {
        add("No program types configured", true);
        return;
      }
      const d = await prompt(`Program types for ${code}`, def, {
        label: "Select programs",
        buttonLabel: "Save",
        options: opts,
        multiple: true,
      });
      if (d === null) return;
      body.program_types = d;
    }
    if (endpoint === "update-owner") {
      const d = await prompt(`Owner for ${code}`, "", {
        label: "Owner name",
        inputType: "text",
        buttonLabel: "Save",
      });
      if (d === null) return;
      body.owner = d;
    }
    if (endpoint === "extend-license") {
      const d = await prompt(`Extend license ${code}`, "30");
      if (!d) return;
      body.duration_days = +d;
    }
    try {
      const endpointMap = {
        "update-program": "update-license",
        "update-owner": "update-license",
      };
      const ep = endpoint === "delete-license" ? "licenses" : endpointMap[endpoint] || endpoint;
      const method = endpoint === "delete-license" ? "DELETE" : "POST";
      const d = await api(`/api/${ep}`, { method, body: JSON.stringify(body) });
      if (d.success) add(`${successMsg}: ${code}`);
      else add(d.error, true);
      load();
    } catch (e) {
      add(e.message, true);
    }
  };

  const runAutoCleanup = async () => {
    try {
      const d = await api("/api/auto-cleanup", { method: "POST" });
      if (d.success) add(d.message);
      else add(d.error, true);
      load();
    } catch (e) {
      add(e.message, true);
    }
  };

  const addProgram = async (name, color, version, link) => {
    try {
      const d = await api("/api/programs", {
        method: "POST",
        body: JSON.stringify({ name, color, latest_version: version, discord_link: link }),
      });
      if (d.success) {
        add(`Program "${name}" added`);
        loadPrograms();
      } else add(d.error, true);
    } catch (e) {
      add(e.message, true);
    }
  };

  const updateProgram = async (id, fields) => {
    try {
      const d = await api(`/api/programs/${id}`, {
        method: "PUT",
        body: JSON.stringify(fields),
      });
      if (d.success) {
        add("Program updated");
        loadPrograms();
      } else add(d.error, true);
    } catch (e) {
      add(e.message, true);
    }
  };

  const deleteProgram = async (id, name) => {
    const ok = await confirm(
      `Delete program "${name}"? Licenses using this program must be updated first.`,
      true
    );
    if (!ok) return;
    try {
      const d = await api(`/api/programs/${id}`, { method: "DELETE" });
      if (d.success) {
        add(`Program "${name}" deleted`);
        loadPrograms();
      } else add(d.error, true);
    } catch (e) {
      add(e.message, true);
    }
  };

  const handleLogout = () => {
    clearApiKey();
    onLogout();
  };

  const meta = VIEW_META[type] || VIEW_META.monthly;

  return (
    <div className="min-h-screen bg-canvas">
      <Toast toasts={toasts} />
      <ConfirmModal state={confirmState} close={() => setConfirmState(null)} />
      <PromptModal state={promptState} close={() => setPromptState(null)} />

      <Sidebar
        type={type}
        onChange={changeType}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onLogout={handleLogout}
      />

      <div className="flex min-h-screen flex-col lg:pl-rail">
        <header className="sticky top-0 z-30 border-b border-line bg-surface/85 backdrop-blur-xl">
          <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center gap-3 px-4 sm:px-6">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="-ml-1 rounded-lg p-2 text-muted transition-colors hover:bg-raised hover:text-ink lg:hidden"
            >
              <Icon name="menu" size={20} />
            </button>

            <div className="min-w-0 flex-1">
              <h1 className="truncate text-base font-semibold leading-tight text-ink">
                {meta.title}
              </h1>
              <p className="mt-0.5 truncate text-xs leading-tight text-muted">
                {stats.total} total licenses · {stats.active} active
              </p>
            </div>

            <div className="hidden items-center gap-2 rounded-full bg-success-soft px-3 py-1.5 text-xs font-medium text-success sm:inline-flex">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
              </span>
              Live
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              title={dark ? "Switch to light mode" : "Switch to dark mode"}
              className="rounded-control border border-line p-2 text-muted transition-colors hover:bg-raised hover:text-ink"
            >
              <Icon name={dark ? "sun" : "moon"} size={18} />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1600px] flex-1 space-y-4 px-4 py-5 sm:px-6">
          <StatsBar stats={stats} />

          <Toolbar
            type={type}
            days={days}
            onChangeDays={setDays}
            phone={phone}
            setPhone={setPhone}
            owner={owner}
            setOwner={setOwner}
            programType={programType}
            setProgramType={setProgramType}
            trialMinutes={trialMinutes}
            setTrialMinutes={setTrialMinutes}
            trialProgramType={trialProgramType}
            setTrialProgramType={setTrialProgramType}
            hwidSlots={hwidSlots}
            onHwidSlotsChange={setHwidSlots}
            search={search}
            setSearch={setSearch}
            onGenerate={generate}
            onTrial={genTrial}
            loading={loading}
            programs={programs}
            programSettings={programSettings}
            onProgramSettingsChange={setProgramSettings}
            onSaveSettings={saveSettings}
            settingsSaving={settingsSaving}
            onAddProgram={addProgram}
            onUpdateProgram={updateProgram}
            onDeleteProgram={deleteProgram}
            cleanupIntervalDays={autoCleanupStatus?.interval_days ?? 3}
            onSaveCleanupSettings={saveCleanupSettings}
            autoCleanupStatus={autoCleanupStatus}
            onRunAutoCleanup={runAutoCleanup}
          />

          <section>
            <div className="mb-2.5 flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-ink">License registry</h2>
              <span className="text-xs text-muted tabular-nums">
                {stats.total} records
              </span>
            </div>

            {loading ? (
              <div className="panel space-y-3 p-5" aria-label="Loading licenses">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="flex items-center gap-4">
                    <div className="h-4 w-32 animate-pulse rounded bg-raised" />
                    <div className="h-4 w-20 animate-pulse rounded bg-raised" />
                    <div className="hidden h-4 w-24 animate-pulse rounded bg-raised sm:block" />
                    <div className="ml-auto hidden h-4 w-16 animate-pulse rounded bg-raised sm:block" />
                  </div>
                ))}
              </div>
            ) : (
              <LicenseTable
                licenses={licenses}
                search={search}
                add={add}
                onAct={act}
                programs={programs}
              />
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
