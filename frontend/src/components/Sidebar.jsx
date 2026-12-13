import { NAV_GROUPS } from "../lib/navigation";
import Icon from "./Icon";

export default function Sidebar({ view, onChange, open, onClose, onLogout, light, onToggleTheme }) {
  const choose = (id) => {
    onChange(id);
    onClose();
  };

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px] lg:hidden"
        />
      )}

      <aside
        aria-label="Main navigation"
        className={`fixed inset-y-0 left-0 z-50 flex w-rail flex-col border-r border-line bg-surface transition-transform duration-300 ease-out lg:translate-x-0 ${
          open ? "translate-x-0 shadow-float" : "-translate-x-full"
        }`}
      >
        {/* Brand */}
        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-line px-5">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-accent-ink shadow-accent">
            <Icon name="shield" size={20} strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight text-ink">
              License Dashboard
            </p>
            <p className="mt-0.5 text-xs leading-tight text-faint">Admin console</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="ml-auto rounded-lg p-1.5 text-muted transition-colors hover:bg-raised hover:text-ink lg:hidden"
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="scrollbar-slim flex-1 space-y-6 overflow-y-auto overscroll-contain px-3 py-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="mb-2 px-3 text-[11px] font-semibold tracking-wide text-faint">
                {group.label}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const active = view === item.id;
                  return (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => choose(item.id)}
                      aria-current={active ? "page" : undefined}
                      className={`group relative flex w-full items-center gap-3 rounded-control px-3 py-2.5 text-left text-sm transition-colors ${
                        active
                          ? "bg-accent-soft font-semibold text-accent"
                          : "font-medium text-muted hover:bg-raised hover:text-ink"
                      }`}
                    >
                      {active && (
                        <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-accent" />
                      )}
                      <Icon
                        name={item.icon}
                        size={18}
                        className={active ? "text-accent" : "text-faint group-hover:text-muted"}
                      />
                      <span className="flex-1 truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer */}
        <div className="shrink-0 space-y-2 border-t border-line p-3">
          <div className="flex items-center gap-2 rounded-control bg-raised/60 px-3 py-2 text-xs text-muted">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
            </span>
            Live · updates every 10s
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="flex w-full items-center gap-3 rounded-control px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-raised hover:text-ink"
          >
            <Icon name={light ? "moon" : "sun"} size={18} className="text-faint" />
            <span className="flex-1 text-left">{light ? "Dark mode" : "Light mode"}</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center gap-3 rounded-control px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-danger-soft hover:text-danger"
          >
            <Icon name="logout" size={18} className="text-faint" />
            <span className="flex-1 text-left">Log out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
