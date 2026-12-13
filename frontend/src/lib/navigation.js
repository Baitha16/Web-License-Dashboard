export const NAV_GROUPS = [
  {
    label: "Licenses",
    items: [
      { id: "monthly", label: "Monthly", icon: "calendar", hint: "30d" },
      { id: "weekly", label: "Weekly", icon: "calendarDays", hint: "7d" },
      { id: "yearly", label: "Yearly", icon: "calendarClock", hint: "365d" },
      { id: "lifetime", label: "Lifetime", icon: "infinity" },
      { id: "trial", label: "Trial", icon: "timer" },
    ],
  },
  {
    label: "Manage",
    items: [
      { id: "programs", label: "Programs", icon: "layers" },
      { id: "settings", label: "Settings", icon: "sliders" },
      { id: "cleanup", label: "Clean Up", icon: "trash" },
    ],
  },
];

export const VIEW_META = {
  monthly: {
    title: "Monthly licenses",
    description: "Generate a license that stays valid for 30 days.",
    icon: "calendar",
  },
  weekly: {
    title: "Weekly licenses",
    description: "Generate a short-term license valid for 7 days.",
    icon: "calendarDays",
  },
  yearly: {
    title: "Yearly licenses",
    description: "Generate a long-term license valid for 365 days.",
    icon: "calendarClock",
  },
  lifetime: {
    title: "Lifetime licenses",
    description: "Generate a license that never expires.",
    icon: "infinity",
  },
  trial: {
    title: "Trial licenses",
    description: "Issue a limited trial license for a program.",
    icon: "timer",
  },
  programs: {
    title: "Programs",
    description: "Manage the catalog, colors and versions used by licenses.",
    icon: "layers",
  },
  settings: {
    title: "Program settings",
    description: "Set the latest version and support link for each program.",
    icon: "sliders",
  },
  cleanup: {
    title: "Clean up",
    description: "Remove expired licenses and control the automatic schedule.",
    icon: "trash",
  },
};

export const DEFAULT_VIEW = "monthly";
