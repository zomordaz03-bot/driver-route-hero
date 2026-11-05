import { createFileRoute } from "@tanstack/react-router";
import { DRIVER_TERMS_URL } from "@/lib/legal-links";
import { LegalPage } from "@/components/common/legal-page";
import { useBi } from "@/i18n/bilingual";

// The driver terms of service live on the AHO website. This in-app path keeps
// in-app links, store listings and older cached builds pointing at the
// canonical published page.
export const Route = createFileRoute("/terms")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "شروط الاستخدام — مندوب أهو" },
      {
        name: "description",
        content:
          "شروط استخدام تطبيق مندوب أهو: التزامات السائق، قواعد الحساب، الاستخدام المسموح، وحالات إيقاف التشغيل.",
      },
      { property: "og:title", content: "شروط الاستخدام — مندوب أهو" },
      {
        property: "og:description",
        content: "تعرف على شروط استخدام تطبيق مندوب أهو للسائقين.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TermsPage,
});
function TermsPage() { const bi = useBi(); return <LegalPage url={DRIVER_TERMS_URL} title={bi("شروط الاستخدام", "Terms of service")} />; }
