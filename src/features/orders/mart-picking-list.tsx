import type { Order } from "@/data/types";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Phone } from "lucide-react";
import { useI18n } from "@/i18n/i18n-provider";

export function MartPickingList({ order, picked, onChange, disabled }: {
  order: Order;
  picked: ReadonlySet<string>;
  onChange: (id: string, checked: boolean) => void;
  disabled: boolean;
}) {
  const { locale } = useI18n();
  const ar = locale === "ar";
  return <section className="space-y-3 border-y border-border py-4">
    <h2 className="font-bold">{ar ? "تجهيز أصناف المارت" : "Mart picking"} · {picked.size}/{order.items.length}</h2>
    <ul className="divide-y divide-border">
      {order.items.map((item) => <li key={item.id} className="flex items-center gap-3 py-3">
        <Checkbox id={`pick-${item.id}`} checked={picked.has(item.id)} disabled={disabled} onCheckedChange={(checked) => onChange(item.id, checked === true)} />
        {item.imageUrl ? <img src={item.imageUrl} alt="" className="size-12 rounded-md object-contain" /> : null}
        <label htmlFor={`pick-${item.id}`} className="min-w-0 flex-1 break-words text-sm font-semibold">{item.name}</label>
        <span className="shrink-0 text-sm font-bold">× {item.qty}</span>
      </li>)}
    </ul>
    <Button asChild variant="outline" className="w-full"><a href={`tel:${order.customer.phone}`}><Phone className="size-4" />{ar ? "صنف ناقص؟ اتصل بالعميل والتشغيل" : "Missing item? Call customer and operations"}</a></Button>
  </section>;
}