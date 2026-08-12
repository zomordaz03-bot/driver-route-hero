import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { secureStorage } from "@/lib/storage";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: () => {
    if (!secureStorage.getToken()) throw redirect({ to: "/login" });
  },
  component: () => <Outlet />,
});
