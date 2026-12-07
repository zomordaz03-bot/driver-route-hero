import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute } from "@tanstack/react-router";
import { AhoLogo } from "@/components/common/aho-logo";
import { AuthShell } from "@/components/layout/app-shell";
import { BackButton } from "@/components/layout/back-button";

export const Route = createFileRoute("/download")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "تحميل التطبيق — مندوب أهو" },
      {
        name: "description",
        content: "تحميل ملف AAB لتطبيق مندوب أهو لرفعه على Google Play.",
      },
      { property: "og:title", content: "تحميل التطبيق — مندوب أهو" },
      {
        property: "og:description",
        content: "تحميل ملف AAB لتطبيق مندوب أهو لرفعه على Google Play.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DownloadPage,
});

function DownloadPage() {
  const { text, display } = useLocalizedText();
  const files = [
    {
      name: "aho-driver-v1.0.2-release.aab",
      label: "ملف التطبيق (AAB) — يرفع على Google Play",
      href: "/downloads/aho-driver-v1.0.2-release.aab",
      note: "النسخة الأخيرة v1.0.2 (versionCode 3) بالأيقونة الجديدة",
      primary: true,
    },
    {
      name: "aho-driver-v1.0.2-release.zip",
      label: "نسخة مضغوطة ZIP — للإرسال عبر واتساب",
      href: "/downloads/aho-driver-v1.0.2-release.zip",
      note: "نفس الملف داخل ZIP عشان واتساب ما يغيّرش امتداده",
      primary: false,
    },
  ];

  return (
    <AuthShell>
      <div className="flex items-center justify-between">
        <BackButton />
        <AhoLogo className="h-7" />
        <span className="w-10" aria-hidden="true" />
      </div>

      <div className="mt-6 space-y-6 text-right">
        <header className="space-y-1">
          <h1 className="text-2xl font-extrabold">{text("تحميل التطبيق")}</h1>
          <p className="text-sm text-muted-foreground">
            {text("ملفات نسخة AHO Driver v1.0.2 الموقعة — جاهزة للرفع على Google Play.")}</p>
        </header>

        <div className="space-y-4">
          {files.map((file) => (
            <a
              key={file.href}
              href={file.href}
              download={file.name}
              className="block rounded-2xl border border-border bg-card p-5 transition-colors hover:bg-accent/50"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="font-bold">{display(file.label)}</p>
                  <p className="font-mono text-xs text-muted-foreground" dir="ltr">
                    {display(file.name)}
                  </p>
                  <p className="text-xs text-muted-foreground">{display(file.note)}</p>
                </div>
                <span className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">
                  {text("تحميل")}</span>
              </div>
            </a>
          ))}
        </div>

        <p className="text-xs leading-6 text-muted-foreground">
          {text("بعد فك الضغط: المبرمج يرفع ملف الـ AAB على Play Console زي ما هو من غير ما يفتحه، ويختار إن جوجل هي اللي تمسك مفتاح التوقيع (Play App Signing).")}</p>
      </div>
    </AuthShell>
  );
}
