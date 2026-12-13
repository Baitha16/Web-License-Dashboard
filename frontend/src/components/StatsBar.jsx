import Icon from "./Icon";

const cards = [
  {
    key: "total",
    label: "Total licenses",
    icon: "key",
    color: "text-accent",
    tint: "bg-accent-soft",
  },
  {
    key: "active",
    label: "Active",
    icon: "checkCircle",
    color: "text-success",
    tint: "bg-success-soft",
  },
  {
    key: "expired",
    label: "Expired",
    icon: "clock",
    color: "text-danger",
    tint: "bg-danger-soft",
  },
  {
    key: "suspended",
    label: "Suspended",
    icon: "ban",
    color: "text-warning",
    tint: "bg-warning-soft",
  },
];

export default function StatsBar({ stats }) {
  return (
    <div className="grid grid-cols-2 gap-3 animate-fade-up sm:grid-cols-4">
      {cards.map(({ key, label, icon, color, tint }) => (
        <div
          key={key}
          className="panel relative overflow-hidden p-4 transition-shadow hover:shadow-float"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-medium text-muted">{label}</p>
            <div className={`grid h-8 w-8 place-items-center rounded-lg ${tint} ${color}`}>
              <Icon name={icon} size={16} />
            </div>
          </div>
          <p className="mt-3 text-[28px] font-semibold leading-none tracking-tight tabular-nums text-ink">
            {stats[key] ?? 0}
          </p>
        </div>
      ))}
    </div>
  );
}
