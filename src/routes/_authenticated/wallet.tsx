import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { StatsSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { EmptyState } from "@/components/common/empty-state";
import { useI18n } from "@/i18n/i18n-provider";
import { useWallet } from "@/features/data-hooks";

export const Route = createFileRoute("/_authenticated/wallet")({
  head: () => ({
    meta: [
      { title: "المحفظة — مندوب أهو" },
      { name: "description", content: "رصيدك، النقدية بحوزتك، وكل حركاتك المالية." },
      { property: "og:title", content: "المحفظة — مندوب أهو" },
      { property: "og:description", content: "تابع رصيدك واطلب السحب في أي وقت." },
    ],
  }),
  component: WalletPage,
});

function WalletPage() {
  const { t, formatMoney } = useI18n();
  const query = useWallet();

  return (
    <AppShell title={t("wallet.title")}>
      {query.isPending ? (
        <StatsSkeleton />
      ) : query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-primary p-4 text-primary-foreground">
              <p className="text-xs opacity-80">{t("wallet.balance")}</p>
              <p className="mt-1 text-xl font-extrabold">{formatMoney(query.data.balance)}</p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="text-xs text-muted-foreground">{t("wallet.cashInHand")}</p>
              <p className="mt-1 text-xl font-extrabold">{formatMoney(query.data.cashInHand)}</p>
            </div>
          </div>

          <Button className="h-11 w-full" onClick={() => toast.success(t("wallet.withdraw"))}>
            {t("wallet.withdraw")}
          </Button>

          <section>
            <h2 className="mb-2 text-sm font-bold text-muted-foreground">
              {t("wallet.transactions")}
            </h2>
            {query.data.transactions.length === 0 ? (
              <EmptyState title={t("wallet.noTransactions")} />
            ) : (
              <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
                {query.data.transactions.map((tx) => (
                  <li key={tx.id} className="flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{tx.description}</p>
                      <p className="text-xs text-muted-foreground" dir="ltr">
                        {new Date(tx.createdAt).toLocaleString("ar-EG")}
                      </p>
                    </div>
                    <span
                      className={
                        tx.amount >= 0
                          ? "text-sm font-extrabold text-success"
                          : "text-sm font-extrabold text-destructive"
                      }
                    >
                      {formatMoney(tx.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}
