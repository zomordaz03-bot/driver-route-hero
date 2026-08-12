import { createFileRoute, Link } from "@tanstack/react-router";
import { BadgeCheck, Clock, FileCheck2, LifeBuoy } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/common/section";
import { useI18n } from "@/i18n/i18n-provider";
import { useSession } from "@/features/session/session-context";
import { cn } from "@/lib/utils";
import type { TranslationKey } from "@/i18n/translations";

export const Route = createFileRoute("/_authenticated/verification")({
  head: () => ({
    meta: [
      { title: "توثيق الحساب — مندوب أهو" },
      { name: "description", content: "تابع حالة مراجعة مستنداتك وجاهزية حسابك لاستقبال الطلبات." },
      { property: "og:title", content: "توثيق الحساب — مندوب أهو" },
      { property: "og:description", content: "حالة المستندات ومراجعة فريق العمليات." },
    ],
  }),
  component: VerificationPage,
});

const docs: TranslationKey[] = [
  "verify.docId",
  "verify.docLicense",
  "verify.docVehicle",
  "verify.docPhoto",
];

function VerificationPage() {
  const { t } = useI18n();
  const { driver } = useSession();
  const verified = driver?.documentsVerified ?? false;

  return (
    <AppShell title={t("verify.title")} showBack>
      <Surface
        className={cn(
          "animate-fade-up text-center",
          verified ? "border-success/40 bg-success/10" : "border-warning/40 bg-warning/10",
        )}
      >
        <div
          className={cn(
            "mx-auto flex size-16 items-center justify-center rounded-2xl",
            verified ? "bg-success/20 text-success" : "bg-warning/20 text-warning",
          )}
        >
          {verified ? <BadgeCheck className="size-8" /> : <Clock className="size-8" />}
        </div>
        <p className="mt-3 text-lg font-extrabold">
          {verified ? t("verify.approved") : t("verify.pending")}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {verified ? t("verify.approvedDesc") : t("verify.pendingDesc")}
        </p>
      </Surface>

      <p className="mt-6 text-sm text-muted-foreground">{t("verify.desc")}</p>

      <ul className="mt-3 space-y-2">
        {docs.map((key, i) => {
          const approved = verified || i < 2;
          return (
            <li
              key={key}
              className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5"
            >
              <span
                className={cn(
                  "flex size-10 items-center justify-center rounded-xl",
                  approved ? "bg-success/15 text-success" : "bg-warning/15 text-warning",
                )}
              >
                <FileCheck2 className="size-5" />
              </span>
              <span className="flex-1 text-sm font-semibold">{t(key)}</span>
              <span
                className={cn(
                  "rounded-full px-2.5 py-1 text-xs font-semibold",
                  approved ? "bg-success/15 text-success" : "bg-warning/20 text-warning",
                )}
              >
                {approved ? t("verify.statusApproved") : t("verify.statusPending")}
              </span>
            </li>
          );
        })}
      </ul>

      <Button asChild variant="outline" className="mt-6 h-12 w-full">
        <Link to="/support">
          <LifeBuoy className="size-4" />
          {t("verify.contact")}
        </Link>
      </Button>
    </AppShell>
  );
}
