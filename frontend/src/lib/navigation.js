export const NAV_GROUPS = [
  {
    label: "Workspace",
    items: [
      { id: "overview", label: "Overview", icon: "layoutDashboard" },
      { id: "analytics", label: "Analytics", icon: "barChart" },
      { id: "programs", label: "Programs", icon: "layers" },
      { id: "settings", label: "Settings", icon: "sliders" },
      { id: "cleanup", label: "Cleanup", icon: "trash" },
    ],
  },
];

export const VIEW_META = {
  overview: {
    title: "Overview",
    description: "Every license at a glance.",
    icon: "layoutDashboard",
  },
  analytics: {
    title: "Analytics",
    description: "Distribution and activity across licenses.",
    icon: "barChart",
  },
  programs: {
    title: "Programs",
    description: "Manage the catalog, colors and versions used by licenses.",
    icon: "layers",
  },
  settings: {
    title: "Settings",
    description: "Set the latest version and support link for each program.",
    icon: "sliders",
  },
  cleanup: {
    title: "Cleanup",
    description: "Remove expired licenses and control the automatic schedule.",
    icon: "trash",
  },
};

export const DEFAULT_VIEW = "overview";
