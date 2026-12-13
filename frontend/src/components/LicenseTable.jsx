import { useState, useMemo, useEffect, useRef } from "react";
import Icon from "./Icon";

const PAGE_SIZE = 15;

// Format baru: {"nihongo":[...],"others":[...]}; format lama (array flat) = pool Nihongo
function parseHwids(hwid) {
  if (!hwid) return [];
  let p;
  try {
    p = JSON.parse(hwid);
  } catch {
    return [{ hwid, pool: "nihongo" }];
  }
  if (Array.isArray(p)) return p.filter(Boolean).map((h) => ({ hwid: h, pool: "nihongo" }));
  if (p && typeof p === "object") {
    const n = (Array.isArray(p.nihongo) ? p.nihongo : []).filter(Boolean).map((h) => ({ hwid: h, pool: "nihongo" }));
    const o = (Array.isArray(p.others) ? p.others : []).filter(Boolean).map((h) => ({ hwid: h, pool: "others" }));
    return [...n, ...o];
  }
  return [];
}

function parseProgramTypes(pt) {
  if (!pt) return [];
  try {
    const arr = pt.startsWith("[") ? JSON.parse(pt) : [pt];
    return Array.isArray(arr) ? arr : [pt];
  } catch {
    return [pt];
  }
}

function HwidCell({ hwid, slots }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const list = parseHwids(hwid);
  const count = list.length;
  const nihongoCount = list.filter((x) => x.pool === "nihongo").length;
  const othersCount = count - nihongoCount;
  const maxSlots = slots || 1;
  const nihongoMax = Math.max(2, maxSlots);

  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  if (!hwid) return <span className="text-faint">—</span>;

  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2 py-1 font-mono text-xs text-muted transition-colors hover:bg-raised hover:text-ink"
      >
        <Icon name="cpu" size={13} />
        {count}
      </button>
      {open && (
        <div className="absolute left-0 top-full z-50 mt-1.5 min-w-[260px] rounded-control border border-line bg-surface p-2.5 shadow-float">
          <div className="mb-2 px-1 text-[11px] font-medium text-muted">
            Nihongo {nihongoCount}/{nihongoMax} · Others {othersCount}/{maxSlots}
          </div>
          {list.length === 0 ? (
            <div className="px-1 py-1 text-xs text-faint">No HWID bound</div>
          ) : (
            list.map((item, i) => (
              <div
                key={i}
                className="flex items-center gap-2 rounded-lg px-1.5 py-1 font-mono text-xs text-ink hover:bg-raised"
              >
                <span className="shrink-0 text-[10px] text-faint">{i + 1}.</span>
                <span className="truncate">{item.hwid}</span>
                <span
                  className={`ml-auto shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                    item.pool === "nihongo"
                      ? "bg-accent-soft text-accent"
                      : "bg-raised text-muted"
                  }`}
                >
                  {item.pool === "nihongo" ? "Nihongo" : "Other"}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function isExpired(expiresAt) {
  return !expiresAt || new Date(expiresAt).getTime() <= Date.now();
}

function CountdownCell({ expiresAt, type }) {
  if (type === "lifetime") {
    return <span className="text-xs font-medium text-accent">Lifetime</span>;
  }
  if (!expiresAt) return <span className="text-faint">—</span>;

  const calc = () => {
    const diff = new Date(expiresAt).getTime() - Date.now();
    if (diff <= 0) return null;
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    return { d, h, m, s };
  };

  const [time, setTime] = useState(calc);

  useEffect(() => {
    setTime(calc());
    const id = setInterval(() => setTime(calc()), 1000);
    return () => clearInterval(id);
  }, [expiresAt]);

  if (!time) return <span className="text-xs font-medium text-danger">Expired</span>;

  return (
    <span className="font-mono text-xs tabular-nums text-muted">
      {time.d > 0 && `${time.d}d `}{time.h}h {time.m}m {time.s}s
    </span>
  );
}

function StatusCell({ expiresAt, type, status }) {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const tone =
    status === "suspended"
      ? { label: "Suspended", cls: "bg-warning-soft text-warning", dot: "bg-warning" }
      : type !== "lifetime" && (!expiresAt || new Date(expiresAt).getTime() <= now)
        ? { label: "Expired", cls: "bg-danger-soft text-danger", dot: "bg-danger" }
        : { label: "Active", cls: "bg-success-soft text-success", dot: "bg-success" };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${tone.cls}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
      {tone.label}
    </span>
  );
}

function formatDate(d) {
  if (!d) return "—";
  const date = new Date(d);
  const now = Date.now();
  const diff = date.getTime() - now;
  const abs = Math.abs(diff);
  const rel =
    abs < 60000
      ? "just now"
      : abs < 3600000
        ? `${Math.floor(abs / 60000)}m`
        : abs < 86400000
          ? `${Math.floor(abs / 3600000)}h`
          : `${Math.floor(abs / 86400000)}d`;
  return `${date.toLocaleDateString()} ${date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} (${diff > 0 ? "+" : "-"}${rel})`;
}

function copyToClipboard(text, add) {
  navigator.clipboard
    .writeText(text)
    .then(() => add(`Copied: ${text}`), () => add("Copy failed", true));
}

const columns = [
  { key: "license_code", label: "Code", sortable: true },
  { key: "membership_type", label: "Type", sortable: true },
  { key: "owner", label: "Owner", sortable: true },
  { key: "program_type", label: "Program", sortable: true },
  { key: "expires_at", label: "Expires", sortable: true },
  { key: "last_used_at", label: "Last used", sortable: true },
  { key: "created_at", label: "Created", sortable: true },
  { key: "status", label: "Status", sortable: true },
  { key: "hwid", label: "HWID", sortable: true },
  { key: "actions", label: "Actions", sortable: false },
];

function hexToTailwind(hex) {
  if (!hex) return null;
  const c = hex.replace("#", "");
  const r = parseInt(c.substring(0, 2), 16);
  const g = parseInt(c.substring(2, 4), 16);
  const b = parseInt(c.substring(4, 6), 16);
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  return {
    bg: `rgba(${r},${g},${b},0.12)`,
    text: brightness > 128 ? `rgba(${r},${g},${b},0.9)` : `rgba(${r},${g},${b},0.95)`,
    ring: `rgba(${r},${g},${b},0.25)`,
  };
}

const ACTIONS = [
  {
    key: "update-program",
    label: "Program",
    icon: "layers",
    msg: "Program Updated",
    tone: "hover:bg-accent-soft hover:text-accent",
  },
  {
    key: "update-owner",
    label: "Owner",
    icon: "user",
    msg: "Owner Updated",
    tone: "hover:bg-accent-soft hover:text-accent",
  },
  {
    key: "extend-license",
    label: "Extend",
    icon: "calendarClock",
    msg: "Extended",
    tone: "hover:bg-success-soft hover:text-success",
  },
  {
    key: "reset-hwid",
    label: "HWID",
    icon: "rotate",
    msg: "HWID Reset",
    tone: "hover:bg-warning-soft hover:text-warning",
    needsHwid: true,
  },
  {
    key: "suspend-license",
    label: "Suspend",
    icon: "ban",
    msg: "Suspended",
    tone: "hover:bg-warning-soft hover:text-warning",
  },
  {
    key: "delete-license",
    label: "Delete",
    icon: "trash",
    msg: "Deleted",
    tone: "hover:bg-danger-soft hover:text-danger",
  },
];

function ActionButton({ action, license, onAct }) {
  const suspended = license.status === "suspended";
  const expired = license.status === "expired";
  const isSuspend = action.key === "suspend-license";
  const label = isSuspend && suspended ? "Unsuspend" : action.label;
  const icon = isSuspend && suspended ? "play" : action.icon;
  const msg = isSuspend && suspended ? "Unsuspended" : action.msg;
  const disabled = expired && (action.key === "extend-license" || isSuspend && !suspended);

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onAct(license.license_code, action.key, msg)}
      title={label}
      className={`inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2 py-1.5 text-xs font-medium text-muted transition-colors ${action.tone} disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-surface disabled:hover:text-muted`}
    >
      <Icon name={icon} size={13} />
      {label}
    </button>
  );
}

function EmptyState({ filtered }) {
  return (
    <div className="panel flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-4 grid h-12 w-12 place-items-center rounded-xl bg-raised text-faint">
        <Icon name={filtered ? "search" : "key"} size={22} />
      </div>
      <p className="text-sm font-medium text-ink">
        {filtered ? "No matching licenses" : "No licenses yet"}
      </p>
      <p className="mt-1.5 max-w-sm text-xs text-muted">
        {filtered
          ? "Try a different code, owner, program or status."
          : "Generate your first license using the panel above."}
      </p>
    </div>
  );
}

function Pagination({ page, totalPages, setPage, compact = false }) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-3 py-1">
      <button
        type="button"
        disabled={page === 0}
        onClick={() => setPage((p) => p - 1)}
        className="btn-secondary px-3 py-1.5 text-xs disabled:opacity-40"
      >
        <Icon name="chevronLeft" size={14} />
        {!compact && "Prev"}
      </button>
      <span className="text-xs text-muted tabular-nums">
        {page + 1} / {totalPages}
      </span>
      <button
        type="button"
        disabled={page >= totalPages - 1}
        onClick={() => setPage((p) => p + 1)}
        className="btn-secondary px-3 py-1.5 text-xs disabled:opacity-40"
      >
        {!compact && "Next"}
        <Icon name="chevronRight" size={14} />
      </button>
    </div>
  );
}

export default function LicenseTable({ licenses, search, add, onAct, programs }) {
  const [sortCol, setSortCol] = useState("created_at");
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(0);

  const programColorMap = useMemo(() => {
    const map = {};
    programs.forEach((p) => {
      map[p.name] = hexToTailwind(p.color);
    });
    return map;
  }, [programs]);

  const filtered = useMemo(() => {
    if (!search.trim()) return licenses;
    const q = search.trim().toLowerCase();
    return licenses.filter(
      (l) =>
        l.license_code.toLowerCase().includes(q) ||
        l.membership_type.toLowerCase().includes(q) ||
        l.status.toLowerCase().includes(q) ||
        (l.owner && l.owner.toLowerCase().includes(q)) ||
        (l.program_type && parseProgramTypes(l.program_type).some((p) => p.toLowerCase().includes(q)))
    );
  }, [licenses, search]);

  function effectiveStatus(l) {
    if (l.status === "suspended") return "suspended";
    if (
      l.membership_type !== "lifetime" &&
      l.expires_at &&
      new Date(l.expires_at).getTime() <= Date.now()
    )
      return "expired";
    return l.status;
  }

  const sorted = useMemo(() => {
    const arr = [...filtered];
    arr.sort((a, b) => {
      let va = sortCol === "status" ? effectiveStatus(a) : a[sortCol];
      let vb = sortCol === "status" ? effectiveStatus(b) : b[sortCol];
      if (va == null || va === "") va = "-";
      if (vb == null || vb === "") vb = "-";
      if (["expires_at", "created_at", "last_used_at"].includes(sortCol)) {
        va = va !== "-" ? new Date(va).getTime() : 0;
        vb = vb !== "-" ? new Date(vb).getTime() : 0;
      }
      if (typeof va === "string") va = va.toLowerCase();
      if (typeof vb === "string") vb = vb.toLowerCase();
      if (va < vb) return sortDir === "asc" ? -1 : 1;
      if (va > vb) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
    return arr;
  }, [filtered, sortCol, sortDir]);

  const totalPages = Math.ceil(sorted.length / PAGE_SIZE) || 1;
  const paged = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  useEffect(() => {
    setPage(0);
  }, [search, sortCol, sortDir]);

  function toggleSort(col) {
    if (sortCol === col) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortCol(col);
      setSortDir("asc");
    }
  }

  function sortIcon(col) {
    if (sortCol !== col) return null;
    return <Icon name={sortDir === "asc" ? "arrowUp" : "arrowDown"} size={13} className="ml-1 inline-block text-accent" />;
  }

  function formatProgramTypes(pt) {
    if (!pt) return "—";
    const list = parseProgramTypes(pt);
    if (list.length === 0) return "—";
    return list.map((p) => {
      const colors = programColorMap[p];
      const style = colors
        ? { backgroundColor: colors.bg, color: colors.text, boxShadow: `inset 0 0 0 1px ${colors.ring}` }
        : {};
      return (
        <span
          key={p}
          className="inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium"
          style={style}
        >
          {p}
        </span>
      );
    });
  }

  if (!licenses.length) return <EmptyState filtered={false} />;

  return (
    <>
      {/* Mobile: card layout */}
      <div className="space-y-3 sm:hidden">
        <div className="scrollbar-slim flex items-center gap-1.5 overflow-x-auto pb-1">
          <span className="shrink-0 text-xs font-medium text-muted">Sort</span>
          {columns
            .filter((c) => c.sortable)
            .map((col) => (
              <button
                key={col.key}
                type="button"
                onClick={() => toggleSort(col.key)}
                className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  sortCol === col.key
                    ? "border-accent/30 bg-accent-soft text-accent"
                    : "border-line bg-surface text-muted hover:bg-raised"
                }`}
              >
                {col.label}
                {sortIcon(col.key)}
              </button>
            ))}
        </div>

        {paged.length === 0 ? (
          <EmptyState filtered />
        ) : (
          paged.map((l) => (
            <div key={l.id} className="panel p-4">
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => copyToClipboard(l.license_code, add)}
                  title="Copy license code"
                  className="group inline-flex min-w-0 items-center gap-1.5 font-mono text-xs font-semibold text-ink hover:text-accent"
                >
                  <span className="truncate">{l.license_code}</span>
                  <Icon name="copy" size={13} className="text-faint group-hover:text-accent" />
                </button>
                <StatusCell expiresAt={l.expires_at} type={l.membership_type} status={l.status} />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                <span className="text-muted">Type</span>
                <span className="capitalize text-ink">{l.membership_type}</span>
                <span className="text-muted">Owner</span>
                <span className="truncate text-ink">{l.owner || "—"}</span>
                <span className="text-muted">Program</span>
                <span className="flex flex-wrap gap-1 text-ink">{formatProgramTypes(l.program_type)}</span>
                <span className="text-muted">Expires</span>
                <CountdownCell expiresAt={l.expires_at} type={l.membership_type} />
                <span className="text-muted">Last used</span>
                <span className="text-ink">{l.last_used_at ? formatDate(l.last_used_at) : "Never"}</span>
                {l.hwid && (
                  <>
                    <span className="text-muted">HWID</span>
                    <HwidCell hwid={l.hwid} slots={l.hwid_slots} />
                  </>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-line pt-3">
                {ACTIONS.filter((a) => !a.needsHwid || l.hwid).map((action) => (
                  <ActionButton key={action.key} action={action} license={l} onAct={onAct} />
                ))}
              </div>
            </div>
          ))
        )}
        <Pagination page={page} totalPages={totalPages} setPage={setPage} compact />
      </div>

      {/* Desktop / tablet: table layout */}
      <div className="panel scrollbar-slim hidden overflow-x-auto sm:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line bg-raised/60">
              {columns.map((col) => (
                <th
                  key={col.key}
                  onClick={() => col.sortable && toggleSort(col.key)}
                  className={`whitespace-nowrap px-3 py-3 text-xs font-semibold text-muted ${
                    col.sortable ? "cursor-pointer select-none hover:text-ink" : ""
                  }`}
                >
                  <span className="inline-flex items-center">
                    {col.label}
                    {sortIcon(col.key)}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {paged.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-16 text-center text-sm text-muted">
                  No licenses match your search.
                </td>
              </tr>
            ) : (
              paged.map((l) => (
                <tr key={l.id} className="transition-colors hover:bg-raised/70">
                  <td className="whitespace-nowrap px-3 py-3">
                    <button
                      type="button"
                      onClick={() => copyToClipboard(l.license_code, add)}
                      title="Copy license code"
                      className="group inline-flex items-center gap-1.5 font-mono text-xs font-medium text-ink hover:text-accent"
                    >
                      {l.license_code}
                      <Icon name="copy" size={13} className="text-faint group-hover:text-accent" />
                    </button>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-sm capitalize text-ink">
                    {l.membership_type}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-xs text-ink">
                    {l.owner || "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-xs">
                    <div className="flex flex-wrap gap-1">{formatProgramTypes(l.program_type)}</div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3">
                    <CountdownCell expiresAt={l.expires_at} type={l.membership_type} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-xs text-muted">
                    {l.last_used_at ? formatDate(l.last_used_at) : <span className="text-faint">Never</span>}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-xs text-muted">
                    {formatDate(l.created_at)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3">
                    <StatusCell expiresAt={l.expires_at} type={l.membership_type} status={l.status} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-3">
                    <HwidCell hwid={l.hwid} slots={l.hwid_slots} />
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-1">
                      {ACTIONS.filter((a) => !a.needsHwid || l.hwid).map((action) => (
                        <ActionButton key={action.key} action={action} license={l} onAct={onAct} />
                      ))}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        {totalPages > 1 && (
          <div className="border-t border-line px-4 py-3">
            <Pagination page={page} totalPages={totalPages} setPage={setPage} />
          </div>
        )}
      </div>
    </>
  );
}
