import { useEffect, useState } from "react";
import Icon from "./Icon";

/**
 * Contextual panel for the workspace views that are not Overview/Analytics.
 * License creation lives in the New license modal instead.
 */
export default function Toolbar({
  type,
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

  const handleSettingChange = (progName, field, value) => {
    onProgramSettingsChange((prev) => ({
      ...prev,
      [progName]: { ...(prev[progName] || {}), [field]: value },
    }));
  };

  if (type === "programs") {
    return (
      <section className="panel animate-fade-up p-4 sm:p-5">
        <div className="flex flex-wrap gap-3">
          {programs.map((p) => (
            <div
              key={p.id}
              className="min-w-[200px] flex-1 rounded-control border border-line bg-raised p-3"
            >
              <div className="flex items-center gap-2">
                <span
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{ backgroundColor: p.color }}
                  aria-hidden="true"
                />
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
                  aria-label={`Delete ${p.name}`}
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

        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-control border border-dashed border-line bg-raised/60 p-3">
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
      </section>
    );
  }

  if (type === "settings") {
    return (
      <section className="panel animate-fade-up space-y-3 p-4 sm:p-5">
        {programs.map((p) => {
          const s = programSettings[p.name] || {};
          return (
            <div
              key={p.id}
              className="flex flex-wrap items-center gap-3 rounded-control border border-line bg-raised p-3"
            >
              <span className="w-28 shrink-0 text-sm font-semibold text-ink">{p.name}</span>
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
        {programs.length === 0 && (
          <p className="text-sm text-muted">No programs configured yet.</p>
        )}
        <button
          type="button"
          onClick={onSaveSettings}
          disabled={settingsSaving}
          className="btn-secondary border-warning/30 text-warning hover:bg-warning-soft"
        >
          <Icon name="save" size={16} />
          {settingsSaving ? "Saving..." : "Save settings"}
        </button>
      </section>
    );
  }

  // cleanup
  return (
    <section className="panel animate-fade-up p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <input
            type="number"
            value={cleanupDays}
            onChange={(e) => setCleanupDays(Math.max(1, Math.min(365, +e.target.value || 1)))}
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
      <p className="mt-3 text-xs text-muted">
        Expired licenses older than the interval are removed automatically.
      </p>
    </section>
  );
}
