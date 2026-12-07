import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2 } from "lucide-react";
import { AhoLogo } from "@/components/common/aho-logo";
import { AuthShell } from "@/components/layout/app-shell";
import { Surface } from "@/components/common/section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AccountDeletionPanel } from "@/features/session/account-deletion-panel";
import type { AccountDeletionResult } from "@/features/session/account-deletion";
import { useSession } from "@/features/session/session-context";
import { ahoDataSource } from "@/data/api/aho-data-source";
import { toAppError } from "@/data/api/client";

export const Route = createFileRoute("/delete-account")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "حذف حساب المندوب — AHO" },
      { name: "description", content: "اطلب حذف حسابك كمندوب AHO وبياناتك بعد تسجيل الدخول وتأكيد هويتك بكود التحقق." },
      { property: "og:title", content: "حذف حساب المندوب — AHO" },
      { property: "og:description", content: "صفحة رسمية لطلب حذف حساب مندوب AHO والبيانات المرتبطة به." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DeleteAccountPage,
});

function DeleteAccountPage() {
  const { text, display } = useLocalizedText();
  const { driver, hydrated, signIn } = useSession();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [completed, setCompleted] = useState<AccountDeletionResult | null>(null);

  const login = useMutation({
    mutationFn: () => ahoDataSource.auth.login({ email: email.trim().toLowerCase(), password }),
    onSuccess: (session) => {
      queryClient.clear();
      signIn(session);
      setPassword("");
    },
  });

  return (
    <AuthShell>
      <div className="mb-6 flex flex-col items-center gap-3 text-center">
        <AhoLogo className="h-14" />
        <h1 className="text-2xl font-extrabold">{text("حذف حساب مندوب AHO")}</h1>
        <p className="text-sm leading-6 text-muted-foreground">
          {text("سجّل الدخول بنفس حساب AHO الذي تريد حذفه، ثم أكّد هويتك بكود التحقق.")}</p>
      </div>

      {completed ? (
        <Surface className="space-y-3 text-center">
          <CheckCircle2 className="mx-auto size-10 text-success" />
          <h2 className="text-lg font-bold">{text("تم تسجيل طلب الحذف")}</h2>
          <p className="text-sm leading-6 text-muted-foreground">
            {text("طلبك مربوط بحسابك على AHO. هتتم مراجعته وتسوية المستحقات قبل حذف الحساب.")}</p>
          {completed.scheduledAt ? <p className="text-xs text-muted-foreground">{display(completed.scheduledAt)}</p> : null}
        </Surface>
      ) : driver ? (
        <Surface>
          <AccountDeletionPanel onRequested={setCompleted} />
        </Surface>
      ) : (
        <Surface>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              login.mutate();
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="delete-email">{text("البريد الإلكتروني لحساب AHO")}</Label>
              <Input
                id="delete-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                dir="ltr"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="name@example.com"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="delete-password">{text("كلمة المرور")}</Label>
              <Input
                id="delete-password"
                type="password"
                autoComplete="current-password"
                dir="ltr"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>
            <Button type="submit" className="h-12 w-full" disabled={login.isPending || !hydrated}>
              {login.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {login.isPending ? text("جاري تسجيل الدخول...") : text("متابعة بحساب AHO")}
            </Button>
            {login.error ? (
              <p className="rounded-xl bg-destructive/10 p-3 text-sm font-semibold text-destructive" role="alert">
                {display(toAppError(login.error).message)}
              </p>
            ) : null}
          </form>
        </Surface>
      )}

      <Surface className="mt-4 space-y-2 text-sm leading-6">
        <h2 className="font-bold">{text("البيانات والحذف")}</h2>
        <p className="text-muted-foreground">
          {text("يشمل طلب الحذف بياناتك الشخصية وصور المستندات وبيانات الموقع المرتبطة بحسابك. قد تبقى السجلات المالية والتشغيلية المطلوبة قانونًا لفترة الاحتفاظ الموضحة في سياسة الخصوصية.")}</p>
        <p className="text-muted-foreground">{text("تسجيل الطلب لا يعني حذف البيانات فورًا؛ تتم المراجعة خلال 14 يوم عمل.")}</p>
      </Surface>

      <div className="mt-5 flex justify-center gap-3 text-xs text-muted-foreground">
        <Link to="/privacy" className="hover:underline">{text("سياسة الخصوصية")}</Link>
        <span aria-hidden="true">·</span>
        <Link to="/terms" className="hover:underline">{text("شروط الاستخدام")}</Link>
      </div>
    </AuthShell>
  );
}
