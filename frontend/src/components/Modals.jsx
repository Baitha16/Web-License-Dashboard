import { useEffect, useState } from "react";
import Icon from "./Icon";

function Shell({ children, onClose, tone = "accent" }) {
  const tones = {
    danger: "bg-danger-soft text-danger",
    accent: "bg-accent-soft text-accent",
  };
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm overscroll-contain"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="animate-fade-up w-full max-w-md rounded-card border border-line bg-surface p-6 shadow-float"
      >
        <div className={`mb-4 grid h-10 w-10 place-items-center rounded-xl ${tones[tone]}`}>
          <Icon name={tone === "danger" ? "alert" : "info"} size={20} />
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmModal({ state, close }) {
  if (!state) return null;

  return (
    <Shell onClose={close} tone={state.danger ? "danger" : "accent"}>
      <h3 className="text-base font-semibold text-ink">Confirm action</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted">{state.msg}</p>
      <div className="mt-6 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            state.resolve(false);
            close();
          }}
          className="btn-secondary"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            state.resolve(true);
            close();
          }}
          className={state.danger ? "btn-primary bg-danger shadow-none hover:brightness-110" : "btn-primary"}
        >
          <Icon name="check" size={16} />
          Confirm
        </button>
      </div>
    </Shell>
  );
}

export function SlotsModal({ state, close }) {
  const [value, setValue] = useState(1);

  useEffect(() => {
    if (state) setValue(state.current || 1);
  }, [state]);

  if (!state) return null;

  const bound = state.bound || 0;
  const set = (v) => setValue(Math.max(1, Math.min(50, v)));

  return (
    <Shell onClose={close}>
      <h3 className="text-base font-semibold text-ink">HWID slots</h3>
      <p className="mt-1 font-mono text-xs text-muted">{state.code}</p>

      <div className="mt-5 flex items-center justify-center gap-5 rounded-control border border-line bg-raised/60 px-4 py-5">
        <button
          type="button"
          onClick={() => set(value - 1)}
          disabled={value <= 1}
          aria-label="Decrease slots"
          className="btn-secondary h-10 w-10 p-0 disabled:opacity-40"
        >
          <Icon name="minus" size={16} />
        </button>
        <div className="w-16 text-center">
          <p className="text-3xl font-semibold leading-none tabular-nums text-ink">{value}</p>
          <p className="mt-1 text-[11px] text-faint">slots</p>
        </div>
        <button
          type="button"
          onClick={() => set(value + 1)}
          disabled={value >= 50}
          aria-label="Increase slots"
          className="btn-secondary h-10 w-10 p-0 disabled:opacity-40"
        >
          <Icon name="plus" size={16} />
        </button>
      </div>

      <p className="mt-3 text-xs text-muted">
        {bound} device{bound === 1 ? "" : "s"} currently bound.
      </p>

      {value < bound && (
        <p className="mt-2 rounded-lg bg-warning-soft px-3 py-2 text-xs text-warning">
          Existing devices stay bound, but new logins will be blocked until devices are removed.
        </p>
      )}

      <div className="mt-6 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            state.resolve(null);
            close();
          }}
          className="btn-secondary"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            state.resolve(value);
            close();
          }}
          className="btn-primary"
        >
          <Icon name="check" size={16} />
          Save
        </button>
      </div>
    </Shell>
  );
}

export function PromptModal({ state, close }) {
  const [val, setVal] = useState(state?.def || "");
  const [checks, setChecks] = useState([]);

  useEffect(() => {
    if (state) {
      setVal(state.def);
      if (state.multiple && state.def) {
        try {
          setChecks(JSON.parse(state.def));
        } catch {
          setChecks([]);
        }
      } else {
        setChecks([]);
      }
    }
  }, [state]);

  if (!state) return null;

  const label = state.label || "Duration (days)";
  const inputType = state.inputType || "number";
  const buttonLabel = state.buttonLabel || "Extend";
  const options = state.options;
  const multiple = state.multiple;

  const toggleCheck = (opt) => {
    setChecks((prev) => (prev.includes(opt) ? prev.filter((c) => c !== opt) : [...prev, opt]));
  };

  return (
    <Shell onClose={close}>
      <h3 className="text-base font-semibold text-ink">{state.msg}</h3>
      <div className="mt-4">
        <label className="label mb-1.5 block">{label}</label>
        {multiple && options ? (
          <div className="scrollbar-slim max-h-64 space-y-2 overflow-y-auto overscroll-contain">
            {options.map((o) => (
              <label
                key={o}
                className="flex cursor-pointer items-center gap-2.5 rounded-control border border-line px-3 py-2.5 text-sm text-ink transition-colors hover:bg-raised"
              >
                <input
                  type="checkbox"
                  checked={checks.includes(o)}
                  onChange={() => toggleCheck(o)}
                  className="h-4 w-4 rounded border-line text-accent focus:ring-accent"
                />
                {o}
              </label>
            ))}
          </div>
        ) : options ? (
          <select
            value={val}
            onChange={(e) => setVal(e.target.value)}
            autoFocus
            className="field"
          >
            {options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        ) : (
          <input
            type={inputType}
            value={val}
            onChange={(e) => setVal(e.target.value)}
            min={1}
            autoFocus
            className="field"
          />
        )}
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            state.resolve(null);
            close();
          }}
          className="btn-secondary"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            state.resolve(multiple ? checks : val);
            close();
          }}
          className="btn-primary"
        >
          <Icon name="check" size={16} />
          {buttonLabel}
        </button>
      </div>
    </Shell>
  );
}
