import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { secureStorage } from "@/lib/storage";
import { startupDestination } from "@/lib/startup-destination";
import { useNavigate } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "مندوب أهو — تطبيق مندوبي التوصيل" },
      {
        name: "description",
        content: "تطبيق المندوب لاستقبال الطلبات، الملاحة، ومتابعة الأرباح لحظة بلحظة.",
      },
      { property: "og:title", content: "مندوب أهو — تطبيق مندوبي التوصيل" },
      {
        property: "og:description",
        content: "استقبل الطلبات، تابع مسار التوصيل، واعرف أرباحك أول بأول.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Entry,
});

function Entry() {
  const navigate = useNavigate();

  // Read saved credentials after mount; no extra screen or artificial delay.
  useEffect(() => {
    void navigate({ to: startupDestination(secureStorage.getToken()), replace: true });
  }, [navigate]);

  return null;
}
