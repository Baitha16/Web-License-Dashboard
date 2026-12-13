import Icon from "./Icon";

export default function Toast({ toasts }) {
  if (!toasts.length) return null;

  return (
    <div
      className="pointer-events-none fixed right-4 top-4 z-[60] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2"
      role="status"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`animate-slide-in flex items-start gap-2.5 rounded-control border px-3.5 py-3 text-sm font-medium shadow-float backdrop-blur-xl ${
            t.err
              ? "border-danger/25 bg-danger-soft/95 text-danger"
              : "border-success/25 bg-success-soft/95 text-success"
          }`}
        >
          <Icon name={t.err ? "alert" : "checkCircle"} size={17} className="mt-px" />
          <span className="min-w-0 flex-1 break-words">{t.text}</span>
        </div>
      ))}
    </div>
  );
}
