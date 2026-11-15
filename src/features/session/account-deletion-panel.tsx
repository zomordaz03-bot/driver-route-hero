import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ahoDataSource } from "@/data/api/aho-data-source";
import { toAppError } from "@/data/api/client";
import { useSession } from "./session-context";
import { confirmAccountDeletion, type AccountDeletionResult } from "./account-deletion";

export function AccountDeletionPanel({
  onRequested,
}: {
  onRequested?: ((result: AccountDeletionResult) => void) | undefined;
}) {
  const { driver, signOut } = useSession();
  const queryClient = useQueryClient();
  const [reason, setReason] = useState("");
  const [code, setCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [completed, setCompleted] = useState<AccountDeletionResult | null>(null);

  const sendCode = useMutation({
    mutationFn: async (phone: string) => {
      await ahoDataSource.auth.requestOtp({ phone });
    },
    onSuccess: () => {
      setOtpSent(true);
      setCode("");
      toast.success("تم إرسال كود التحقق لرقم حسابك في AHO");
    },
  });

  const deletion = useMutation({
    mutationFn: ({ verificationCode, deletionReason }: { verificationCode: string; deletionReason: string }) =>
      confirmAccountDeletion(verificationCode, deletionReason),
    onSuccess: async (result) => {
      setCompleted(result);
      await queryClient.cancelQueries();
      queryClient.clear();
      await signOut();
      toast.success("تم تسجيل طلب حذف الحساب على AHO");
      onRequested?.(result);
    },
  });

  if (completed) {
    return (
      <div className="space-y-2 rounded-xl bg-success/10 p-4 text-sm" role="status">
        <p className="flex items-center gap-2 font-bold text-success">
          <CheckCircle2 className="size-5" />
          تم تسجيل طلب حذف حسابك على AHO
        </p>
        <p className="text-muted-foreground">هتتم مراجعة الطلب وتسوية المستحقات قبل تنفيذ الحذف.</p>
        {completed.scheduledAt ? (
          <p className="text-xs text-muted-foreground">التاريخ المحدد من السيرفر: {completed.scheduledAt}</p>
        ) : null}
      </div>
    );
  }

  if (!driver) return null;
  const error = deletion.error ?? sendCode.error;

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-muted/60 p-3 text-sm">
        <p className="font-bold">{driver.fullName}</p>
        <p className="mt-1 text-xs text-muted-foreground" dir="ltr">{driver.email ?? driver.phone}</p>
      </div>

      <p className="text-xs leading-6 text-muted-foreground">
        الطلب بيتسجل على حساب المندوب نفسه في AHO. لازم تؤكد هويتك بكود يتبعت لرقم الموبايل المسجل،
        وتُراجع المستحقات قبل الحذف خلال 14 يوم عمل.
      </p>

      <div className="space-y-1.5">
        <Label htmlFor="deletion-reason">سبب الحذف (اختياري)</Label>
        <Textarea
          id="deletion-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="اكتب سبب طلب حذف الحساب"
          maxLength={1000}
          disabled={deletion.isPending}
        />
      </div>

      {otpSent ? (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="deletion-code">كود التحقق من AHO</Label>
            <Input
              id="deletion-code"
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              dir="ltr"
              placeholder="123456"
              className="h-12 text-center text-lg tracking-[0.4em]"
              disabled={deletion.isPending}
            />
            <p className="text-xs text-muted-foreground" dir="ltr">تم الإرسال إلى {driver.phone}</p>
          </div>
          <Button
            variant="destructive"
            className="h-12 w-full"
            disabled={code.length !== 6 || deletion.isPending}
            onClick={() => deletion.mutate({ verificationCode: code, deletionReason: reason })}
          >
            {deletion.isPending ? <Loader2 className="size-4 animate-spin" /> : <ShieldAlert className="size-4" />}
            {deletion.isPending ? "جاري تسجيل الطلب..." : "تأكيد طلب حذف الحساب"}
          </Button>
          <Button
            variant="ghost"
            className="w-full"
            disabled={sendCode.isPending || deletion.isPending}
            onClick={() => sendCode.mutate(driver.phone)}
          >
            إعادة إرسال الكود
          </Button>
        </div>
      ) : (
        <Button
          variant="outline"
          className="h-12 w-full text-destructive"
          disabled={sendCode.isPending || !driver.phone}
          onClick={() => sendCode.mutate(driver.phone)}
        >
          {sendCode.isPending ? <Loader2 className="size-4 animate-spin" /> : <ShieldAlert className="size-4" />}
          {sendCode.isPending ? "جاري إرسال الكود..." : "طلب حذف الحساب"}
        </Button>
      )}

      {error ? (
        <p className="rounded-xl bg-destructive/10 p-3 text-sm font-semibold text-destructive" role="alert">
          {toAppError(error).message}
        </p>
      ) : null}
    </div>
  );
}
