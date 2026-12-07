import { useLocalizedText } from "@/i18n/use-localized-text";
import { Store, Warehouse } from "lucide-react";
import type { Order } from "@/data/types";
import { storeKindOf } from "./store-kind";

/** Highlights AHO Kiosk / AHO Mart orders and tells the rider where to pick up. */
export function StoreKindBadge({ order }: { order: Pick<Order, "storeKind"> }) {
  const { text } = useLocalizedText();
  const kind = storeKindOf(order);
  if (kind === "standard") return null;
  const kiosk = kind === "kiosk";
  const Icon = kiosk ? Store : Warehouse;
  return (
    <div className="flex items-start gap-2 rounded-xl border border-accent bg-accent/15 px-3 py-2 text-xs">
      <Icon className="mt-0.5 size-4 shrink-0 text-primary" />
      <div className="min-w-0">
        <p className="font-extrabold text-primary">{kiosk ? text("AHO كشك") : text("AHO مارت")}</p>
        <p className="text-foreground">
          {kiosk
            ? text("اشتري الطلب من أي كشك في طريقك للعميل — صوّر الطلب قبل التسليم.")
            : text("استلم الطلب من مخزن أهو مارت الموضح على الخريطة — صوّر الطلب قبل التسليم.")}
        </p>
      </div>
    </div>
  );
}
