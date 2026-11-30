import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/i18n-provider";
import { useAppBack } from "./native-experience";

export function BackButton({ onClick, header = false }: { onClick?: () => void; header?: boolean }) {
  const { dir, locale } = useI18n();
  const goBack = useAppBack();
  const Icon = dir === "rtl" ? ArrowRight : ArrowLeft;
  const label = locale === "ar" ? "رجوع" : "Back";
  return (
    <Button type="button" variant={header ? "header" : "ghost"} size="icon" className="size-11 shrink-0" onClick={onClick ?? goBack} aria-label={label} title={label}>
      <Icon className="size-5" />
    </Button>
  );
}