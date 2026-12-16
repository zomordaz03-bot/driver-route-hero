import { savedLocale } from "@/i18n/locale-policy";
import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Building2, CreditCard, Smartphone } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatsSkeleton } from "@/components/common/skeletons";
import { EmptyState } from "@/components/common/empty-state";
import { useI18n } from "@/i18n/i18n-provider";
import { useWallet, useWithdrawals, useRequestWithdrawal } from "@/features/data-hooks";
import { WithdrawalStatusBadge } from "@/features/wallet/withdrawal-status-badge";
import { MIN_WITHDRAWAL } from "@/data/withdrawals-store";
import type { WithdrawalMethod } from "@/data/types";

export const Route = createFileRoute("/_authenticated/wallet/withdraw")({
  head: () => ({
    meta: [
      { title: "سحب الأرباح — مندوب أهو" },
      { name: "description", content: "اطلب تحويل أرباحك وتابع حالة الطلب وسجل المعاملات." },
      { property: "og:title", content: "سحب الأرباح — مندوب أهو" },
      { property: "og:description", content: "تحويل سريع لأرباحك على إنستاباي أو المحفظة أو البنك." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WithdrawPage,
});

const METHODS: { value: WithdrawalMethod; label: string; hint: string; icon: typeof Smartphone }[] = [
  { value: "instapay", label: "إنستاباي", hint: "رقم الهاتف أو عنوان إنستاباي", icon: Smartphone },
  { value: "wallet", label: "محفظة إلكترونية", hint: "رقم المحفظة (فودافون/اتصالات...)", icon: CreditCard },
  { value: "bank", label: "حساب بنكي", hint: "رقم الحساب أو IBAN", icon: Building2 },
];

function WithdrawPage() {
  const { text, template, display } = useLocalizedText();
  const { formatMoney } = useI18n();
  const navigate = useNavigate();
  const wallet = useWallet();
  const withdrawals = useWithdrawals();
  const request = useRequestWithdrawal();

  const [method, setMethod] = useState<WithdrawalMethod>("instapay");
  const [amount, setAmount] = useState("");
  const [destination, setDestination] = useState("");

  const pending = (withdrawals.data ?? [])
    .filter((item) => item.status === "pending" || item.status === "approved")
    .reduce((total, item) => total + item.amount, 0);
  const available = Math.max(0, (wallet.data?.balance ?? 0) - pending);
  const selected = METHODS.find((item) => item.value === method) ?? METHODS[0];
  if (!selected) return null;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value < MIN_WITHDRAWAL) {
      toast.error(template("أقل مبلغ للسحب {{0}} ج.م", [MIN_WITHDRAWAL]));
      return;
    }
    if (value > available) {
      toast.error(text("المبلغ أكبر من الرصيد المتاح للسحب"));
      return;
    }
    if (destination.trim().length < 6) {
      toast.error(text("أدخل بيانات التحويل بشكل صحيح"));
      return;
    }
    request.mutate(
      { amount: value, method, destination: destination.trim() },
      {
        onSuccess: () => {
          toast.success(text("تم إرسال طلب السحب، سيتم مراجعته خلال 24 ساعة"));
          setAmount("");
          setDestination("");
          void navigate({ to: "/wallet" });
        },
        onError: () => toast.error(text("تعذّر إرسال الطلب، حاول مرة أخرى")),
      },
    );
  };

  return (
    <AppShell title={text("سحب الأرباح")} showBack>
      {wallet.isPending ? (
        <StatsSkeleton />
      ) : (
        <div className="space-y-5">
          <div className="rounded-3xl border border-border bg-card p-5">
            <p className="text-xs text-muted-foreground">{text("المتاح للسحب")}</p>
            <p className="mt-1 text-3xl font-extrabold text-primary">{formatMoney(available)}</p>
            <p className="mt-2 text-xs text-muted-foreground">
              {text("أقل مبلغ")}{" "}{display(MIN_WITHDRAWAL)} {text("ج.م · التحويل خلال 24–48 ساعة عمل")}</p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {METHODS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setMethod(item.value)}
                  className={`flex flex-col items-center gap-1 rounded-2xl border p-3 text-xs font-bold transition ${
                    method === item.value
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-border bg-card text-muted-foreground"
                  }`}
                >
                  <item.icon className="size-5" />
                  {display(item.label)}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <Label htmlFor="amount">{text("المبلغ")}</Label>
              <Input
                id="amount"
                inputMode="decimal"
                placeholder={`${MIN_WITHDRAWAL}`}
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                className="h-12"
              />
              <div className="flex gap-2">
                {[0.25, 0.5, 1].map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setAmount(String(Math.floor(available * ratio)))}
                    className="rounded-full bg-muted px-3 py-1 text-xs font-semibold"
                  >
                    {ratio === 1 ? text("الكل") : `${ratio * 100}%`}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="destination">{display(selected.hint)}</Label>
              <Input
                id="destination"
                dir="ltr"
                value={destination}
                onChange={(event) => setDestination(event.target.value)}
                className="h-12"
              />
            </div>

            <Button type="submit" className="h-12 w-full" disabled={request.isPending}>
              {request.isPending ? text("جاري الإرسال...") : text("إرسال طلب السحب")}
            </Button>
          </form>

          <section>
            <h2 className="mb-2 text-sm font-bold">{text("سجل طلبات السحب")}</h2>
            {(withdrawals.data ?? []).length === 0 ? (
              <EmptyState title={text("لا توجد طلبات سحب سابقة")} />
            ) : (
              <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
                {(withdrawals.data ?? []).map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="text-sm font-bold">{formatMoney(item.amount)}</p>
                      <p className="truncate text-xs text-muted-foreground" dir="ltr">
                        {display(item.destination)}
                      </p>
                      <p className="text-xs text-muted-foreground" dir="ltr">
                        {new Date(item.createdAt).toLocaleString(savedLocale() === "en" ? "en-GB" : "ar-EG-u-nu-latn")}
                      </p>
                    </div>
                    <WithdrawalStatusBadge status={item.status} />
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
