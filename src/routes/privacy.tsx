import { createFileRoute } from "@tanstack/react-router";
import { DRIVER_PRIVACY_URL } from "@/lib/legal-links";
import { LegalPage } from "@/components/common/legal-page";
import { useBi } from "@/i18n/bilingual";

// The driver privacy policy lives on the AHO website. This in-app path only
// exists so older links (store listings, bookmarks, cached builds) still land
// on the canonical page.
export const Route = createFileRoute("/privacy")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "سياسة الخصوصية — مندوب أهو" },
      {
        name: "description",
        content:
          "سياسة خصوصية تطبيق مندوب أهو: البيانات التي نجمعها من السائقين، كيف نستخدمها، ومشاركتها.",
      },
      { property: "og:title", content: "سياسة الخصوصية — مندوب أهو" },
      {
        property: "og:description",
        content: "تعرف على البيانات التي يجمعها تطبيق مندوب أهو وكيف تُستخدم.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PrivacyPage,
});
function PrivacyPage() { const bi = useBi(); return <LegalPage url={DRIVER_PRIVACY_URL} title={bi("سياسة الخصوصية", "Privacy policy")} />; }
