// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external. Never add compression.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";
import type { NitroConfig } from "nitro/types";
import { loadEnv, type ConfigEnv } from "vite";

// Bundle dependencies so .output can run on a separate host.
const standaloneNitro = { preset: "node-server", noExternals: true } satisfies NitroConfig;

export default function config(env: ConfigEnv) {
  const standalone =
    env.mode === "standalone" ||
    (env.command === "build" &&
      loadEnv(env.mode, process.cwd(), "VITE_")["VITE_BNAK_STANDALONE"] === "true");
  return defineConfig({
    ...(standalone
      ? {
          nitro: standaloneNitro,
          buildExitWatchdog: { enabled: false },
        }
      : {}),
    tanstackStart: {
      server: { entry: "server" },
    },
    vite: {
      define: {
        "import.meta.env.VITE_BNAK_STANDALONE": JSON.stringify(String(standalone)),
      },
    },
    plugins: [
      VitePWA({
        ...(standalone ? { outDir: ".output/public" } : {}),
        strategies: "generateSW",
        registerType: "autoUpdate",
        injectRegister: null,
        manifest: false,
        devOptions: { enabled: false },
        filename: "sw.js",
        workbox: {
          globPatterns: ["**/*.{js,css,woff2,png,svg,ico,webmanifest}"],
          navigateFallback: null,
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          runtimeCaching: [
            {
              urlPattern: ({ request, url }) =>
                request.mode === "navigate" &&
                !url.pathname.startsWith("/~oauth") &&
                !url.pathname.startsWith("/api/") &&
                url.pathname !== "/auth/callback",
              handler: "NetworkFirst",
              options: {
                cacheName: "bnak-pages",
                networkTimeoutSeconds: 4,
                expiration: { maxEntries: 40 },
              },
            },
            {
              urlPattern: ({ url, sameOrigin }) =>
                sameOrigin && url.pathname.startsWith("/assets/"),
              handler: "CacheFirst",
              options: {
                cacheName: "bnak-assets",
                expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 },
              },
            },
          ],
        },
      }),
    ],
  })(env);
}
