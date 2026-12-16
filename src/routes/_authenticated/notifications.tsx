import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Bell,
  BellRing,
  CheckCheck,
  Megaphone,
  Package,
  Store,
  Trash2,
  User,
  Wallet as WalletIcon,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ListSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { EmptyState } from "@/components/common/empty-state";
import { useI18n } from "@/i18n/i18n-provider";
import { useLocalizedText } from "@/i18n/use-localized-text";
import { useBi } from "@/i18n/bilingual";
import { useMarkNotificationsRead, useNotifications } from "@/features/data-hooks";
import { notificationService } from "@/features/notifications/notification-service";
import {
  markNotificationRead,
  useNotificationCenter,
  type NotificationCategory,
} from "@/data/notification-center";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => ({
    meta: [
      { title: "الإشعارات — مندوب أهو" },
      { name: "description", content: "تنبيهات الطلبات، التحويلات المالية، وتحديثات المنصة." },
      { property: "og:title", content: "الإشعارات — مندوب أهو" },
      { property: "og:description", content: "لا يفوتك أي طلب أو تحويل." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NotificationsPage,
});

const ICONS: Record<NotificationCategory, React.ReactNode> = {
  order_new: <Package className="size-4" />,
  order_accepted: <Package className="size-4" />,
  order_cancelled: <XCircle className="size-4" />,
  customer: <User className="size-4" />,
  restaurant: <Store className="size-4" />,
  earnings: <WalletIcon className="size-4" />,
  promo: <Megaphone className="size-4" />,
  system: <BellRing className="size-4" />,
};

type Item = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  category: NotificationCategory;
  deepLink?: string | undefined;
  local: boolean;
};

function NotificationsPage() {
  const { t, locale } = useI18n();
  const { text } = useLocalizedText();
  const bi = useBi();
  const navigate = useNavigate();
  const query = useNotifications();
  const markAllRemote = useMarkNotificationsRead();
  const center = useNotificationCenter();
  const [tab, setTab] = useState<"all" | "unread">("all");

  const items = useMemo<Item[]>(() => {
    const remote: Item[] = (query.data?.pages.flatMap((p) => p.items) ?? []).map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      createdAt: n.createdAt,
      read: n.read,
      category: n.type === "order" ? "order_new" : n.type === "payout" ? "earnings" : "system",
      deepLink: n.deepLink,
      local: false,
    }));
    const local: Item[] = center.items.map((n) => ({ ...n, local: true }));
    return [...local, ...remote].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [query.data, center.items]);

  const visible = tab === "unread" ? items.filter((item) => !item.read) : items;
  const unread = items.filter((item) => !item.read).length;

  const open = (item: Item) => {
    if (item.local) markNotificationRead(item.id);
    const path = item.deepLink ? notificationService.resolveDeepLink(item.deepLink) : null;
    if (!path) return;
    if (path.startsWith("/orders/") && !path.endsWith("/available")) {
      navigate({ to: "/orders/$orderId", params: { orderId: path.split("/")[2]! } });
    } else if (path === "/orders/available") {
      navigate({ to: "/orders/available" });
    } else if (path === "/wallet") {
      navigate({ to: "/wallet" });
    }
  };

  return (
    <AppShell title={t("notifications.title")}>
      <Tabs value={tab} onValueChange={(v) => setTab(v as "all" | "unread")}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="all">{bi("الكل", "All")}</TabsTrigger>
          <TabsTrigger value="unread">
            {bi("غير مقروء", "Unread")} {unread ? `(${unread})` : ""}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            center.markAllRead();
            markAllRemote.mutate();
          }}
          disabled={markAllRemote.isPending}
        >
          <CheckCheck className="size-4" />
          {t("notifications.markAll")}
        </Button>
        <Button variant="ghost" size="sm" onClick={center.clear}>
          <Trash2 className="size-4" />
          {bi("مسح المحلي", "Clear local")}
        </Button>
      </div>

      <div className="mt-3">
        {query.isPending && items.length === 0 ? (
          <ListSkeleton />
        ) : query.isError && items.length === 0 ? (
          <ErrorState onRetry={() => query.refetch()} />
        ) : visible.length === 0 ? (
          <EmptyState title={t("notifications.empty")} icon={<Bell className="size-6" />} />
        ) : (
          <ul className="space-y-2">
            {visible.map((n) => (
              <li key={`${n.local ? "l" : "r"}-${n.id}`}>
                <button
                  type="button"
                  onClick={() => open(n)}
                  className={
                    n.read
                      ? "flex w-full gap-3 rounded-2xl border border-border bg-card p-4 text-start"
                      : "flex w-full gap-3 rounded-2xl border border-primary/40 bg-primary/5 p-4 text-start"
                  }
                >
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
                    {ICONS[n.category]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-sm font-bold">{text(n.title)}</span>
                      {!n.read ? <span className="size-2 shrink-0 rounded-full bg-primary" /> : null}
                    </span>
                    <span className="mt-1 block text-sm text-muted-foreground">{text(n.body)}</span>
                    <span className="mt-1 block text-[11px] text-muted-foreground" dir="ltr">
                      {new Date(n.createdAt).toLocaleString(locale === "en" ? "en-GB" : "ar-EG-u-nu-latn")}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {query.hasNextPage ? (
          <Button
            variant="outline"
            className="mt-3 w-full"
            onClick={() => query.fetchNextPage()}
            disabled={query.isFetchingNextPage}
          >
            {query.isFetchingNextPage ? t("common.loading") : t("common.more")}
          </Button>
        ) : null}
      </div>
    </AppShell>
  );
}
