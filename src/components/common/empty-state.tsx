import type { ReactNode } from "react";
import { Inbox } from "lucide-react";
import { useLocalizedText } from "@/i18n/use-localized-text";

export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  const { text } = useLocalizedText();
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-card/50 px-6 py-12 text-center">
      <div className="flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
        {icon ?? <Inbox className="size-6" />}
      </div>
      <p className="text-base font-semibold text-foreground">{text(title)}</p>
      {description ? <p className="text-sm text-muted-foreground">{text(description)}</p> : null}
      {action}
    </div>
  );
}
