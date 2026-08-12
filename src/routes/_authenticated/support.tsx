import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { LifeBuoy, MessageCircle, Phone } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Section, Surface } from "@/components/common/section";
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
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  return (
    <AppShell title={t("support.title")} showBack>
      <Surface className="flex animate-fade-up items-center gap-3">
        <span className="flex size-11 items-center justify-center rounded-xl bg-primary/12 text-primary">
          <LifeBuoy className="size-5" />
        </span>
        <div>
          <p className="text-sm font-bold">{t("support.contact")}</p>
          <p className="text-xs text-muted-foreground">{t("support.contactDesc")}</p>
        </div>
      </Surface>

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

      <Section title={t("support.helpCenter")}>
      <p className="-mt-1 mb-1 text-xs text-muted-foreground">{t("support.faqDesc")}</p>
      <Accordion type="single" collapsible className="mt-2">
        {faqs.map((item, i) => (
          <AccordionItem key={i} value={`faq-${i}`}>
            <AccordionTrigger className="text-start text-sm">{item.q}</AccordionTrigger>
            <AccordionContent className="text-sm text-muted-foreground">{item.a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
      </Section>

      <Section title={t("support.report")}>
        <Surface className="space-y-3">
          <p className="text-xs text-muted-foreground">{t("support.reportDesc")}</p>
          <Input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={t("support.subject")}
            className="h-11"
          />
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t("support.message")}
            rows={4}
          />
          <Button
            className="h-11 w-full"
            disabled={subject.trim() === "" || message.trim() === ""}
            onClick={() => {
              setSubject("");
              setMessage("");
              toast.success(t("support.sent"));
            }}
          >
            {t("common.send")}
          </Button>
        </Surface>
      </Section>
    </AppShell>
  );
}
