import { createFileRoute } from "@tanstack/react-router";
import { MessageCircle, Phone } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useI18n } from "@/i18n/i18n-provider";

const faqs = [
  {
    q: "كيف أستقبل طلبات أكثر؟",
    a: "فعّل حالة \"متاح\" وابقَ في المناطق ذات الطلب المرتفع خلال ساعات الذروة.",
  },
  { q: "متى تُحوَّل أرباحي؟", a: "يتم التحويل أسبوعياً، ويمكنك طلب سحب فوري من المحفظة." },
  { q: "ماذا أفعل إذا رفض العميل استلام الطلب؟", a: "تواصل مع الدعم فوراً قبل مغادرة الموقع." },
];

export const Route = createFileRoute("/_authenticated/support")({
  head: () => ({
    meta: [
      { title: "الدعم — مندوب أهو" },
      { name: "description", content: "تواصل مع فريق الدعم على مدار الساعة وحل أي مشكلة." },
      { property: "og:title", content: "الدعم — مندوب أهو" },
      { property: "og:description", content: "مساعدة فورية في أي وقت أثناء العمل." },
    ],
  }),
  component: SupportPage,
});

function SupportPage() {
  const { t } = useI18n();
  return (
    <AppShell title={t("support.title")} showBack>
      <p className="text-sm text-muted-foreground">{t("support.desc")}</p>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <Button asChild className="h-11">
          <a href="tel:16000">
            <Phone className="size-4" />
            {t("support.call")}
          </a>
        </Button>
        <Button asChild variant="outline" className="h-11">
          <a href="https://wa.me/201000000000" target="_blank" rel="noreferrer">
            <MessageCircle className="size-4" />
            {t("support.chat")}
          </a>
        </Button>
      </div>

      <h2 className="mt-6 text-sm font-bold text-muted-foreground">{t("support.faq")}</h2>
      <Accordion type="single" collapsible className="mt-2">
        {faqs.map((item, i) => (
          <AccordionItem key={i} value={`faq-${i}`}>
            <AccordionTrigger className="text-start text-sm">{item.q}</AccordionTrigger>
            <AccordionContent className="text-sm text-muted-foreground">{item.a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </AppShell>
  );
}
