import Icon from "./Icon";

const cards = [
  {
    key: "total",
    label: "Total",
    icon: "key",
    tone: "text-ink",
    tint: "bg-raised",
    hint: () => "all licenses",
  },
  {
    key: "active",
    label: "Active",
    icon: "checkCircle",
    tone: "text-success",
    tint: "bg-success-soft",
    hint: (s) => `${s.active} of ${s.total}`,
  },
  {
    key: "expiring",
    label: "Expiring",
    icon: "clock",
    tone: "text-warning",
    tint: "bg-warning-soft",
    hint: () => "≤ 7 days",
  },
  {
    key: "expired",
    label: "Expired",
    icon: "alert",
    tone: "text-danger",
    tint: "bg-danger-soft",
    hint: () => "past expiry",
  },
  {
    key: "suspended",
    label: "Suspended",
    icon: "ban",
    tone: "text-accent",
    tint: "bg-accent-soft",
    hint: () => "manual hold",
  },
];

export default function StatsBar({ stats, selected, onSelect }) {
  return (
    <div className="grid grid-cols-2 gap-3 animate-fade-up sm:grid-cols-3 xl:grid-cols-5">
      {cards.map(({ key, label, icon, tone, tint, hint }) => {
        const isSelected = selected === key;
        return (
          <button
            type="button"
            key={key}
            onClick={() => onSelect(key)}
            aria-pressed={isSelected}
            className={`panel p-4 text-left transition-[border-color,box-shadow,background-color] ${
              isSelected
                ? "border-accent/60 bg-accent-soft/20 ring-1 ring-accent/30"
                : "hover:border-line hover:bg-raised/40"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-medium text-muted">{label}</p>
              <div className={`grid h-8 w-8 place-items-center rounded-lg ${tint} ${tone}`}>
                <Icon name={icon} size={16} />
              </div>
            </div>
            <p className="mt-3 text-[28px] font-semibold leading-none tracking-tight tabular-nums text-ink">
              {stats[key] ?? 0}
            </p>
            <p className="mt-1.5 text-[11px] text-faint">{hint(stats)}</p>
          </button>
        );
      })}
    </div>
  );
}
