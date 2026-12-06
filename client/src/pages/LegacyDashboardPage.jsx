import { useState } from "react";
import { Spinner } from "../components/ui";

/**
 * Embeds an original vanilla-JS dashboard (legacy/student.html or
 * legacy/teacher.html) inside the new shell, so every existing feature keeps
 * working while each one is rebuilt as a React page. The Vite proxy serves
 * the page from the same origin, so the session cookie applies as usual.
 */
export default function LegacyDashboardPage({ page }) {
  const [loaded, setLoaded] = useState(false);

  return (
    <div className="relative -mx-4 -my-6 sm:-mx-6 lg:-mx-8 lg:-my-8">
      {!loaded && (
        <div className="absolute inset-0 grid place-items-center text-brand-600">
          <Spinner className="size-7" label="Loading dashboard" />
        </div>
      )}
      <iframe
        src={`/${page}.html`}
        title={`${page === "teacher" ? "Teacher" : "Student"} dashboard`}
        onLoad={() => setLoaded(true)}
        className="block h-[calc(100dvh-3.5rem)] w-full border-0 lg:h-dvh"
      />
    </div>
  );
}
