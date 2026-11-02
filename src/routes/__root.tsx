import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportAppError } from "../lib/error-reporting";
import { Toaster } from "@/components/ui/sonner";
import { I18nProvider } from "@/i18n/i18n-provider";
import { SessionProvider } from "@/features/session/session-context";
import { ThemeProvider } from "@/features/theme/theme-provider";
import { DeepLinkRouter } from "@/features/notifications/deep-link-router";
import { NotificationPermissionDialog } from "@/features/notifications/notification-permission-dialog";
import { BrowserGate } from "@/components/layout/browser-gate";
import { NativeExperience } from "@/components/layout/native-experience";


function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportAppError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "مندوب أهو — تطبيق مندوبي التوصيل" },
      {
        name: "description",
        content: "تطبيق المندوب: استقبل الطلبات، تابع الملاحة، واعرف أرباحك لحظة بلحظة.",
      },
      { name: "author", content: "Aho" },
      { property: "og:title", content: "مندوب أهو — تطبيق مندوبي التوصيل" },
      {
        property: "og:description",
        content: "منصة توصيل احترافية لمناديب التوصيل: طلبات، ملاحة، أرباح وإشعارات.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#1D4ED8" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap",
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
    ],
  }),

  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

// Plain ES5 so it runs even on outdated Android WebViews where the app bundle fails.
// If the app hasn't started within 12s, show a visible retry screen instead of a blank one.
const BOOT_WATCHDOG = `(function(){
function show(){
if(window.__AHO_READY||document.getElementById('aho-boot-fail'))return;
var d=document.createElement('div');d.id='aho-boot-fail';
d.setAttribute('style','position:fixed;inset:0;z-index:99999;background:#1D4ED8;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;text-align:center;font-family:Cairo,sans-serif');
d.innerHTML='<div style="font-size:22px;font-weight:800">التطبيق مش قادر يفتح</div>'+
'<div style="font-size:15px;max-width:320px;line-height:1.7">اتأكد إن النت شغال، ولو المشكلة فضلت حدّث «Android System WebView» و«Google Chrome» من Google Play.</div>'+
'<button id="aho-retry" style="background:#fff;color:#1D4ED8;border:0;border-radius:12px;padding:12px 28px;font-size:16px;font-weight:700">إعادة المحاولة</button>'+
'<a href="https://play.google.com/store/apps/details?id=com.google.android.webview" style="color:#fff;text-decoration:underline;font-size:14px">تحديث Android System WebView</a>';
document.body.appendChild(d);
document.getElementById('aho-retry').onclick=function(){location.reload();};
}
setTimeout(show,12000);
})();`;

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <script dangerouslySetInnerHTML={{ __html: BOOT_WATCHDOG }} />
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <I18nProvider>
          <SessionProvider>
            {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
            <DeepLinkRouter />
            <NativeExperience />
            <NotificationPermissionDialog />
            <BrowserGate>
              <Outlet />
            </BrowserGate>
            <Toaster position="top-center" richColors />
          </SessionProvider>
        </I18nProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );

}
