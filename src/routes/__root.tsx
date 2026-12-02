import { captureReferralFromUrl } from "@/lib/referral-rules";
import { InstallPromptBanner, installPromptCaptureScript } from "@/components/install-app";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useLocation,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";

import appCss from "../styles.css?url";
import { ChatWithUs, MobileTabBar, PageBackBar, SiteFooter, SiteHeader } from "@/components/site-layout";
import { Toaster } from "@/components/ui/sonner";
import { AccountProvider } from "@/components/account-context";
import { supabase } from "@/integrations/supabase/client";
import { moduleLoadRecoveryScript, recoverCaughtModuleLoad } from "@/lib/module-load-recovery";
import { Button } from "@/components/ui/button";
import { registerBnakServiceWorker } from "@/lib/pwa-register";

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
  const errorMessage = error instanceof Error ? error.message : String(error);
  useEffect(() => {
    recoverCaughtModuleLoad(error);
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
          <Button
            onClick={() => {
              if (/Importing a module script failed|Failed to fetch dynamically imported module|error loading dynamically imported module|Loading chunk .* failed/i.test(errorMessage)) {
                window.location.reload();
              } else {
                void router.invalidate();
                reset();
              }
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </Button>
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
  staticData: { sitemap: false },
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Biashara Ndogo Association of Kenya (BNAK)" },
      { name: "description", content: "Empowering Kenyan MSMEs" },
      { name: "author", content: "Biashara Ndogo Association of Kenya" },
      { property: "og:title", content: "Biashara Ndogo Association of Kenya (BNAK)" },
      { property: "og:description", content: "Empowering Kenyan MSMEs" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#1D5FAA" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { name: "apple-mobile-web-app-title", content: "BNAK" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Fraunces:wght@600;800&display=swap" },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32x32.png" },
      { rel: "icon", type: "image/png", sizes: "16x16", href: "/favicon-16x16.png" },
      { rel: "apple-touch-icon", href: "/bnak-apple-touch-icon.png", sizes: "180x180" },
      { rel: "manifest", href: "/manifest.webmanifest" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: moduleLoadRecoveryScript }} />
        <script dangerouslySetInnerHTML={{ __html: installPromptCaptureScript }} />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const pathname = useLocation({ select: (location) => location.pathname });
  const assistingAnotherMember = useLocation({
    select: (location) => location.search["assist"] === "1" || location.search["who"] === "other",
  });
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [recoveryUserId, setRecoveryUserId] = useState<string | null>(null);
  const portalPath = pathname.replace(/\/$/, "");
  const memberPortal = portalPath === "/member" || portalPath === "/member/buy-bnak" || (pathname === "/auth" && user !== null && !assistingAnotherMember);
  const publicLayout = pathname !== "/admin" && !pathname.startsWith("/admin/") && !memberPortal;

  useEffect(() => { registerBnakServiceWorker(); }, []);
  useEffect(() => { captureReferralFromUrl(); }, [router.state.location.href]);

  useEffect(() => {
    let mounted = true;
    let revision = 0;
    async function refresh() {
      const current = ++revision;
      const { data } = await supabase.auth.getUser();
      if (mounted && current === revision) { setUser(data.user); setLoading(false); }
    }
    void refresh();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED" && event !== "PASSWORD_RECOVERY") return;
      if (event === "PASSWORD_RECOVERY") setRecoveryUserId(session?.user.id ?? null);
      if (event === "SIGNED_OUT" || event === "SIGNED_IN") setRecoveryUserId((previous) => previous === session?.user.id ? previous : null);
      if (event === "SIGNED_OUT") { ++revision; setUser(null); setLoading(false); }
      else queueMicrotask(() => { void refresh(); });
      void router.invalidate();
      if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
    });
    return () => { mounted = false; subscription.unsubscribe(); };
  }, [queryClient, router]);

  return (
    <QueryClientProvider client={queryClient}>
      <AccountProvider user={user} loading={loading} recoveryUserId={recoveryUserId} clearRecovery={() => setRecoveryUserId(null)}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <div className="flex min-h-screen flex-col">
        {publicLayout && <><SiteHeader /><InstallPromptBanner /></>}
        <main className="flex-1">
          {publicLayout && <PageBackBar />}
          <Outlet />
        </main>
        {publicLayout && <><SiteFooter /><MobileTabBar /><ChatWithUs /></>}
      </div>
      <Toaster position="top-center" richColors />
      </AccountProvider>
    </QueryClientProvider>
  );
}
