import { BarChart3, ClipboardList, LayoutDashboard } from "lucide-react";

/**
 * Sidebar entries per role. Only pages that exist and work are listed;
 * entries are added here as each module is built.
 * `end: true` makes the link active only on an exact path match.
 */
export const NAVIGATION = {
  student: [
    { to: "/student", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/student/assignments", label: "Assignments", icon: ClipboardList }
  ],
  teacher: [
    { to: "/teacher", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/teacher/analytics", label: "Analytics", icon: BarChart3 }
  ],
  admin: []
};
