import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

/** At least 32px for the status bar even when the WebView reports no inset, plus a gap. */
export const TOAST_TOP = "calc(max(env(safe-area-inset-top, 0px), 32px) + 12px)";

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      // Keep toasts below the phone's status bar/notch (edge-to-edge WebView), on every screen.
      offset={{ top: TOAST_TOP }}
      mobileOffset={{ top: TOAST_TOP, left: 12, right: 12 }}
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
          description: "group-[.toast]:text-muted-foreground",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
