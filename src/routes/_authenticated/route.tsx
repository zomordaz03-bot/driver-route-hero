import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { secureStorage } from "@/lib/storage";
import { useOrderAlerts } from "@/features/notifications/use-order-alerts";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: () => {
    if (!secureStorage.getToken()) throw redirect({ to: "/login" });
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  useOrderAlerts();
  return <Outlet />;
}
