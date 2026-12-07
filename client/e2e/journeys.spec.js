import { test, expect } from "@playwright/test";
import { signIn, signOut, snap } from "./helpers.js";

test.describe.configure({ mode: "serial" });

test("visitor sees the landing page and reaches the login form", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("One workspace");
  await snap(page, "01-landing");
  await page.getByRole("link", { name: "Sign in to EduTrack" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await snap(page, "02-login");
});

test("wrong password shows the server's error", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email address").fill("student@demo.edutrack");
  await page.getByLabel("Password", { exact: true }).fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toContainText("Invalid email or password.");
});

test("student: dashboard → assignment → upload with progress → grade shows", async ({ page }) => {
  await signIn(page, "student");
  await expect(page.getByRole("heading", { name: /Welcome back, Aarav/ })).toBeVisible();
  await expect(page.getByText("Upcoming deadlines")).toBeVisible();
  await snap(page, "03-student-dashboard");

  await page.getByRole("link", { name: "Assignments", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Assignments", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Streams & buffers lab" }).click();
  await expect(page.getByRole("heading", { name: "Streams & buffers lab" })).toBeVisible();

  await page.getByLabel("Assignment file").setInputFiles({ name: "streams.txt", mimeType: "text/plain", buffer: Buffer.from("Readable, Writable and pipeline() with backpressure.") });
  await page.getByRole("button", { name: "Submit assignment" }).click();
  await expect(page.getByText("File uploaded successfully.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Upload new version" })).toBeVisible();
  await snap(page, "04-student-assignment-submitted");

  // A graded assignment from the demo data shows its grade and feedback.
  await page.getByRole("link", { name: "All assignments" }).click();
  await page.getByRole("link", { name: "Event loop essay" }).click();
  await expect(page.getByText("86%")).toBeVisible();
  await expect(page.getByText(/Clear explanation of the phases/)).toBeVisible();
});

test("student: focus, analytics, calendar, copilot, placement and study rooms", async ({ page }) => {
  await signIn(page, "student");

  await page.getByRole("link", { name: "Focus & tasks" }).click();
  await page.getByLabel("New task").fill("Revise the event loop");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("Revise the event loop")).toBeVisible();
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await snap(page, "05-student-focus");
  await page.getByRole("button", { name: "Pause" }).click();

  await page.getByRole("link", { name: "Learning analytics" }).click();
  await expect(page.getByRole("heading", { name: "Assignment completion" })).toBeVisible();
  await snap(page, "06-student-analytics");

  await page.getByRole("link", { name: "Calendar" }).click();
  await expect(page.getByRole("heading", { name: "Productivity calendar" })).toBeVisible();
  await snap(page, "07-student-calendar");

  await page.getByRole("link", { name: "AI Copilot" }).click();
  await expect(page.getByText("Demo mode", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "How does the event loop work?" }).click();
  await expect(page.getByText("The Node.js event loop")).toBeVisible();
  await snap(page, "08-student-copilot");

  await page.getByRole("link", { name: "Placement readiness" }).click();
  await page.getByLabel("Skill name").fill("Graph algorithms");
  await page.getByLabel("Skill level").selectOption("3");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("Graph algorithms")).toBeVisible();
  await snap(page, "09-student-placement");

  await page.getByRole("link", { name: "Study rooms" }).click();
  await page.getByLabel("Room name").fill("Node revision group");
  await page.getByRole("button", { name: "Create room" }).click();
  await expect(page.getByRole("heading", { name: "Node revision group" })).toBeVisible();
  await page.getByLabel("Message").fill("Who wants to revise streams tonight?");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("Who wants to revise streams tonight?")).toBeVisible();
  await snap(page, "10-student-study-room");

  // Role guard: a student cannot open the admin area.
  await page.goto("/admin/users");
  await expect(page).toHaveURL(/\/student$/);
  await signOut(page);
});

test("teacher: grade the new submission, check support and take attendance", async ({ page }) => {
  await signIn(page, "teacher");
  await expect(page.getByRole("heading", { name: "Grading queue" })).toBeVisible();
  await snap(page, "11-teacher-dashboard");

  await page.getByRole("link", { name: "Grading", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Grading", exact: true })).toBeVisible();
  await page.getByLabel("Assignment", { exact: true }).selectOption({ label: "CS301-D: Streams & buffers lab" });
  const score = page.getByLabel(/Score for Aarav/);
  await score.fill("88");
  await page.getByLabel(/Feedback for Aarav/).fill("Good explanation of backpressure.");
  await page.getByRole("button", { name: "Save grade" }).click();
  await expect(page.getByText(/student has been notified/)).toBeVisible();
  await snap(page, "12-teacher-grading");

  await page.getByRole("link", { name: "Student support" }).click();
  await expect(page.getByRole("heading", { name: "Student support" })).toBeVisible();
  await expect(page.getByText("Kabir Singh (Demo)")).toBeVisible();
  await snap(page, "13-teacher-support");

  await page.getByRole("link", { name: "Courses", exact: true }).click();
  await page.getByRole("link", { name: /CS301-D/ }).click();
  await page.getByRole("link", { name: "Attendance" }).click();
  await page.getByRole("button", { name: "Mark all present" }).click();
  await page.getByRole("button", { name: "Save attendance" }).click();
  await expect(page.getByText(/Attendance for .* saved/)).toBeVisible();
  await snap(page, "14-teacher-attendance");
  await signOut(page);
});

test("student sees the grade notification from the teacher", async ({ page }) => {
  await signIn(page, "student");
  await page.getByRole("link", { name: /Notifications/ }).first().click();
  await expect(page.getByText(/Graded: Streams & buffers lab \(88\/100\)/)).toBeVisible();
  await snap(page, "15-student-notifications");
  await signOut(page);
});

test("admin: overview, create an account, system health", async ({ page }) => {
  await signIn(page, "admin");
  await expect(page.getByRole("heading", { name: "Institution overview" })).toBeVisible();
  await snap(page, "16-admin-overview");

  await page.getByRole("link", { name: "Users", exact: true }).click();
  await page.getByRole("button", { name: "Create account" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Full name").fill("E2E Test Teacher");
  await dialog.getByLabel("Email").fill("e2e.teacher@example.com");
  await dialog.getByLabel("Role").selectOption("teacher");
  await dialog.getByLabel("Temporary password").fill("Welcome12345");
  await dialog.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Account created.")).toBeVisible();
  await expect(page.getByText("e2e.teacher@example.com")).toBeVisible();
  await snap(page, "17-admin-users");

  await page.getByRole("link", { name: "System health" }).click();
  await page.getByRole("button", { name: "Run" }).click();
  await expect(page.getByText("process.nextTick (next-tick queue)")).toBeVisible();
  await snap(page, "18-admin-system-health");
});

test("mobile layout: drawer navigation works", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, "student");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("dialog", { name: "Navigation" }).getByRole("link", { name: "Calendar" }).click();
  await expect(page.getByRole("heading", { name: "Productivity calendar" })).toBeVisible();
  // The demo data has deadlines this month: at least one day must show events.
  await expect(page.getByRole("button", { name: /: [1-9]\d* event\(s\)/ }).first()).toBeVisible();
  await snap(page, "19-mobile-calendar");
});
