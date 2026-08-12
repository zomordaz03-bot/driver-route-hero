import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function StatTile({
  icon,
  label,
  value,
  hint,
  tone = "default",
  className,
}: {
  icon?: ReactNode;
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "primary" | "accent";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl p-4 transition-transform active:scale-[0.98]",
        tone === "primary" && "bg-primary text-primary-foreground shadow-md",
        tone === "accent" && "bg-accent text-accent-foreground",
        tone === "default" && "border border-border bg-card",
        className,
      )}
    >
      <div className="flex items-center gap-1.5 text-xs font-medium opacity-80">
        {icon}
        {label}
      </div>
      <p className="mt-2 text-xl font-extrabold leading-tight">{value}</p>
      {hint ? <p className="mt-1 text-[11px] opacity-70">{hint}</p> : null}
    </div>
  );
}

export function ProgressStat({
  label,
  value,
  percent,
}: {
  label: string;
  value: string;
  percent: number;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-bold">{value}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-500"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
