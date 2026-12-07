import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { BadgeCheck, Clock, FileWarning, ShieldQuestion, Users } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Surface } from "@/components/common/section";
import { Button } from "@/components/ui/button";
import { useBi } from "@/i18n/bilingual";
import { cn } from "@/lib/utils";
import { toAppError } from "@/data/api/client";
import {
  listRiderVerifications,
  type RiderVerificationStatus,
} from "@/data/api/admin-api";

export const Route = createFileRoute("/_authenticated/admin/verification")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "مراجعة توثيق المندوبين — لوحة العمليات" },
      {
        name: "description",
        content: "تابع حالة توثيق كل مندوب: غير موثق، قيد المراجعة، مرفوض، أو مقبول.",
      },
      { property: "og:title", content: "مراجعة توثيق المندوبين — لوحة العمليات" },
      { property: "og:description", content: "قائمة المندوبين وحالة مستنداتهم وسجل القرارات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminVerificationList,
});

const TABS: { id: RiderVerificationStatus; ar: string; en: string }[] = [
  { id: "unverified", ar: "غير موثق", en: "Unverified" },
  { id: "pending", ar: "قيد المراجعة", en: "In review" },
  { id: "rejected", ar: "مرفوض", en: "Rejected" },
  { id: "approved", ar: "مقبول", en: "Approved" },
];

export const STATUS_STYLE: Record<RiderVerificationStatus, string> = {
  unverified: "bg-muted text-muted-foreground",
  pending: "bg-warning/20 text-warning",
  rejected: "bg-destructive/15 text-destructive",
  approved: "bg-success/15 text-success",
};

function AdminVerificationList() {
  const { display } = useLocalizedText();
  const bi = useBi();
  const [tab, setTab] = useState<RiderVerificationStatus>("pending");

  const riders = useQuery({
    queryKey: ["admin", "verifications", tab],
    queryFn: () => listRiderVerifications(tab),
    staleTime: 20_000,
  });

  const items = riders.data;

  return (
    <AppShell title={bi("مراجعة التوثيق", "Verification review")} showBack>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((entry) => (
          <Button
            key={entry.id}
            type="button"
            onClick={() => setTab(entry.id)}
            className={cn(
              "shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition",
              tab === entry.id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground",
            )}
          >
            {bi(entry.ar, entry.en)}
          </Button>
        ))}
      </div>

      {riders.isLoading ? (
        <Surface className="mt-4 text-center text-sm text-muted-foreground">
          {bi("جارٍ التحميل…", "Loading…")}
        </Surface>
      ) : items === null || items === undefined ? (
        <Surface className="mt-4 border-warning/40 bg-warning/10">
          <div className="flex items-start gap-2">
            <ShieldQuestion className="mt-0.5 size-5 text-warning" />
            <div>
              <p className="text-sm font-bold">
                {riders.isError ? bi("تعذر الوصول إلى مراجعة المندوبين", "Could not access rider reviews") : bi("مراجعة المندوبين غير متاحة حاليًا", "Rider review is unavailable")}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{riders.isError ? toAppError(riders.error).message : bi("يلزم تفعيل خدمة مراجعة المستندات وحفظ الصور على الخادم.", "Document review and photo storage must be enabled on the server.")}</p>
            </div>
          </div>
        </Surface>
      ) : items.length === 0 ? (
        <Surface className="mt-4 text-center text-sm text-muted-foreground">
          <Users className="mx-auto size-6" />
          <p className="mt-2">{bi("لا يوجد مندوبون في هذه الحالة", "No riders in this state")}</p>
        </Surface>
      ) : (
        <ul className="mt-4 space-y-2">
          {items.map((rider) => (
            <li key={rider.riderId}>
              <Link
                to="/admin/verification/$riderId"
                params={{ riderId: rider.riderId }}
                className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5"
              >
                <span
                  className={cn(
                    "flex size-10 items-center justify-center rounded-xl",
                    STATUS_STYLE[rider.status],
                  )}
                >
                  {rider.status === "approved" ? (
                    <BadgeCheck className="size-5" />
                  ) : rider.status === "rejected" ? (
                    <FileWarning className="size-5" />
                  ) : (
                    <Clock className="size-5" />
                  )}
                </span>
                <span className="flex-1">
                  <span className="block text-sm font-bold">{display(rider.fullName)}</span>
                  <span className="block text-xs text-muted-foreground" dir="ltr">
                    {display(rider.phone)} · {display(rider.documentsApproved)}/{display(rider.documentsTotal)}
                  </span>
                </span>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-1 text-xs font-semibold",
                    STATUS_STYLE[rider.status],
                  )}
                >
                  {bi(
                    TABS.find((entry) => entry.id === rider.status)?.ar ?? "",
                    TABS.find((entry) => entry.id === rider.status)?.en ?? "",
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Button asChild variant="outline" className="mt-6 h-11 w-full">
        <Link to="/home">{bi("رجوع للرئيسية", "Back to home")}</Link>
      </Button>
    </AppShell>
  );
}
