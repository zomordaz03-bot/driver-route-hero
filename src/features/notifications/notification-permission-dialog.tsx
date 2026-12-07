import { useLocalizedText } from "@/i18n/use-localized-text";
import { useEffect, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { BellOff } from "lucide-react";
import {
  NOTIFICATION_PERMISSION_DENIED_EVENT,
  requestNativeNotificationPermission,
} from "./fcm";

/**
 * Android 13+ (POST_NOTIFICATIONS): when the driver denies the runtime
 * permission we surface a clear Arabic explainer instead of silently
 * losing every background order alert. Shown once per denial, with a
 * retry that re-triggers the system prompt (or the app-settings hint
 * after "Don't ask again").
 */
export function NotificationPermissionDialog() {
  const { text } = useLocalizedText();
  const [open, setOpen] = useState(false);
  const [permanentlyDenied, setPermanentlyDenied] = useState(false);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ canAskAgain?: boolean }>).detail;
      setPermanentlyDenied(detail?.canAskAgain === false);
      setOpen(true);
    };
    window.addEventListener(NOTIFICATION_PERMISSION_DENIED_EVENT, handler);
    return () => window.removeEventListener(NOTIFICATION_PERMISSION_DENIED_EVENT, handler);
  }, []);

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogContent dir="rtl" className="text-right">
        <AlertDialogHeader>
          <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-destructive/10">
            <BellOff className="size-6 text-destructive" />
          </div>
          <AlertDialogTitle>{text("إشعارات الطلبات متوقفة")}</AlertDialogTitle>
          <AlertDialogDescription className="leading-relaxed">
            {permanentlyDenied
              ? text("لقد رفضت إذن الإشعارات نهائيًا. بدون الإشعارات لن تصلك تنبيهات الطلبات الجديدة وأنت خارج التطبيق. لتفعيلها: افتح إعدادات الهاتف ← التطبيقات ← AHO Driver ← الإشعارات ← فعّل السماح.")
              : text("لن تصلك تنبيهات الطلبات الجديدة وأنت خارج التطبيق بدون إذن الإشعارات. ننصحك بتفعيله حتى لا تفوتك أي طلبات.")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-row-reverse gap-2 sm:flex-row-reverse">
          {!permanentlyDenied && (
            <AlertDialogAction
              onClick={() => {
                void requestNativeNotificationPermission();
              }}
            >
              {text("تفعيل الإشعارات")}</AlertDialogAction>
          )}
          <AlertDialogCancel>{permanentlyDenied ? text("حسنًا، فهمت") : text("لاحقًا")}</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
