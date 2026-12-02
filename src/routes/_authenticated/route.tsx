import { createFileRoute, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { secureStorage } from "@/lib/storage";
import { useOrderAlerts } from "@/features/notifications/use-order-alerts";
import { useVerificationAlerts } from "@/features/verification/use-verification-alerts";
import { useRealtimeOrders } from "@/features/realtime/use-realtime-orders";
import { useSessionActivity } from "@/features/session/security";
import { takePendingDeepLink } from "@/features/notifications/deep-link-bus";
import { syncRemoteConfig } from "@/data/remote-config";
import { IncomingOrderOffer } from "@/features/orders/incoming-order-offer";
import { BatteryGuide } from "@/features/device/battery-guide";
import { flushPendingProofs } from "@/features/orders/proof-photo";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: () => {
    if (!secureStorage.getToken()) throw redirect({ to: "/login" });
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const navigate = useNavigate();
  useSessionActivity();
  useRealtimeOrders();
  useOrderAlerts();
  useVerificationAlerts();

  // الهابات/المناطق ونموذج الأجر مملوكين للباك اند — نزامنهم مرة بعد الدخول.
  useEffect(() => {
    const sync = () => { void syncRemoteConfig(true).catch(() => undefined); };
    sync();
    const timer = window.setInterval(sync, 60_000);
    window.addEventListener("online", sync);
    return () => { window.clearInterval(timer); window.removeEventListener("online", sync); };
  }, []);

  // A notification tapped while signed out parks its target; resume it now.
  useEffect(() => {
    const pending = takePendingDeepLink();
    if (pending) navigate({ to: pending, replace: true });
  }, [navigate]);

  // Re-send live proof photos kept in memory as soon as the signal returns.
  useEffect(() => {
    const flush = () => { void flushPendingProofs(); };
    window.addEventListener("online", flush);
    return () => window.removeEventListener("online", flush);
  }, []);

  return <><Outlet /><IncomingOrderOffer /><BatteryGuide /></>;
}

