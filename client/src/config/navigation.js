import {
  BarChart3, Bell, Bot, Target, Wrench, BookOpen, Building2, ClipboardCheck, ClipboardList, LayoutDashboard, Megaphone, ScrollText, Users
} from "lucide-react";

/**
 * Sidebar entries per role. Only pages that exist and work are listed.
 * `end: true` makes the link active only on an exact path match.
 */
export const NAVIGATION = {
  student: [
    { to: "/student", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/student/assignments", label: "Assignments", icon: ClipboardList },
    { to: "/student/courses", label: "Courses & attendance", icon: BookOpen },
    { to: "/student/copilot", label: "AI Copilot", icon: Bot },
    { to: "/student/placement", label: "Placement readiness", icon: Target },
    { to: "/student/classic", label: "Focus & planner (classic)", icon: Wrench },
    { to: "/student/notifications", label: "Notifications", icon: Bell }
  ],
  teacher: [
    { to: "/teacher", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/teacher/courses", label: "Courses", icon: BookOpen },
    { to: "/teacher/assignments", label: "Assignments", icon: ClipboardList },
    { to: "/teacher/grading", label: "Grading", icon: ClipboardCheck },
    { to: "/teacher/analytics", label: "Analytics", icon: BarChart3 },
    { to: "/teacher/announcements", label: "Announcements", icon: Megaphone },
    { to: "/teacher/classic", label: "Classic dashboard", icon: Wrench },
    { to: "/teacher/notifications", label: "Notifications", icon: Bell }
  ],
  admin: [
    { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "/admin/users", label: "Users", icon: Users },
    { to: "/admin/departments", label: "Departments", icon: Building2 },
    { to: "/admin/courses", label: "Courses", icon: BookOpen },
    { to: "/admin/announcements", label: "Announcements", icon: Megaphone },
    { to: "/admin/audit-log", label: "Audit log", icon: ScrollText },
    { to: "/admin/notifications", label: "Notifications", icon: Bell }
  ]
};
