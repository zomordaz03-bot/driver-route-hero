import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { secureStorage } from "@/lib/storage";
import { useOrderAlerts } from "@/features/notifications/use-order-alerts";
import { useRealtimeOrders } from "@/features/realtime/use-realtime-orders";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: () => {
    if (!secureStorage.getToken()) throw redirect({ to: "/login" });
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  useRealtimeOrders();
  useOrderAlerts();
  return <Outlet />;
}
