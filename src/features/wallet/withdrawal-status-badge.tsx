import { useLocalizedText } from "@/i18n/use-localized-text";
import type { WithdrawalStatus } from "@/data/types";

const MAP: Record<WithdrawalStatus, { label: string; className: string }> = {
  pending: { label: "قيد المراجعة", className: "bg-warning/15 text-warning" },
  approved: { label: "تمت الموافقة", className: "bg-primary/10 text-primary" },
  paid: { label: "تم التحويل", className: "bg-success/15 text-success" },
  rejected: { label: "مرفوض", className: "bg-destructive/10 text-destructive" },
};

export function WithdrawalStatusBadge({ status }: { status: WithdrawalStatus }) {
  const { display } = useLocalizedText();
  const item = MAP[status];
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-bold ${item.className}`}>
      {display(item.label)}
    </span>
  );
}
