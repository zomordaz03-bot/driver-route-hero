import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Phone, Send } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocalizedText } from "@/i18n/use-localized-text";
import { localizeText } from "@/i18n/localize-text";
import { toAppError } from "@/data/api/client";
import { useOrder } from "@/features/data-hooks";
import { listChat, MAX_CHAT_LENGTH, QUICK_REPLIES, sendChat } from "@/features/chat/order-chat";

export const Route = createFileRoute("/_authenticated/orders/$orderId_/chat")({
  head: () => ({ meta: [{ title: "محادثة العميل — مندوب أهو" }, { name: "description", content: "تواصل مع العميل بخصوص الطلب." }] }),
  component: OrderChatPage,
});

function OrderChatPage() {
  const { orderId } = Route.useParams();
  const { text, display } = useLocalizedText();
  const qc = useQueryClient();
  const order = useOrder(orderId);
  const [draft, setDraft] = useState("");
  const key = ["orders", "chat", orderId] as const;
  const chat = useQuery({ queryKey: key, queryFn: () => listChat(orderId), refetchInterval: 5000, retry: false });
  const send = useMutation({
    mutationFn: (value: string) => sendChat(orderId, value),
    onSuccess: () => { setDraft(""); void qc.invalidateQueries({ queryKey: key }); },
    onError: (e) => toast.error(localizeText(toAppError(e).message)),
  });
  const phone = order.data?.customer.phone;

  return (
    <AppShell title={text("محادثة العميل")} showBack>
      <div className="flex min-h-[60dvh] flex-col gap-3">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-card p-3">
          <div className="min-w-0">
            <p className="truncate font-bold">{order.data?.customer.name ?? text("العميل")}</p>
            {phone ? <p className="text-sm text-muted-foreground" dir="ltr">{phone}</p> : null}
          </div>
          {phone ? (
            <Button asChild size="sm" className="shrink-0"><a href={`tel:${phone}`}><Phone className="size-4" />{text("اتصال")}</a></Button>
          ) : null}
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto rounded-2xl border border-border bg-muted/30 p-3" aria-live="polite">
          {chat.isPending ? <p className="text-center text-sm text-muted-foreground">{text("جاري التحميل...")}</p>
            : chat.isError ? <p role="alert" className="text-center text-sm text-destructive">{localizeText(toAppError(chat.error).message)}</p>
            : chat.data.length === 0 ? <p className="text-center text-sm text-muted-foreground">{text("ابدأ المحادثة مع العميل")}</p>
            : chat.data.map((m) => (
              <div key={m.id} className={`flex ${m.from === "rider" ? "justify-start" : m.from === "customer" ? "justify-end" : "justify-center"}`}>
                <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${m.from === "rider" ? "bg-primary text-primary-foreground" : m.from === "customer" ? "bg-card border border-border" : "bg-muted text-muted-foreground text-xs"}`}>
                  <p className="whitespace-pre-wrap break-words">{m.text}</p>
                  {m.at ? <p className="mt-1 text-[10px] opacity-70" dir="ltr">{new Date(m.at).toLocaleTimeString()}</p> : null}
                </div>
              </div>
            ))}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {QUICK_REPLIES.map((q) => (
            <button key={q} type="button" disabled={send.isPending} onClick={() => send.mutate(q)}
              className="shrink-0 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold">{display(q)}</button>
          ))}
        </div>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send.mutate(draft); }}>
          <Input value={draft} maxLength={MAX_CHAT_LENGTH} onChange={(e) => setDraft(e.target.value)} placeholder={text("اكتب رسالة للعميل")} className="h-12" aria-label={text("اكتب رسالة للعميل")} />
          <Button type="submit" className="h-12 shrink-0" disabled={send.isPending || !draft.trim()} aria-label={text("إرسال")}><Send className="size-4" /></Button>
        </form>
      </div>
    </AppShell>
  );
}
