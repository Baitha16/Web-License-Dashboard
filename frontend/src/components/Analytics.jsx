import { useMemo } from "react";
import Icon from "./Icon";
import { getLicenseState, STATE_META } from "../lib/licenseState";
import { parseProgramTypes } from "./LicenseTable";

function Panel({ title, caption, icon, children, className = "" }) {
  return (
    <section className={`panel p-4 sm:p-5 ${className}`}>
      <div className="mb-4 flex items-center gap-2">
        {icon && (
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-raised text-muted">
            <Icon name={icon} size={15} />
          </span>
        )}
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        {caption && <span className="ml-auto text-xs text-muted">{caption}</span>}
      </div>
      {children}
    </section>
  );
}

function BarRow({ label, value, max, tone = "bg-accent" }) {
  const pct = max > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="truncate text-ink">{label}</span>
        <span className="shrink-0 text-muted tabular-nums">{value}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-raised">
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function Analytics({ licenses, programs }) {
  const data = useMemo(() => {
    const counts = { active: 0, expiring: 0, expired: 0, suspended: 0 };
    licenses.forEach((l) => {
      counts[getLicenseState(l)]++;
    });
    const total = licenses.length;

    const byProgram = programs
      .map((p) => ({
        name: p.name,
        count: licenses.filter((l) => parseProgramTypes(l.program_type).includes(p.name)).length,
      }))
      .sort((a, b) => b.count - a.count);
    const unassigned = licenses.filter((l) => parseProgramTypes(l.program_type).length === 0).length;

    const typeCounts = {};
    licenses.forEach((l) => {
      typeCounts[l.membership_type] = (typeCounts[l.membership_type] || 0) + 1;
    });
    const byType = Object.entries(typeCounts).sort((a, b) => b[1] - a[1]);

    const now = new Date();
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        key: `${d.getFullYear()}-${d.getMonth()}`,
        label: d.toLocaleString(undefined, { month: "short" }),
        count: 0,
      });
    }
    licenses.forEach((l) => {
      const d = new Date(l.created_at);
      if (Number.isNaN(d.getTime())) return;
      const m = months.find((x) => x.key === `${d.getFullYear()}-${d.getMonth()}`);
      if (m) m.count++;
    });
    const maxMonth = Math.max(1, ...months.map((m) => m.count));

    const expiringSoon = licenses
      .filter((l) => getLicenseState(l) === "expiring")
      .sort((a, b) => new Date(a.expires_at) - new Date(b.expires_at))
      .slice(0, 5);

    const recent = [...licenses]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, 5);

    return { counts, total, byProgram, unassigned, byType, months, maxMonth, expiringSoon, recent };
  }, [licenses, programs]);

  const { counts, total, byProgram, unassigned, byType, months, maxMonth, expiringSoon, recent } = data;
  const maxProgram = Math.max(1, ...byProgram.map((p) => p.count), unassigned);
  const maxType = Math.max(1, ...byType.map(([, c]) => c));

  const segments = [
    { key: "active", value: counts.active, stroke: "stroke-success", dot: "bg-success" },
    { key: "expiring", value: counts.expiring, stroke: "stroke-warning", dot: "bg-warning" },
    { key: "expired", value: counts.expired, stroke: "stroke-danger", dot: "bg-danger" },
    { key: "suspended", value: counts.suspended, stroke: "stroke-accent", dot: "bg-accent" },
  ];

  let offset = 0;

  return (
    <div className="grid gap-4 animate-fade-up lg:grid-cols-2">
      {/* Status breakdown */}
      <Panel title="Status breakdown" caption={`${total} licenses`} icon="checkCircle">
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
          <div className="relative h-40 w-40 shrink-0">
            <svg viewBox="0 0 42 42" className="h-full w-full -rotate-90">
              <circle cx="21" cy="21" r="15.9155" fill="none" strokeWidth="5" className="stroke-raised" />
              {segments.map((s) => {
                const pct = total ? (s.value / total) * 100 : 0;
                const el = (
                  <circle
                    key={s.key}
                    cx="21"
                    cy="21"
                    r="15.9155"
                    fill="none"
                    strokeWidth="5"
                    strokeDasharray={`${pct} ${100 - pct}`}
                    strokeDashoffset={-offset}
                    className={s.stroke}
                  />
                );
                offset += pct;
                return el;
              })}
            </svg>
            <div className="absolute inset-0 grid place-items-center text-center">
              <div>
                <p className="text-2xl font-semibold leading-none text-ink">{total}</p>
                <p className="mt-1 text-[11px] text-faint">total</p>
              </div>
            </div>
          </div>
          <ul className="w-full space-y-2.5">
            {segments.map((s) => {
              const pct = total ? Math.round((s.value / total) * 100) : 0;
              return (
                <li key={s.key} className="flex items-center gap-2 text-xs">
                  <span className={`h-2 w-2 rounded-full ${s.dot}`} />
                  <span className="text-ink">{STATE_META[s.key].label}</span>
                  <span className="ml-auto tabular-nums text-muted">{s.value}</span>
                  <span className="w-9 text-right tabular-nums text-faint">{pct}%</span>
                </li>
              );
            })}
          </ul>
        </div>
      </Panel>

      {/* Licenses by program */}
      <Panel title="Licenses by program" caption={`${programs.length} programs`} icon="layers">
        <div className="space-y-3">
          {byProgram.map((p) => (
            <BarRow key={p.name} label={p.name} value={p.count} max={maxProgram} />
          ))}
          {unassigned > 0 && (
            <BarRow label="No program" value={unassigned} max={maxProgram} tone="bg-muted" />
          )}
          {byProgram.length === 0 && unassigned === 0 && (
            <p className="text-xs text-muted">No licenses yet.</p>
          )}
        </div>
      </Panel>

      {/* Created per month */}
      <Panel title="Created per month" caption="last 6 months" icon="barChart">
        <div className="flex h-40 items-end gap-2 sm:gap-3">
          {months.map((m) => (
            <div key={m.key} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
              <span className="text-[11px] tabular-nums text-muted">{m.count || ""}</span>
              <div
                className={`w-full max-w-[42px] rounded-t-md ${
                  m.count ? "bg-accent/80" : "bg-raised"
                }`}
                style={{ height: `${Math.max(3, (m.count / maxMonth) * 100)}%` }}
                title={`${m.label}: ${m.count}`}
              />
              <span className="text-[11px] text-faint">{m.label}</span>
            </div>
          ))}
        </div>
      </Panel>

      {/* Membership types */}
      <Panel title="Membership types" caption={`${byType.length} types`} icon="key">
        <div className="space-y-3">
          {byType.map(([type, count]) => (
            <BarRow key={type} label={type} value={count} max={maxType} />
          ))}
          {byType.length === 0 && <p className="text-xs text-muted">No licenses yet.</p>}
        </div>
      </Panel>

      {/* Expiring soon */}
      <Panel title="Expiring soon" caption="next 7 days" icon="clock">
        {expiringSoon.length === 0 ? (
          <p className="text-xs text-muted">No licenses expiring in the next 7 days.</p>
        ) : (
          <ul className="divide-y divide-line">
            {expiringSoon.map((l) => {
              const days = Math.max(
                0,
                Math.ceil((new Date(l.expires_at).getTime() - Date.now()) / 86400000)
              );
              return (
                <li key={l.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <Icon name="clock" size={15} className="text-warning" />
                  <span className="truncate font-mono text-xs text-ink">{l.license_code}</span>
                  <span className="ml-auto shrink-0 text-xs text-warning tabular-nums">
                    {days === 0 ? "today" : `${days}d`}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      {/* Recently created */}
      <Panel title="Recently created" caption="latest 5" icon="activity">
        {recent.length === 0 ? (
          <p className="text-xs text-muted">No licenses yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {recent.map((l) => (
              <li key={l.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <Icon name="key" size={15} className="text-faint" />
                <span className="truncate font-mono text-xs text-ink">{l.license_code}</span>
                <span className="ml-auto shrink-0 text-xs capitalize text-muted">
                  {l.membership_type}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
