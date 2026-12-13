const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Effective state of a license, in one place so the table, KPI cards and
 * analytics always agree:
 *   suspended → manual hold
 *   expired   → past its expiry (or missing one on a non-lifetime license)
 *   expiring  → still valid but ends within 7 days
 *   active    → everything else (lifetime included)
 */
export function getLicenseState(license) {
  if (license.status === "suspended") return "suspended";
  if (license.membership_type === "lifetime") return "active";
  if (!license.expires_at) return "expired";
  const expires = new Date(license.expires_at).getTime();
  const now = Date.now();
  if (Number.isNaN(expires) || expires <= now) return "expired";
  if (expires - now <= WEEK_MS) return "expiring";
  return "active";
}

export const STATE_META = {
  active: {
    label: "Active",
    badge: "bg-success-soft text-success",
    dot: "bg-success",
    text: "text-success",
  },
  expiring: {
    label: "Expiring",
    badge: "bg-warning-soft text-warning",
    dot: "bg-warning",
    text: "text-warning",
  },
  expired: {
    label: "Expired",
    badge: "bg-danger-soft text-danger",
    dot: "bg-danger",
    text: "text-danger",
  },
  suspended: {
    label: "Suspended",
    badge: "bg-accent-soft text-accent",
    dot: "bg-accent",
    text: "text-accent",
  },
};
