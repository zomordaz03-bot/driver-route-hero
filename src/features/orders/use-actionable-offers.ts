import { useAvailableOrders } from "@/features/data-hooks";
import { useCashBlock } from "@/features/wallet/use-cash-block";
import { useDeliveryCoverage } from "@/features/config/use-delivery-coverage";
import { orderIsDeliverable } from "@/data/delivery-coverage";
import { allowedUnderCashBlock } from "@/features/wallet/cash-limit";
import { isActionableOffer } from "./offer-policy";

/** Offers the driver can accept — shared by the list, banner, ringtone and demand hint. */
export function useActionableOffers() {
  const query = useAvailableOrders();
  const cash = useCashBlock();
  const coverage = useDeliveryCoverage();
  const orders = query.data?.pages.flatMap((p) => p.items).filter((o) =>
    isActionableOffer(o, { deliverable: (x) => orderIsDeliverable(x, coverage), cashAllowed: (x) => allowedUnderCashBlock(x, cash.blocked) }),
  ) ?? [];
  return { query, orders };
}
