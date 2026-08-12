import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { LifeBuoy, MessageCircle, Phone, Store, User, Wrench } from "lucide-react";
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
import { useBi } from "@/i18n/bilingual";
import { createTicket, listTickets, type TicketCategory } from "@/data/support-tickets";

const faqs = [
  {
    q: "كيف أستقبل طلبات أكثر؟",
    a: "فعّل حالة \"متاح\" وابقَ في المناطق ذات الطلب المرتفع خلال ساعات الذروة.",
  },
  { q: "متى تُحوَّل أرباحي؟", a: "يتم التحويل أسبوعياً، ويمكنك طلب سحب فوري من المحفظة." },
  { q: "ماذا أفعل إذا رفض العميل استلام الطلب؟", a: "تواصل مع الدعم فوراً قبل مغادرة الموقع." },
  { q: "كيف أوثّق مستنداتي؟", a: "من صفحة التوثيق ارفع الرخصة والبطاقة، وتتم المراجعة خلال 48 ساعة." },
];

export const Route = createFileRoute("/_authenticated/support")({
  head: () => ({
    meta: [
      { title: "الدعم — مندوب أهو" },
      { name: "description", content: "مركز المساعدة، الأسئلة الشائعة، والإبلاغ عن مشكلة." },
      { property: "og:title", content: "الدعم — مندوب أهو" },
      { property: "og:description", content: "مساعدة فورية في أي وقت أثناء العمل." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SupportPage,
});

function SupportPage() {
  const { t } = useI18n();
  const bi = useBi();
  const [category, setCategory] = useState<TicketCategory>("technical");
  const [orderCode, setOrderCode] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [tickets, setTickets] = useState(() => listTickets());

  const categories: { value: TicketCategory; label: string; icon: React.ReactNode }[] = [
    { value: "customer", label: bi("مشكلة عميل", "Customer issue"), icon: <User className="size-4" /> },
    { value: "restaurant", label: bi("مشكلة متجر", "Restaurant issue"), icon: <Store className="size-4" /> },
    { value: "technical", label: bi("مشكلة تقنية", "Technical"), icon: <Wrench className="size-4" /> },
    { value: "payment", label: bi("مشكلة مالية", "Payment"), icon: <LifeBuoy className="size-4" /> },
  ];

  const submit = () => {
    createTicket({
      category,
      subject: subject.trim(),
      message: message.trim(),
      ...(orderCode.trim() ? { orderCode: orderCode.trim() } : {}),
    });
    setTickets(listTickets());
    setSubject("");
    setMessage("");
    setOrderCode("");
    toast.success(t("support.sent"));
  };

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
          <div className="grid grid-cols-2 gap-2">
            {categories.map((item) => (
              <Button
                key={item.value}
                type="button"
                size="sm"
                variant={category === item.value ? "default" : "outline"}
                className="h-11 justify-start"
                onClick={() => setCategory(item.value)}
              >
                {item.icon}
                {item.label}
              </Button>
            ))}
          </div>
          <Input
            value={orderCode}
            onChange={(e) => setOrderCode(e.target.value)}
            placeholder={bi("رقم الطلب (اختياري)", "Order code (optional)")}
            className="h-11"
            dir="ltr"
          />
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
            onClick={submit}
          >
            {t("common.send")}
          </Button>
        </Surface>
      </Section>

      {tickets.length ? (
        <Section title={bi("بلاغاتي", "My tickets")}>
          <Surface className="divide-y divide-border p-0">
            {tickets.map((ticket) => (
              <div key={ticket.id} className="px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-bold">{ticket.subject}</p>
                  <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-bold text-warning">
                    {ticket.status === "open"
                      ? bi("مفتوح", "Open")
                      : ticket.status === "in_review"
                        ? bi("قيد المراجعة", "In review")
                        : bi("تم الحل", "Resolved")}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{ticket.message}</p>
                <p className="mt-1 text-[11px] text-muted-foreground" dir="ltr">
                  {new Date(ticket.createdAt).toLocaleString("ar-EG")}
                  {ticket.orderCode ? ` · #${ticket.orderCode}` : ""}
                </p>
              </div>
            ))}
          </Surface>
        </Section>
      ) : null}
    </AppShell>
  );
}
