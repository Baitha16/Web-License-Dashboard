import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { VIEW_META } from "../lib/navigation";
import Icon from "./Icon";

export default function Toolbar({
  type,
  days,
  onChangeDays,
  phone,
  setPhone,
  owner,
  setOwner,
  programType,
  setProgramType,
  trialMinutes,
  setTrialMinutes,
  trialProgramType,
  setTrialProgramType,
  hwidSlots,
  onHwidSlotsChange,
  search,
  setSearch,
  onGenerate,
  onTrial,
  loading,
  programs,
  programSettings,
  onProgramSettingsChange,
  onSaveSettings,
  settingsSaving,
  onAddProgram,
  onUpdateProgram,
  onDeleteProgram,
  cleanupIntervalDays,
  onSaveCleanupSettings,
  autoCleanupStatus,
  onRunAutoCleanup,
}) {
  const [cleanupDays, setCleanupDays] = useState(cleanupIntervalDays);
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState("#8b5cf6");
  const [newVersion, setNewVersion] = useState("1.0.0");
  const [newLink, setNewLink] = useState("");

  useEffect(() => setCleanupDays(cleanupIntervalDays), [cleanupIntervalDays]);

  useEffect(() => {
    if (programs.length > 0) {
      if (!programType || !programs.some((p) => p.name === programType)) {
        setProgramType(programs[0].name);
      }
      if (!trialProgramType || !programs.some((p) => p.name === trialProgramType)) {
        setTrialProgramType(programs[0].name);
      }
    }
  }, [programs]);

  const handleSettingChange = (progName, field, value) => {
    onProgramSettingsChange((prev) => ({
      ...prev,
      [progName]: { ...(prev[progName] || {}), [field]: value },
    }));
  };

  const meta = VIEW_META[type] || VIEW_META.monthly;
  const isGenerate = ["monthly", "weekly", "yearly", "lifetime"].includes(type);

  return (
    <section className="panel animate-fade-up">
      <div className="flex items-start gap-3 border-b border-line px-4 py-3.5 sm:px-5">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
          <Icon name={meta.icon} size={18} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-ink">{meta.title}</h2>
          <p className="mt-0.5 text-xs text-muted">{meta.description}</p>
        </div>
        <div className="relative hidden w-full max-w-[260px] sm:block">
          <Icon
            name="search"
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search licenses..."
            aria-label="Search licenses"
            className="field pl-9"
          />
        </div>
      </div>

      <div className="p-4 sm:p-5">
        <div className="mb-3 sm:hidden">
          <div className="relative">
            <Icon
              name="search"
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search licenses..."
              aria-label="Search licenses"
              className="field pl-9"
            />
          </div>
        </div>

        {type === "programs" ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-3">
              {programs.map((p) => (
                <div
                  key={p.id}
                  className="min-w-[200px] flex-1 rounded-control border border-line bg-raised p-3"
                >
                  <div className="flex items-center gap-2">
                    <input
                      value={p.name}
                      onChange={(e) => onUpdateProgram(p.id, { name: e.target.value })}
                      aria-label="Program name"
                      className="field-sm min-w-0 flex-1 font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() => onDeleteProgram(p.id, p.name)}
                      title="Delete program"
                      className="rounded-lg p-1.5 text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                    >
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      type="color"
                      value={p.color}
                      onChange={(e) => onUpdateProgram(p.id, { color: e.target.value })}
                      aria-label="Program color"
                      className="h-8 w-9 cursor-pointer rounded-lg border border-line bg-surface p-0.5"
                    />
                    <input
                      value={p.color}
                      onChange={(e) => onUpdateProgram(p.id, { color: e.target.value })}
                      placeholder="#hex"
                      aria-label="Program hex color"
                      className="field-sm w-24 font-mono"
                    />
                  </div>
                </div>
              ))}
              {programs.length === 0 && (
                <p className="text-sm text-muted">No programs configured yet.</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-control border border-dashed border-line bg-raised/60 p-3">
              <span className="text-xs font-medium text-muted">Add program</span>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Name"
                className="field-sm w-28"
              />
              <input
                type="color"
                value={newColor}
                onChange={(e) => setNewColor(e.target.value)}
                aria-label="New program color"
                className="h-8 w-9 cursor-pointer rounded-lg border border-line bg-surface p-0.5"
              />
              <input
                value={newVersion}
                onChange={(e) => setNewVersion(e.target.value)}
                placeholder="1.0.0"
                className="field-sm w-20 font-mono"
              />
              <input
                value={newLink}
                onChange={(e) => setNewLink(e.target.value)}
                placeholder="Support link"
                className="field-sm w-40"
              />
              <button
                type="button"
                onClick={() => {
                  if (newName.trim()) {
                    onAddProgram(newName.trim(), newColor, newVersion, newLink);
                    setNewName("");
                    setNewColor("#8b5cf6");
                    setNewVersion("1.0.0");
                    setNewLink("");
                  }
                }}
                className="btn-primary"
              >
                <Icon name="plus" size={16} />
                Add
              </button>
            </div>
          </div>
        ) : type === "settings" ? (
          <div className="space-y-3">
            {programs.map((p) => {
              const s = programSettings[p.name] || {};
              return (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center gap-3 rounded-control border border-line bg-raised p-3"
                >
                  <span className="w-28 shrink-0 text-sm font-semibold text-ink">
                    {p.name}
                  </span>
                  <input
                    value={s.latest_version || ""}
                    onChange={(e) => handleSettingChange(p.name, "latest_version", e.target.value)}
                    placeholder="Latest version"
                    className="field w-32 font-mono"
                  />
                  <input
                    value={s.discord_link || ""}
                    onChange={(e) => handleSettingChange(p.name, "discord_link", e.target.value)}
                    placeholder="Support link"
                    className="field w-56 flex-1"
                  />
                </div>
              );
            })}
            <button
              type="button"
              onClick={onSaveSettings}
              disabled={settingsSaving}
              className="btn-secondary border-warning/30 text-warning hover:bg-warning-soft"
            >
              <Icon name="save" size={16} />
              {settingsSaving ? "Saving..." : "Save settings"}
            </button>
          </div>
        ) : type === "cleanup" ? (
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={cleanupDays}
                onChange={(e) =>
                  setCleanupDays(Math.max(1, Math.min(365, +e.target.value || 1)))
                }
                min="1"
                max="365"
                aria-label="Cleanup interval in days"
                className="field w-20 text-center font-mono"
              />
              <span className="text-xs text-muted">days</span>
              <button
                type="button"
                onClick={() => onSaveCleanupSettings(cleanupDays)}
                className="btn-secondary border-warning/30 text-warning hover:bg-warning-soft"
              >
                <Icon name="check" size={16} />
                Set
              </button>
            </div>
            {autoCleanupStatus && (() => {
              const remaining = autoCleanupStatus.next_run
                ? Math.max(0, new Date(autoCleanupStatus.next_run).getTime() - Date.now())
                : 0;
              const d = Math.floor(remaining / 86400000);
              const h = Math.floor((remaining % 86400000) / 3600000);
              const m = Math.floor((remaining % 3600000) / 60000);
              const s = Math.floor((remaining % 60000) / 1000);
              return (
                <div className="flex flex-wrap items-center gap-2 rounded-control bg-raised px-3 py-2">
                  <Icon name="clock" size={15} className="text-faint" />
                  <span className="font-mono text-xs text-muted">
                    {autoCleanupStatus.next_run
                      ? `Next in ${d > 0 ? `${d}d ` : ""}${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`
                      : "Not scheduled"}
                  </span>
                  <button
                    type="button"
                    onClick={onRunAutoCleanup}
                    className="btn-ghost text-success hover:bg-success-soft"
                  >
                    <Icon name="play" size={14} />
                    Run now
                  </button>
                </div>
              );
            })()}
          </div>
        ) : type === "trial" ? (
          <div className="flex flex-wrap items-center gap-2 rounded-control border border-success/20 bg-success-soft/60 p-3">
            <input
              type="number"
              value={trialMinutes}
              onChange={(e) => setTrialMinutes(Math.max(1, Math.min(43200, +e.target.value || 1)))}
              min="1"
              max="43200"
              aria-label="Trial duration in minutes"
              className="field w-20 text-center font-mono"
            />
            <span className="text-xs text-muted">min</span>
            <select
              value={trialProgramType}
              onChange={(e) => setTrialProgramType(e.target.value)}
              aria-label="Trial program"
              className="field w-36"
            >
              {programs.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onTrial}
              disabled={loading}
              className="btn-secondary border-success/30 text-success hover:bg-success-soft"
            >
              <Icon name="timer" size={16} />
              Generate trial
            </button>
          </div>
        ) : isGenerate ? (
          <div className="flex flex-wrap items-center gap-2">
            {type !== "lifetime" && (
              <>
                <input
                  type="number"
                  value={days}
                  onChange={(e) => onChangeDays(Math.max(1, +e.target.value || 1))}
                  min="1"
                  aria-label="Duration in days"
                  className="field w-20 text-center font-mono"
                />
                <span className="text-xs text-muted">days</span>
              </>
            )}

            <input
              type="number"
              value={hwidSlots}
              onChange={(e) => onHwidSlotsChange(Math.max(1, Math.min(50, +e.target.value || 1)))}
              min="1"
              max="50"
              aria-label="HWID slots"
              className="field w-16 text-center font-mono"
            />
            <span className="text-xs text-muted">slots</span>

            <select
              value={programType}
              onChange={(e) => setProgramType(e.target.value)}
              aria-label="Program"
              className="field w-36"
            >
              {programs.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>

            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Custom ID"
              aria-label="Custom ID"
              className="field w-36"
            />
            <input
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              placeholder="Owner"
              aria-label="Owner"
              className="field w-32"
            />

            <button type="button" onClick={onGenerate} disabled={loading} className="btn-primary">
              <Icon name="plus" size={16} />
              Generate
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
