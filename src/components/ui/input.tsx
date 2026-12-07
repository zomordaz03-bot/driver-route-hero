import { useLocalizedText } from "@/i18n/use-localized-text";
import * as React from "react";
import { Eye, EyeOff } from "lucide-react";

import { cn } from "@/lib/utils";

const baseClass =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
  const { text } = useLocalizedText();
    const [visible, setVisible] = React.useState(false);

    if (type === "password") {
      return (
        <div className="relative w-full" dir="ltr">
          <input
            type={visible ? "text" : "password"}
            className={cn(baseClass, className, "pr-11")}
            ref={ref}
            {...props}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? text("إخفاء كلمة المرور") : text("إظهار كلمة المرور")}
            aria-pressed={visible}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:text-foreground"
            tabIndex={-1}
          >
            {visible ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>
      );
    }

    return <input type={type} className={cn(baseClass, className)} ref={ref} {...props} />;
  },
);
Input.displayName = "Input";

export { Input };
