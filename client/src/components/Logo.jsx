import { GraduationCap } from "lucide-react";
import { cn } from "../lib/cn";

export function Logo({ inverted = false, className }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="grid size-8 place-items-center rounded-lg bg-brand-500 text-white">
        <GraduationCap className="size-[18px]" aria-hidden="true" />
      </span>
      <span className={cn("text-[15px] font-semibold tracking-tight", inverted ? "text-white" : "text-fg")}>
        EduTrack
      </span>
    </span>
  );
}
