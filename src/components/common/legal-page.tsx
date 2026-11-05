import { useState } from "react";
import { AuthShell } from "@/components/layout/app-shell";
import { AhoLogo } from "./aho-logo";
import { Button } from "@/components/ui/button";
import { useBi } from "@/i18n/bilingual";

/** Display the existing approved document, without rewriting legal text. */
export function LegalPage({ url, title }: { url: string; title: string }) {
  const bi = useBi();
  const [version, setVersion] = useState(0);
  return <AuthShell>
    <div className="mb-4 flex items-center gap-4"><AhoLogo className="h-12" /><h1 className="text-xl font-bold">{title}</h1></div>
    <iframe key={version} src={url} title={title} sandbox="allow-same-origin" referrerPolicy="no-referrer" className="min-h-[65dvh] w-full flex-1 rounded-lg border border-border bg-card" />
    <Button variant="outline" className="mt-3" onClick={() => setVersion(v => v + 1)}>{bi("إعادة تحميل الوثيقة", "Reload document")}</Button>
  </AuthShell>;
}