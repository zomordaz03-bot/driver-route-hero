import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useLocalizedText } from "@/i18n/use-localized-text";

export function SectionHeader({
  title,
  action,
  className,
}: {
  title: string;
  action?: ReactNode;
  className?: string;
}) {
  const { text } = useLocalizedText();
  return (
    <div className={cn("mb-2 flex items-center justify-between gap-2", className)}>
      <h2 className="text-sm font-bold tracking-tight text-muted-foreground">{text(title)}</h2>
      {action}
    </div>
  );
}

export function Section({
  title,
  action,
  children,
  className,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("mt-6 animate-fade-up", className)}>
      {title ? <SectionHeader title={title} action={action} /> : null}
      {children}
    </section>
  );
}

export function Surface({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-2xl border border-border bg-card p-4 shadow-sm", className)}>
      {children}
    </div>
  );
}

export function InfoRow({
  label,
  value,
  icon,
  strong,
}: {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  strong?: boolean;
}) {
  const { text, display } = useLocalizedText();
  return (
    <div className="flex items-center justify-between gap-3 py-2 text-sm">
      <span className="inline-flex items-center gap-2 text-muted-foreground">
        {icon}
        {text(label)}
      </span>
      <span className={cn("text-end", strong ? "text-base font-extrabold" : "font-semibold")}>
        {display(value)}
      </span>
    </div>
  );
}
