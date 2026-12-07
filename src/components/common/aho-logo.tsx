import { useLocalizedText } from "@/i18n/use-localized-text";
import logoAsset from "@/assets/aho-logo.png.asset.json";
import { cn } from "@/lib/utils";

export function AhoLogo({ className }: { className?: string }) {
  const { text } = useLocalizedText();
  return (
    <img
      src={logoAsset.url}
      alt={text("أهو — All Home Orders")}
      className={cn("h-10 w-auto object-contain", className)}
      loading="eager"
      decoding="async"
    />
  );
}
