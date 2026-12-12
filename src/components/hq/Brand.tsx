import { Link } from "@tanstack/react-router";
import { Activity } from "lucide-react";

export function Brand({ subtitle }: { subtitle?: string | undefined }) {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hero text-primary-foreground shadow-card">
        <Activity className="size-5" />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block text-lg font-extrabold tracking-tight text-foreground">HealthQueue</span>
        {subtitle ? <span className="block truncate text-xs text-muted-foreground">{subtitle}</span> : null}
      </span>
    </Link>
  );
}
