import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n/i18n-provider";
import type { TranslationKey } from "@/i18n/translations";

export type ReasonOption = { value: string; labelKey: TranslationKey };

/**
 * Confirmation dialog for critical actions with an optional/required
 * reason picker and a free-text note. Returns the composed reason string.
 */
export function ReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  reasons,
  reasonRequired = false,
  confirmLabel,
  destructive = false,
  pending = false,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  reasons?: ReasonOption[];
  reasonRequired?: boolean;
  confirmLabel: string;
  destructive?: boolean;
  pending?: boolean;
  onConfirm: (reason?: string, reasonCode?: string) => void;
}) {
  const { t } = useI18n();
  const [value, setValue] = useState<string>("");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!open) {
      setValue("");
      setNote("");
    }
  }, [open]);

  const selected = reasons?.find((reason) => reason.value === value);
  const blocked = reasonRequired && !selected;

  const compose = () => {
    const label = selected ? t(selected.labelKey) : "";
    const trimmed = note.trim();
    const parts = [label, trimmed].filter(Boolean);
    return parts.length ? parts.join(" — ") : undefined;
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>

        {reasons?.length ? (
          <div className="space-y-2">
            <p className="text-xs font-bold text-muted-foreground">
              {reasonRequired ? t("reason.select") : t("reason.selectOptional")}
            </p>
            <RadioGroup value={value} onValueChange={setValue} className="gap-1">
              {reasons.map((reason) => (
                <Label
                  key={reason.value}
                  htmlFor={`reason-${reason.value}`}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm ${
                    value === reason.value ? "border-primary bg-primary/5" : "border-border"
                  }`}
                >
                  <RadioGroupItem id={`reason-${reason.value}`} value={reason.value} />
                  <span className="font-semibold">{t(reason.labelKey)}</span>
                </Label>
              ))}
            </RadioGroup>
          </div>
        ) : null}

        <Textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder={t("reason.notePlaceholder")}
          className="min-h-20 resize-none"
        />

        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t("common.cancel")}</AlertDialogCancel>
          <Button
            variant={destructive ? "destructive" : "default"}
            disabled={blocked || pending}
            onClick={() => onConfirm(compose(), selected?.value)}
          >
            {pending ? <Loader2 className="size-4 animate-spin" /> : null}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export const CANCEL_REASONS: ReasonOption[] = [
  { value: "customer_unreachable", labelKey: "reason.customerUnreachable" },
  { value: "store_closed", labelKey: "reason.storeClosed" },
  { value: "wrong_address", labelKey: "reason.wrongAddress" },
  { value: "vehicle_issue", labelKey: "reason.vehicleIssue" },
  { value: "other", labelKey: "reason.other" },
];

export const NAV_STOP_REASONS: ReasonOption[] = [
  { value: "arrived", labelKey: "reason.navArrived" },
  { value: "break", labelKey: "reason.navBreak" },
  { value: "route_issue", labelKey: "reason.navRouteIssue" },
  { value: "battery", labelKey: "reason.navBattery" },
  { value: "other", labelKey: "reason.other" },
];
