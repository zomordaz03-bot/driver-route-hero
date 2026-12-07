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
// Slow start → calm branded splash loader (never an "update WebView" prompt).
// Retry message appears only when the device is offline or after a long 45s stall,
// and the app reloads by itself as soon as the connection comes back.
const BOOT_WATCHDOG = `(function(){
var EN=false;try{EN=JSON.parse(localStorage.getItem('driver.locale'))==='en';}catch(e){}
function copy(ar,en){return EN?en:ar;}
var BG='position:fixed;inset:0;z-index:99999;background:var(--background,#fff);color:var(--foreground,#0f172a);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px;text-align:center;font-family:Cairo,sans-serif';
function ready(){return !!window.__AHO_READY;}
function el(){var d=document.getElementById('aho-boot-fail');if(!d){d=document.createElement('div');d.id='aho-boot-fail';d.setAttribute('style',BG);document.body.appendChild(d);}return d;}
function splash(){if(ready())return;var d=el();if(d.getAttribute('data-s')==='splash')return;d.setAttribute('data-s','splash');
d.innerHTML='<style>@keyframes ahospin{to{transform:rotate(360deg)}}</style><img src="/__l5e/assets-v1/607c5389-a08e-4703-b823-9ce352e33944/aho-logo.png" alt="AHO" style="width:180px;height:auto;max-width:60vw"/>'+
'<div style="width:34px;height:34px;border:4px solid var(--brand-accent,#F59E0B);border-top-color:var(--brand,#1D4ED8);border-radius:50%;animation:ahospin 0.9s linear infinite"></div>'+
'<div style="font-size:15px;color:var(--muted-foreground,#475569)">'+copy('جاري تجهيز التطبيق...','Preparing the app...')+'</div>';}
function offline(){if(ready())return;var d=el();d.setAttribute('data-s','offline');
d.innerHTML='<img src="/__l5e/assets-v1/607c5389-a08e-4703-b823-9ce352e33944/aho-logo.png" alt="AHO" style="width:150px;height:auto;max-width:55vw"/>'+
'<div style="font-size:20px;font-weight:800">'+copy('مفيش اتصال بالإنترنت','No internet connection')+'</div>'+
'<div style="font-size:15px;color:var(--muted-foreground,#475569);max-width:300px;line-height:1.7">'+copy('اتأكد إن النت شغال، والتطبيق هيفتح لوحده أول ما الاتصال يرجع.','Check your connection. The app will open when you are back online.')+'</div>'+
'<button id="aho-retry" style="background:var(--brand,#1D4ED8);color:var(--brand-foreground,#fff);border:0;border-radius:12px;padding:12px 28px;font-size:16px;font-weight:700">'+copy('إعادة المحاولة','Retry')+'</button>';
document.getElementById('aho-retry').onclick=function(){location.reload();};}
setTimeout(function(){if(navigator.onLine===false)offline();else splash();},1500);
setTimeout(function(){if(!ready())offline();},45000);
window.addEventListener('offline',function(){if(!ready())offline();});
window.addEventListener('online',function(){if(!ready())location.reload();});
var t=setInterval(function(){if(ready()){clearInterval(t);var d=document.getElementById('aho-boot-fail');if(d)d.remove();}},300);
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
