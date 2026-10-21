import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { useActiveOrder, useAvailableOrders, useOrderActions } from "@/features/data-hooks";
import { useSession } from "@/features/session/session-context";
import { toAppError } from "@/data/api/client";
import { OrderRequestModal } from "./order-request-modal";
import { canReceiveOffers, isOpenOffer } from "./offer-policy";

/** One incoming offer surface across every signed-in screen. */
export function IncomingOrderOffer() {
  const { driver } = useSession();
  const available = useAvailableOrders();
  const active = useActiveOrder();
  const { accept, reject } = useOrderActions();
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());
  const eligible = canReceiveOffers(driver?.availability, Boolean(active.data));
  const order = eligible && active.isSuccess
    ? available.data?.pages.flatMap((page) => page.items).find((item) => isOpenOffer(item) && !dismissed.has(item.id)) ?? null
    : null;
  const busy = accept.isPending || reject.isPending;
  const dismiss = (id: string) => setDismissed((previous) => new Set([...previous, id]));

  return <OrderRequestModal
    order={order}
    open={order !== null}
    busy={busy}
    onAccept={(offer) => accept.mutate(offer.id, {
      onSuccess: () => {
        dismiss(offer.id);
        toast.success("تم قبول الطلب — اتوجّه للمتجر");
        void navigate({ to: "/orders/active" });
      },
      onError: (error) => {
        dismiss(offer.id);
        toast.error(toAppError(error).message);
      },
    })}
    onDecline={(offer) => reject.mutate(offer.id, {
      onSuccess: () => dismiss(offer.id),
      onError: (error) => {
        dismiss(offer.id);
        toast.error(toAppError(error).message);
      },
    })}
    onDismiss={(offer) => dismiss(offer.id)}
  />;
}