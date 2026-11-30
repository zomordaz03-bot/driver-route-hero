import { Link } from "@tanstack/react-router";
import {
  Banknote,
  ChevronLeft,
  Clock,
  LifeBuoy,
  Mail,
  Menu,
  Scale,
  Settings,
  ShieldCheck,
  Sparkles,
  User,
  Wallet,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { useSession } from "@/features/session/session-context";
import { useNotifications } from "@/features/data-hooks";
import { useBi } from "@/i18n/bilingual";
import { useI18n } from "@/i18n/i18n-provider";

/** القائمة الجانبية بأسلوب تطبيقات التوصيل: ترحيب + بلاطات سريعة + روابط. */
export function SideMenu() {
  const bi = useBi();
  const { locale } = useI18n();
  const [open, setOpen] = useState(false);
  const { driver } = useSession();
  const notifications = useNotifications();
  const unread =
    notifications.data?.pages.flatMap((p) => p.items).filter((n) => !n.read).length ?? 0;
  const close = () => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="header" size="icon" className="size-11 shrink-0" aria-label={bi("القائمة", "Menu")}>
          <Menu className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side={locale === "ar" ? "right" : "left"} className="w-[85vw] max-w-sm gap-0 overflow-y-auto p-0">
        <div className="relative overflow-hidden bg-primary px-5 pb-16 pt-[calc(env(safe-area-inset-top)+2.5rem)] text-primary-foreground">
          <SheetTitle className="relative text-2xl font-extrabold leading-snug text-primary-foreground">
            {bi("مرحبًا،", "Hello,")} {driver?.fullName?.split(" ").slice(0, 2).join(" ") || bi("كابتن", "Captain")} 👋
          </SheetTitle>
        </div>

        <div className="relative -mt-10 grid grid-cols-2 gap-3 px-4">
          <Tile to="/notifications" icon={<Mail className="size-6" />} label={bi("علبة الوارد", "Inbox")} badge={unread} onClick={close} />
          <Tile to="/history" icon={<Clock className="size-6" />} label={bi("الجدول", "History")} onClick={close} />
          <Tile to="/wallet" icon={<Wallet className="size-6" />} label={bi("المحفظة", "Wallet")} onClick={close} />
          <Tile to="/payments" icon={<Banknote className="size-6" />} label={bi("الدفعات", "Payments")} onClick={close} />
        </div>

        <nav className="mt-6 px-2">
          <Row to="/profile" icon={<User className="size-5" />} label={bi("ملفي الشخصي", "My profile")} onClick={close} />
          <Row to="/orders/available" icon={<Sparkles className="size-5" />} label={bi("فرص", "Opportunities")} onClick={close} />
          <Row to="/support" icon={<LifeBuoy className="size-5" />} label={bi("المساعدة والدعم", "Help & support")} onClick={close} />
          <Row to="/settings" icon={<Settings className="size-5" />} label={bi("الإعدادات", "Settings")} onClick={close} />
          <Row to="/privacy" icon={<ShieldCheck className="size-5" />} label={bi("سياسة الخصوصية", "Privacy policy")} onClick={close} />
          <Row to="/terms" icon={<Scale className="size-5" />} label={bi("شروط الاستخدام", "Terms of service")} onClick={close} />
        </nav>
      </SheetContent>
    </Sheet>
  );
}

type To = "/notifications" | "/history" | "/wallet" | "/payments" | "/profile" | "/orders/available" | "/support" | "/settings" | "/privacy" | "/terms";

function Tile({ to, icon, label, badge = 0, onClick }: { to: To; icon: ReactNode; label: string; badge?: number; onClick: () => void }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className="relative flex flex-col items-start gap-3 rounded-2xl bg-card p-4 shadow-md transition active:scale-[0.98]"
    >
      <span className="text-foreground">{icon}</span>
      <span className="text-sm font-bold">{label}</span>
      {badge > 0 ? (
        <span className="absolute end-3 top-3 flex min-w-7 items-center justify-center rounded-full bg-destructive px-2 py-0.5 text-xs font-bold text-destructive-foreground">
          {badge > 99 ? "99+" : badge}
        </span>
      ) : null}
    </Link>
  );
}

function Row({ to, icon, label, onClick }: { to: To; icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <Link to={to} onClick={onClick} className="flex items-center gap-4 rounded-xl px-3 py-4 text-base font-semibold hover:bg-muted">
      {icon}
      <span className="flex-1">{label}</span>
      <ChevronLeft className="size-4 text-muted-foreground" />
    </Link>
  );
}
