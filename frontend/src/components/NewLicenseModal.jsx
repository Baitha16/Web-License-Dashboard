import { useEffect, useState } from "react";
import Icon from "./Icon";

const TYPES = [
  { value: "monthly", label: "Monthly", days: 30 },
  { value: "weekly", label: "Weekly", days: 7 },
  { value: "yearly", label: "Yearly", days: 365 },
  { value: "lifetime", label: "Lifetime", days: null },
  { value: "trial", label: "Trial", days: null },
];

export default function NewLicenseModal({ open, onClose, programs, onGenerate, onTrial }) {
  const [type, setType] = useState("monthly");
  const [days, setDays] = useState(30);
  const [hwidSlots, setHwidSlots] = useState(1);
  const [programType, setProgramType] = useState("");
  const [owner, setOwner] = useState("");
  const [phone, setPhone] = useState("");
  const [trialMinutes, setTrialMinutes] = useState(60);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setType("monthly");
    setDays(30);
    setHwidSlots(1);
    setOwner("");
    setPhone("");
    setTrialMinutes(60);
    setProgramType(programs[0]?.name || "");
    setBusy(false);
  }, [open, programs]);

  if (!open) return null;

  const isTrial = type === "trial";
  const isLifetime = type === "lifetime";

  const changeType = (value) => {
    setType(value);
    const t = TYPES.find((x) => x.value === value);
    if (t?.days) setDays(t.days);
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (isTrial) {
        await onTrial({ trialMinutes, programType });
      } else {
        await onGenerate({ type, days, hwidSlots, programType, owner, phone });
      }
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm overscroll-contain"
      onClick={onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-license-title"
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="animate-fade-up w-full max-w-lg rounded-card border border-line bg-surface shadow-float"
      >
        <div className="flex items-center gap-3 border-b border-line px-5 py-4">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-accent-soft text-accent">
            <Icon name="plus" size={18} />
          </div>
          <div className="flex-1">
            <h2 id="new-license-title" className="text-sm font-semibold text-ink">
              New license
            </h2>
            <p className="mt-0.5 text-xs text-muted">One form for every license type.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-muted transition-colors hover:bg-raised hover:text-ink"
          >
            <Icon name="x" size={17} />
          </button>
        </div>

        <div className="grid gap-4 px-5 py-5 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="label mb-1.5 block">Type</span>
            <select value={type} onChange={(e) => changeType(e.target.value)} className="field">
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>

          {isTrial ? (
            <>
              <label className="block">
                <span className="label mb-1.5 block">Trial minutes</span>
                <input
                  type="number"
                  min="1"
                  max="43200"
                  value={trialMinutes}
                  onChange={(e) => setTrialMinutes(Math.max(1, Math.min(43200, +e.target.value || 1)))}
                  className="field text-center font-mono"
                />
              </label>
              <label className="block">
                <span className="label mb-1.5 block">Program</span>
                <select value={programType} onChange={(e) => setProgramType(e.target.value)} className="field">
                  {programs.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <>
              {!isLifetime && (
                <label className="block">
                  <span className="label mb-1.5 block">Duration (days)</span>
                  <input
                    type="number"
                    min="1"
                    value={days}
                    onChange={(e) => setDays(Math.max(1, +e.target.value || 1))}
                    className="field text-center font-mono"
                  />
                </label>
              )}
              <label className="block">
                <span className="label mb-1.5 block">HWID slots</span>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={hwidSlots}
                  onChange={(e) => setHwidSlots(Math.max(1, Math.min(50, +e.target.value || 1)))}
                  className="field text-center font-mono"
                />
              </label>
              <label className="block">
                <span className="label mb-1.5 block">Program</span>
                <select value={programType} onChange={(e) => setProgramType(e.target.value)} className="field">
                  {programs.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="label mb-1.5 block">Owner</span>
                <input
                  value={owner}
                  onChange={(e) => setOwner(e.target.value)}
                  placeholder="Owner name"
                  className="field"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="label mb-1.5 block">Custom ID</span>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Optional"
                  className="field"
                />
              </label>
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-line px-5 py-4">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="btn-primary">
            <Icon name={isTrial ? "timer" : "plus"} size={16} />
            {busy ? "Generating..." : isTrial ? "Generate trial" : "Generate"}
          </button>
        </div>
      </form>
    </div>
  );
}
