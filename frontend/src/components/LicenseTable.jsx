import { useState, useMemo, useEffect, useRef } from "react";
import Icon from "./Icon";
import { getLicenseState, STATE_META } from "../lib/licenseState";

const PAGE_SIZE = 15;

// Format baru: {"nihongo":[...],"others":[...]}; format lama (array flat) = pool Nihongo
export function parseHwids(hwid) {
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

export function parseProgramTypes(pt) {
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
        title="Bound devices"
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
                    item.pool === "nihongo" ? "bg-accent-soft text-accent" : "bg-raised text-muted"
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
    <span
      className={`font-mono text-xs tabular-nums ${time.d < 7 ? "text-warning" : "text-muted"}`}
    >
      {time.d > 0 && `${time.d}d `}{time.h}h {time.m}m {time.s}s
    </span>
  );
}

function StatusBadge({ license }) {
  const state = getLicenseState(license);
  const meta = STATE_META[state];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${meta.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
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
  { key: "license_code", label: "License", sortable: true },
  { key: "membership_type", label: "Type", sortable: true },
  { key: "owner", label: "Owner", sortable: true },
  { key: "program_type", label: "Program", sortable: true },
  { key: "expires_at", label: "Expires", sortable: true },
  { key: "status", label: "Status", sortable: true },
  { key: "hwid", label: "HWID", sortable: true },
  { key: "last_used_at", label: "Last used", sortable: true },
  { key: "created_at", label: "Created", sortable: true },
  { key: "actions", label: "Actions", sortable: false },
];

const ACTIONS = [
  {
    key: "update-program",
    label: "Edit programs",
    icon: "layers",
    msg: "Program Updated",
    tone: "hover:bg-accent-soft hover:text-accent",
  },
  {
    key: "update-owner",
    label: "Edit owner",
    icon: "user",
    msg: "Owner Updated",
    tone: "hover:bg-accent-soft hover:text-accent",
  },
  {
    key: "extend-license",
    label: "Extend license",
    icon: "calendarClock",
    msg: "Extended",
    tone: "hover:bg-success-soft hover:text-success",
  },
  {
    key: "update-hwid-slots",
    label: "HWID slots",
    icon: "cpu",
    msg: "HWID slots updated",
    tone: "hover:bg-accent-soft hover:text-accent",
  },
  {
    key: "reset-hwid",
    label: "Reset HWID",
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
    danger: true,
  },
];

function ActionIcons({ license, onAct }) {
  const suspended = license.status === "suspended";
  const expired = license.status === "expired";

  return (
    <div className="flex items-center justify-end gap-0.5">
      {ACTIONS.map((action) => {
        if (action.needsHwid && !license.hwid) return null;
        const isSuspend = action.key === "suspend-license";
        const label = isSuspend && suspended ? "Unsuspend" : action.label;
        const icon = isSuspend && suspended ? "play" : action.icon;
        const msg = isSuspend && suspended ? "Unsuspended" : action.msg;
        const disabled =
          expired && (action.key === "extend-license" || (isSuspend && !suspended));

        return (
          <span key={action.key} className="contents">
            {action.danger && <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />}
            <button
              type="button"
              title={label}
              aria-label={label}
              disabled={disabled}
              onClick={() => onAct(license.license_code, action.key, msg)}
              className={`grid h-7 w-7 place-items-center rounded-lg text-muted transition-colors ${action.tone} disabled:pointer-events-none disabled:opacity-30`}
            >
              <Icon name={icon} size={15} />
            </button>
          </span>
        );
      })}
    </div>
  );
}

function EmptyState({ filtered, onClearFilters }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-4 grid h-12 w-12 place-items-center rounded-xl bg-raised text-faint">
        <Icon name={filtered ? "search" : "key"} size={22} />
      </div>
      <p className="text-sm font-medium text-ink">
        {filtered ? "No licenses match." : "No licenses yet."}
      </p>
      <p className="mt-1.5 max-w-sm text-xs text-muted">
        {filtered
          ? "Try a different code, owner, program or status."
          : "Create your first license with the New license button."}
      </p>
      {filtered && (
        <button type="button" onClick={onClearFilters} className="btn-secondary mt-4">
          Clear filters
        </button>
      )}
    </div>
  );
}

