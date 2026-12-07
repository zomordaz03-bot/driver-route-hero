import { useLocalizedText } from "@/i18n/use-localized-text";
import { Link, useRouterState } from "@tanstack/react-router";
import { BellRing, ChevronLeft } from "lucide-react";
import { useActiveOrder, useAvailableOrders } from "@/features/data-hooks";
import { useSession } from "@/features/session/session-context";
import { canReceiveOffers, isOpenOffer } from "./offer-policy";
import { allowedUnderCashBlock } from "@/features/wallet/cash-limit";
import { useCashBlock } from "@/features/wallet/use-cash-block";
import { useDeliveryCoverage } from "@/features/config/use-delivery-coverage";
import { orderIsDeliverable } from "@/data/delivery-coverage";

/**
 * Non-blocking alert across every signed-in screen: tells the driver how many
 * open offers exist and opens the stacked list so they can pick one.
 */
export function IncomingOrderOffer() {
  const { text, template } = useLocalizedText();
  const { driver } = useSession();
  const available = useAvailableOrders();
  const active = useActiveOrder();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const cash = useCashBlock();
  const coverage = useDeliveryCoverage();
  const eligible = canReceiveOffers(driver?.availability, Boolean(active.data), driver?.documentsVerified);
  const count = eligible && active.isSuccess
    ? (available.data?.pages.flatMap((p) => p.items)
        .filter((o) => isOpenOffer(o) && orderIsDeliverable(o, coverage) && allowedUnderCashBlock(o, cash.blocked)).length ?? 0)
    : 0;

  if (count === 0 || pathname.startsWith("/orders/available")) return null;

  return (
    <Link
      to="/orders/available"
      className="fixed inset-x-3 z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-primary px-4 py-3 text-primary-foreground shadow-lg animate-in slide-in-from-bottom-4"
      style={{ bottom: "calc(env(safe-area-inset-bottom) + 5.5rem)" }}
    >
      <BellRing className="h-5 w-5 animate-pulse" />
      <span className="flex-1 font-semibold">
        {count === 1 ? text("طلب جديد متاح") : template("{{0}} طلبات جديدة متاحة", [count])} {text("— اختار اللي يناسبك")}</span>
      <ChevronLeft className="h-5 w-5" />
    </Link>
  );
}
