import {
  Activity, BarChart3, Bell, BookOpen, Bot, Building2, CalendarDays, ClipboardCheck, ClipboardList, HeartHandshake,
  LayoutDashboard, LineChart, Megaphone, ScrollText, Target, Timer, UserCog, Users, UsersRound
} from "lucide-react";

/**
 * Sidebar entries per role, grouped into sections ({ section } entries are
 * headings). Only pages that exist and work are listed.
 * `end: true` = active only on an exact path match.
 */
export const NAVIGATION = {
  student: [
    { section: "Academics" },
    { to: "/student", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/student/assignments", label: "Assignments", icon: ClipboardList },
    { to: "/student/courses", label: "Courses & attendance", icon: BookOpen },
    { to: "/student/calendar", label: "Calendar", icon: CalendarDays },
    { section: "Productivity" },
    { to: "/student/focus", label: "Focus & tasks", icon: Timer },
    { to: "/student/analytics", label: "Learning analytics", icon: LineChart },
    { to: "/student/rooms", label: "Study rooms", icon: UsersRound },
    { section: "Growth" },
    { to: "/student/copilot", label: "AI Copilot", icon: Bot },
    { to: "/student/placement", label: "Placement readiness", icon: Target },
    { section: "Account" },
    { to: "/student/notifications", label: "Notifications", icon: Bell },
    { to: "/student/profile", label: "Profile & settings", icon: UserCog }
  ],
  teacher: [
    { section: "Teaching" },
    { to: "/teacher", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/teacher/courses", label: "Courses", icon: BookOpen },
    { to: "/teacher/assignments", label: "Assignments", icon: ClipboardList },
    { to: "/teacher/grading", label: "Grading", icon: ClipboardCheck },
    { section: "Insights" },
    { to: "/teacher/support", label: "Student support", icon: HeartHandshake },
    { to: "/teacher/analytics", label: "Analytics", icon: BarChart3 },
    { to: "/teacher/announcements", label: "Announcements", icon: Megaphone },
    { section: "Account" },
    { to: "/teacher/notifications", label: "Notifications", icon: Bell },
    { to: "/teacher/profile", label: "Profile & settings", icon: UserCog }
  ],
  admin: [
    { section: "Institution" },
    { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "/admin/users", label: "Users", icon: Users },
    { to: "/admin/departments", label: "Departments", icon: Building2 },
    { to: "/admin/courses", label: "Courses", icon: BookOpen },
    { to: "/admin/announcements", label: "Announcements", icon: Megaphone },
    { section: "Operations" },
    { to: "/admin/system", label: "System health", icon: Activity },
    { to: "/admin/audit-log", label: "Audit log", icon: ScrollText },
    { section: "Account" },
    { to: "/admin/notifications", label: "Notifications", icon: Bell },
    { to: "/admin/profile", label: "Profile & settings", icon: UserCog }
  ]
};