function Pagination({ page, totalPages, setPage }) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        disabled={page === 0}
        onClick={() => setPage((p) => p - 1)}
        aria-label="Previous page"
        className="btn-secondary h-7 w-7 p-0 disabled:opacity-40"
      >
        <Icon name="chevronLeft" size={14} />
      </button>
      <span className="text-xs text-muted tabular-nums">
        {page + 1} / {totalPages}
      </span>
      <button
        type="button"
        disabled={page >= totalPages - 1}
        onClick={() => setPage((p) => p + 1)}
        aria-label="Next page"
        className="btn-secondary h-7 w-7 p-0 disabled:opacity-40"
      >
        <Icon name="chevronRight" size={14} />
      </button>
    </div>
  );
}

const MOBILE_SORTS = [
  { value: "expires_at:asc", label: "Expiring soon" },
  { value: "created_at:desc", label: "Newest" },
  { value: "license_code:asc", label: "License code" },
  { value: "status:asc", label: "Status" },
  { value: "last_used_at:desc", label: "Last used" },
];

export default function LicenseTable({
  licenses,
  search,
  setSearch,
  add,
  onAct,
  programs,
  stateFilter,
  onStateFilterChange,
  programFilter,
  setProgramFilter,
  sort,
  onSortChange,
  onClearFilters,
}) {
  const [page, setPage] = useState(0);

  const programColorMap = useMemo(() => {
    const map = {};
    programs.forEach((p) => {
      map[p.name] = hexToTailwind(p.color);
    });
    return map;
  }, [programs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return licenses.filter((l) => {
      if (stateFilter && getLicenseState(l) !== stateFilter) return false;
      if (programFilter !== "all" && !parseProgramTypes(l.program_type).includes(programFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        l.license_code.toLowerCase().includes(q) ||
        l.membership_type.toLowerCase().includes(q) ||
        (l.status || "").toLowerCase().includes(q) ||
        getLicenseState(l).includes(q) ||
        (l.owner && l.owner.toLowerCase().includes(q)) ||
        parseProgramTypes(l.program_type).some((p) => p.toLowerCase().includes(q))
      );
    });
  }, [licenses, search, stateFilter, programFilter]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    const { col, dir } = sort;
    arr.sort((a, b) => {
      let va = col === "status" ? getLicenseState(a) : a[col];
      let vb = col === "status" ? getLicenseState(b) : b[col];
      if (va == null || va === "") va = "-";
      if (vb == null || vb === "") vb = "-";
      if (["expires_at", "created_at", "last_used_at"].includes(col)) {
        va = va !== "-" ? new Date(va).getTime() : 0;
        vb = vb !== "-" ? new Date(vb).getTime() : 0;
      }
      if (col === "hwid") {
        va = parseHwids(va === "-" ? null : va).length;
        vb = parseHwids(vb === "-" ? null : vb).length;
      }
      if (typeof va === "string") va = va.toLowerCase();
      if (typeof vb === "string") vb = vb.toLowerCase();
      if (va < vb) return dir === "asc" ? -1 : 1;
      if (va > vb) return dir === "asc" ? 1 : -1;
      return 0;
    });
    return arr;
  }, [filtered, sort]);

  const totalPages = Math.ceil(sorted.length / PAGE_SIZE) || 1;
  const paged = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  useEffect(() => {
    setPage(0);
  }, [search, stateFilter, programFilter, sort.col, sort.dir]);

  const toggleSort = (col) => {
    if (sort.col === col) {
      onSortChange({ col, dir: sort.dir === "asc" ? "desc" : "asc" });
    } else {
      onSortChange({ col, dir: "asc" });
    }
  };

  const sortIcon = (col) => {
    if (sort.col !== col) return null;
    return (
      <Icon
        name={sort.dir === "asc" ? "arrowUp" : "arrowDown"}
        size={13}
        className="ml-1 inline-block text-accent"
      />
    );
  };

  const formatProgramTypes = (pt) => {
    const list = parseProgramTypes(pt);
    if (list.length === 0) return <span className="text-faint">—</span>;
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
  };

  const hasFilters = !!stateFilter || programFilter !== "all" || !!search.trim();
  const sortKey = `${sort.col}:${sort.dir}`;
  const knownSort = MOBILE_SORTS.some((o) => o.value === sortKey);

  return (
    <div className="space-y-3">
      {/* Filter header */}
      <div className="panel flex flex-wrap items-center gap-2 px-4 py-3">
        <h2 className="text-sm font-semibold text-ink">Licenses</h2>
        <span className="text-xs text-muted tabular-nums">
          {filtered.length} / {licenses.length}
        </span>

        {stateFilter && (
          <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-medium text-accent">
            {STATE_META[stateFilter].label}
            <button
              type="button"
              onClick={() => onStateFilterChange(null)}
              aria-label={`Remove ${STATE_META[stateFilter].label} filter`}
              className="rounded-full p-0.5 hover:bg-accent/20"
            >
              <Icon name="x" size={11} />
            </button>
          </span>
        )}

        {hasFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="text-[11px] font-medium text-muted transition-colors hover:text-ink"
          >
            Clear all
          </button>
        )}

        <div className="flex w-full flex-col gap-2 sm:ml-auto sm:w-auto sm:flex-row sm:items-center">
          <div className="relative">
            <Icon
              name="search"
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              aria-label="Search licenses"
              className="field pl-9 sm:w-52"
            />
          </div>
          <select
            value={programFilter}
            onChange={(e) => setProgramFilter(e.target.value)}
            aria-label="Filter by program"
            className="field sm:w-40"
          >
            <option value="all">All programs</option>
            {programs.map((p) => (
              <option key={p.name} value={p.name}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            value={sortKey}
            onChange={(e) => {
              const [col, dir] = e.target.value.split(":");
              onSortChange({ col, dir });
            }}
            aria-label="Sort licenses"
            className="field sm:hidden"
          >
            {!knownSort && <option value={sortKey}>Custom</option>}
            {MOBILE_SORTS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Mobile: cards */}
      <div className="space-y-3 sm:hidden">
        {!licenses.length ? (
          <div className="panel">
            <EmptyState filtered={false} onClearFilters={onClearFilters} />
          </div>
        ) : paged.length === 0 ? (
          <div className="panel">
            <EmptyState filtered onClearFilters={onClearFilters} />
          </div>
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
                <StatusBadge license={l} />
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
                <span className="text-muted">Created</span>
                <span className="text-ink">{formatDate(l.created_at)}</span>
                {l.hwid && (
                  <>
                    <span className="text-muted">HWID</span>
                    <HwidCell hwid={l.hwid} slots={l.hwid_slots} />
                  </>
                )}
              </div>
              <div className="mt-3 border-t border-line pt-2.5">
                <ActionIcons license={l} onAct={onAct} />
              </div>
            </div>
          ))
        )}
        <div className="flex items-center justify-between px-1">
          <span className="text-xs text-muted tabular-nums">
            {paged.length} of {filtered.length}
          </span>
          <Pagination page={page} totalPages={totalPages} setPage={setPage} />
        </div>
      </div>

      {/* Desktop / tablet: table */}
      <div className="panel hidden overflow-hidden sm:block">
        <div className="scrollbar-slim overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-raised/50">
                {columns.map((col) => (
                  <th
                    key={col.key}
                    onClick={() => col.sortable && toggleSort(col.key)}
                    aria-sort={sort.col === col.key ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
                    className={`whitespace-nowrap px-3 py-3 text-xs font-semibold text-muted ${
                      col.sortable ? "cursor-pointer select-none hover:text-ink" : ""
                    } ${col.key === "actions" ? "text-right" : ""}`}
                  >
                    <span className="inline-flex items-center">
                      {col.key === "actions" ? "Actions" : col.label}
                      {sortIcon(col.key)}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {paged.length === 0 ? (
                <tr>
                  <td colSpan={columns.length}>
                    <EmptyState filtered={hasFilters} onClearFilters={onClearFilters} />
                  </td>
                </tr>
              ) : (
                paged.map((l) => (
                  <tr key={l.id} className="transition-colors hover:bg-raised/50">
                    <td className="whitespace-nowrap px-3 py-2.5">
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
                    <td className="whitespace-nowrap px-3 py-2.5 text-sm capitalize text-ink">
                      {l.membership_type}
                    </td>
                    <td className="max-w-[140px] truncate whitespace-nowrap px-3 py-2.5 text-xs text-ink">
                      {l.owner || "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs">
                      <div className="flex flex-wrap gap-1">{formatProgramTypes(l.program_type)}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <CountdownCell expiresAt={l.expires_at} type={l.membership_type} />
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <StatusBadge license={l} />
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <HwidCell hwid={l.hwid} slots={l.hwid_slots} />
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs text-muted">
                      {l.last_used_at ? formatDate(l.last_used_at) : <span className="text-faint">Never</span>}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs text-muted">
                      {formatDate(l.created_at)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <ActionIcons license={l} onAct={onAct} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5">
          <span className="text-xs text-muted tabular-nums">
            {paged.length} of {filtered.length}
          </span>
          <Pagination page={page} totalPages={totalPages} setPage={setPage} />
        </div>
      </div>
    </div>
  );
}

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
