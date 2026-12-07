import { useLocalizedText } from "@/i18n/use-localized-text";
import { useEffect, useState } from "react";
import { BatteryWarning } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { openAppSettings } from "@/lib/app-settings";
import { localStore } from "@/lib/storage";

const KEY = "driver.batteryGuideSeen";

type Brand = "xiaomi" | "samsung" | "oppo" | "other";

export function detectBrand(ua: string): Brand {
  if (/xiaomi|redmi|poco|\bmi\s/i.test(ua)) return "xiaomi";
  if (/samsung|sm-[a-z0-9]/i.test(ua)) return "samsung";
  if (/oppo|realme|cph\d|rmx\d|oneplus/i.test(ua)) return "oppo";
  return "other";
}

const STEPS: Record<Brand, string[]> = {
  xiaomi: ["افتح إعدادات التطبيق ← توفير البطارية ← اختار «بلا قيود».", "فعّل «التشغيل التلقائي» (Autostart).", "من قائمة التطبيقات الأخيرة اسحب AHO Driver لتحت واقفله بالقفل."],
  samsung: ["افتح إعدادات التطبيق ← البطارية ← اختار «غير مقيد».", "من إعدادات البطارية ← حدود استخدام الخلفية: شيل AHO Driver من «التطبيقات النائمة»."],
  oppo: ["افتح إعدادات التطبيق ← استخدام البطارية ← فعّل «السماح بالنشاط في الخلفية».", "فعّل «التشغيل التلقائي» واقفل التطبيق في قائمة التطبيقات الأخيرة."],
  other: ["افتح إعدادات التطبيق ← البطارية ← اختار «غير مقيد» أو «بدون تحسين».", "اسمح بالإشعارات والموقع طول الوقت أثناء الشغل."],
};

async function openBatterySettings() {
  const bridge = (window as unknown as { AhoNative?: { openBatterySettings?: () => void } }).AhoNative;
  if (bridge?.openBatterySettings) { bridge.openBatterySettings(); return; }
  await openAppSettings();
}

/** First-run Android guide so the system does not kill offers and GPS in the background. */
export function BatteryGuide() {
  const { text, display } = useLocalizedText();
  const [open, setOpen] = useState(false);
  const [brand, setBrand] = useState<Brand>("other");

  useEffect(() => {
    if (localStore.get<boolean>(KEY)) return;
    void (async () => {
      try {
        const { Capacitor } = await import("@capacitor/core");
        if (Capacitor.getPlatform() !== "android") return;
      } catch { return; }
      setBrand(detectBrand(navigator.userAgent));
      setOpen(true);
    })();
  }, []);

  const close = () => { localStore.set(KEY, true); setOpen(false); };

  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!next) close(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2"><BatteryWarning className="size-5 text-warning" />{text("خلّي الطلبات توصلك والشاشة مقفولة")}</AlertDialogTitle>
          <AlertDialogDescription>
            {text("بعض الموبايلات بتقفل التطبيق في الخلفية لتوفير البطارية، فممكن يفوتك طلب أو يقف تتبع موقعك. اعمل الخطوات دي مرة واحدة:")}</AlertDialogDescription>
        </AlertDialogHeader>
        <ol className="list-decimal space-y-1.5 ps-5 text-sm">
          {STEPS[brand].map((step) => <li key={step}>{display(step)}</li>)}
        </ol>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={close}>{text("بعدين")}</AlertDialogCancel>
          <AlertDialogAction onClick={() => { void openBatterySettings(); close(); }}>{text("افتح الإعدادات")}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}