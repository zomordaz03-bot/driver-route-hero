import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Bell, CheckCheck } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { ListSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { EmptyState } from "@/components/common/empty-state";
import { useI18n } from "@/i18n/i18n-provider";
import { useMarkNotificationsRead, useNotifications } from "@/features/data-hooks";
import { notificationService } from "@/features/notifications/notification-service";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => ({
    meta: [
      { title: "الإشعارات — مندوب أهو" },
      { name: "description", content: "تنبيهات الطلبات، التحويلات المالية، وتحديثات المنصة." },
      { property: "og:title", content: "الإشعارات — مندوب أهو" },
      { property: "og:description", content: "لا يفوتك أي طلب أو تحويل." },
    ],
  }),
  component: NotificationsPage,
});

function NotificationsPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const query = useNotifications();
  const markAll = useMarkNotificationsRead();
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <AppShell title={t("notifications.title")}>
      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState title={t("notifications.empty")} icon={<Bell className="size-6" />} />
      ) : (
        <div className="space-y-3">
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => markAll.mutate()}
            disabled={markAll.isPending}
          >
            <CheckCheck className="size-4" />
            {t("notifications.markAll")}
          </Button>

          <ul className="space-y-2">
            {items.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  className={
                    n.read
                      ? "w-full rounded-2xl border border-border bg-card p-4 text-start"
                      : "w-full rounded-2xl border border-primary/40 bg-primary/5 p-4 text-start"
                  }
                  onClick={() => {
                    const path = n.deepLink
                      ? notificationService.resolveDeepLink(n.deepLink)
                      : null;
                    if (path === "/orders/available") navigate({ to: "/orders/available" });
                  }}
                >
                  <p className="text-sm font-bold">{n.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{n.body}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground" dir="ltr">
                    {new Date(n.createdAt).toLocaleString("ar-EG")}
                  </p>
                </button>
              </li>
            ))}
          </ul>

          {query.hasNextPage ? (
            <Button
              variant="outline"
              className="w-full"
              onClick={() => query.fetchNextPage()}
              disabled={query.isFetchingNextPage}
            >
              {query.isFetchingNextPage ? t("common.loading") : t("common.more")}
            </Button>
          ) : null}
        </div>
      )}
    </AppShell>
  );
}
