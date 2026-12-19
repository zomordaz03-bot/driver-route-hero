import { PhoneCall } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useBi } from "@/i18n/bilingual";
import { useDriverConfig } from "@/features/config/use-driver-config";
import { useSession } from "@/features/session/session-context";
import { supervisorContact } from "./hub-supervisor";

/** One tap to the hub supervisor while an order is in progress. */
export function SupervisorCallButton() {
  const bi = useBi();
  const { driver } = useSession();
  // Re-reads the number whenever the dashboard configuration is synced.
  useDriverConfig();
  const contact = supervisorContact(driver?.city);
  const who = contact.source === "operations"
    ? bi("فريق التشغيل", "Operations team")
    : contact.name ?? bi("مشرف الهاب", "Hub supervisor");

  return (
    <section className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
      <p className="text-sm font-bold">{bi("مشكلة في الطلب؟", "Problem with this order?")}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        {bi("العميل مش بيرد أو رفض يستلم؟ كلّم المشرف فورًا قبل ما تتحرك.", "Customer not answering or refusing the order? Call the supervisor before you leave.")}
      </p>
      <Button asChild variant="destructive" className="mt-3 h-12 w-full text-base font-bold">
        <a href={`tel:${contact.tel}`}>
          <PhoneCall className="size-5" />
          {contact.source === "operations" ? bi("اتصال بفريق التشغيل", "Call operations") : bi("اتصال بمشرف الهاب", "Call hub supervisor")}
        </a>
      </Button>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        {who} · <span dir="ltr" className="font-semibold text-foreground">{contact.display}</span>
      </p>
    </section>
  );
}
