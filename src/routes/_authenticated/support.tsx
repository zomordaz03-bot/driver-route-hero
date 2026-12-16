import { savedLocale } from "@/i18n/locale-policy";
import { localizeText } from "@/i18n/localize-text";
import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { LifeBuoy, Mail, MessageCircle, Phone, Store, User, Wrench } from "lucide-react";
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
import type { TicketCategory } from "@/data/support-tickets";
import { createSupportTicket, listSupportTickets } from "@/data/api/rider-api";
import { DRIVER_SUPPORT_EMAIL, DRIVER_SUPPORT_MAILTO, DRIVER_SUPPORT_PHONE_DISPLAY, supportTel } from "@/lib/support-contact";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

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
  const { display } = useLocalizedText();
  const { t } = useI18n();
  const bi = useBi();
  const [category, setCategory] = useState<TicketCategory>("technical");
  const [orderCode, setOrderCode] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [chatOpen, setChatOpen] = useState(false);
  const queryClient = useQueryClient();
  const ticketQuery = useQuery({ queryKey: ["support", "tickets"], queryFn: listSupportTickets, refetchInterval: 15_000, retry: false });
  const tickets = ticketQuery.data ?? [];
  const send = useMutation({
    mutationFn: async () => {
      const result = await createSupportTicket({ category, subject: subject.trim() || bi("محادثة مع الدعم", "Support conversation"), message: message.trim(), ...(orderCode.trim() ? { orderId: orderCode.trim() } : {}) });
      if (!result) throw new Error(bi("خدمة رسائل الدعم لم تتفعل على السيرفر بعد. تواصل معنا بالاتصال.", "Support messaging is not enabled on the server yet. Please call us."));
      return result;
    },
    onSuccess: () => { setSubject(""); setMessage(""); setOrderCode(""); void queryClient.invalidateQueries({ queryKey: ["support", "tickets"] }); toast.success(t("support.sent")); },
    onError: error => toast.error(localizeText(error.message)),
  });

  const categories: { value: TicketCategory; label: string; icon: React.ReactNode }[] = [
    { value: "customer", label: bi("مشكلة عميل", "Customer issue"), icon: <User className="size-4" /> },
    { value: "restaurant", label: bi("مشكلة متجر", "Restaurant issue"), icon: <Store className="size-4" /> },
    { value: "technical", label: bi("مشكلة تقنية", "Technical"), icon: <Wrench className="size-4" /> },
    { value: "payment", label: bi("مشكلة مالية", "Payment"), icon: <LifeBuoy className="size-4" /> },
  ];

  const submit = () => send.mutate();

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
          <a href={supportTel()}>
            <Phone className="size-4" />
            {t("support.call")}
          </a>
        </Button>
        <Button variant="outline" className="h-11" onClick={() => setChatOpen(true)}>
            <MessageCircle className="size-4" />
            {t("support.chat")}
        </Button>
      </div>
      <div className="mt-3 flex flex-col items-start gap-1 text-sm">
        <Button asChild variant="link" className="h-auto max-w-full justify-start px-0">
          <a href={supportTel()} dir="ltr"><Phone className="size-4 shrink-0" />{DRIVER_SUPPORT_PHONE_DISPLAY}</a>
        </Button>
        <Button asChild variant="link" className="h-auto max-w-full justify-start px-0">
          <a href={DRIVER_SUPPORT_MAILTO} dir="ltr"><Mail className="size-4 shrink-0" />{DRIVER_SUPPORT_EMAIL}</a>
        </Button>
      </div>
      <Dialog open={chatOpen} onOpenChange={setChatOpen}>
        <DialogContent className="app-dialog max-w-md" aria-describedby={undefined}>
          <DialogTitle>{bi("محادثة الدعم", "Support conversation")}</DialogTitle>
          <div className="max-h-[45dvh] space-y-3 overflow-y-auto" aria-live="polite">
            {ticketQuery.isError ? <p role="alert">{bi("تعذر تحميل المحادثات", "Unable to load conversations")}</p> : null}
            {ticketQuery.data === null ? <p>{bi("خدمة الرسائل غير متاحة حاليًا. يمكنك الاتصال بالدعم.", "Messaging is currently unavailable. You can call support.")}</p> : null}
            {tickets.map((ticket, index) => <div key={String(ticket["id"] ?? ticket["_id"] ?? index)} className="border-s-2 border-primary ps-3"><p className="text-sm">{String(ticket["message"] ?? "")}</p>{typeof ticket["reply"] === "string" ? <p className="mt-2 rounded-lg bg-accent p-3 text-sm">{display(ticket["reply"])}</p> : null}</div>)}
          </div>
          <Textarea value={message} onChange={e => setMessage(e.target.value)} placeholder={t("support.message")} />
          <Button onClick={submit} disabled={!message.trim() || send.isPending}>{send.isPending ? t("common.loading") : t("common.send")}</Button>
        </DialogContent>
      </Dialog>

      <Section title={t("support.helpCenter")}>
        <p className="-mt-1 mb-1 text-xs text-muted-foreground">{t("support.faqDesc")}</p>
        <Accordion type="single" collapsible className="mt-2">
          {faqs.map((item, i) => (
            <AccordionItem key={i} value={`faq-${i}`}>
              <AccordionTrigger className="text-start text-sm">{display(item.q)}</AccordionTrigger>
              <AccordionContent className="text-sm text-muted-foreground">{display(item.a)}</AccordionContent>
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
                {display(item.icon)}
                {display(item.label)}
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
            disabled={subject.trim() === "" || message.trim() === "" || send.isPending}
            onClick={submit}
          >
            {t("common.send")}
          </Button>
        </Surface>
      </Section>

      {tickets.length ? (
        <Section title={bi("بلاغاتي", "My tickets")}>
          <Surface className="divide-y divide-border p-0">
            {tickets.map((ticket, index) => (
              <div key={String(ticket["id"] ?? ticket["_id"] ?? index)} className="px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-bold">{String(ticket["subject"] ?? "")}</p>
                  <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-bold text-warning">
                    {ticket["status"] === "open"
                      ? bi("مفتوح", "Open")
                      : ticket["status"] === "in_review"
                        ? bi("قيد المراجعة", "In review")
                        : bi("تم الحل", "Resolved")}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{String(ticket["message"] ?? "")}</p>
                <p className="mt-1 text-[11px] text-muted-foreground" dir="ltr">
                  {ticket["createdAt"] ? new Date(String(ticket["createdAt"])).toLocaleString(savedLocale() === "en" ? "en-GB" : "ar-EG-u-nu-latn") : ""}
                  {ticket["orderCode"] ? ` · #${String(ticket["orderCode"])}` : ""}
                </p>
              </div>
            ))}
          </Surface>
        </Section>
      ) : null}
    </AppShell>
  );
}
