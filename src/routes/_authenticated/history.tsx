import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { ListSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { EmptyState } from "@/components/common/empty-state";
import { useI18n } from "@/i18n/i18n-provider";
import { useOrderHistory } from "@/features/data-hooks";
import { OrderCard } from "@/features/orders/order-card";

export const Route = createFileRoute("/_authenticated/history")({
  head: () => ({
    meta: [
      { title: "سجل الطلبات — مندوب أهو" },
      { name: "description", content: "راجع كل الطلبات التي قمت بتوصيلها وعائد كل طلب." },
      { property: "og:title", content: "سجل الطلبات — مندوب أهو" },
      { property: "og:description", content: "أرشيف كامل لطلباتك السابقة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HistoryPage,
});

function HistoryPage() {
  const { text } = useLocalizedText();
  const { t } = useI18n();
  const query = useOrderHistory();
  const orders = query.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <AppShell title={t("orders.history")}>
      <Button asChild variant="outline" className="mb-3 w-full">
        <Link to="/reports">{text("تقارير التوصيل حسب الهاب والنطاق")}</Link>
      </Button>
      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : orders.length === 0 ? (
        <EmptyState title={t("orders.noHistory")} />
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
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
